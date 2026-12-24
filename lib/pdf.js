import { PDFDocument, StandardFonts, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix } from 'pdf-lib';
import * as fontkit from 'fontkit';
import { fontBytes } from './pdf-fonts.js';
import { loadMath, typeset } from './pdf-math.js';
import { mathToPlain } from './math-plain.js';
import { letterFor, numberFor, stripLead } from './numerals.js';
import { splitAutoMath } from './auto-math.js';

const PAGE = [595.28, 841.89]; // A4
const M = 44; // page margin
const INK = rgb(0.078, 0.078, 0.075);
const MUTED = rgb(0.369, 0.361, 0.337);
const GREEN = rgb(0.106, 0.431, 0.290);
const RED = rgb(0.725, 0.220, 0.173);
const LINE = rgb(0.898, 0.886, 0.855);
const GREEN_TINT = rgb(0.902, 0.957, 0.925);
const RED_TINT = rgb(0.988, 0.922, 0.914);
const GREY_TINT = rgb(0.945, 0.937, 0.918);

const num = (n) => String(Math.round(Number(n) * 100) / 100);
const when = (d) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '');

const isBengaliCp = (cp) => (cp >= 0x980 && cp <= 0x9ff) || cp === 0x964 || cp === 0x965 || cp === 0x200c || cp === 0x200d;
const MATH_RE = /\$\$([\s\S]+?)\$\$|\$(?=\S)([^$\n]*?\S)\$(?!\d)/g;

// MathJax has no Bengali glyphs, so \text{...} pieces containing Bengali are drawn as normal text.
// Large \left( \right) brackets become fixed-size ones, which draw reliably.
function splitMath(tex) {
  const fixed = tex.replace(/\\left\s*/g, '\\Bigl').replace(/\\right\s*/g, '\\Bigr');
  const out = [];
  let last = 0;
  for (const m of fixed.matchAll(/\\text\{([^{}]*[\u0980-\u09FF][^{}]*)\}/g)) {
    if (m.index > last) out.push({ m: fixed.slice(last, m.index) });
    out.push({ t: m[1] });
    last = m.index + m[0].length;
  }
  if (last < fixed.length) out.push({ m: fixed.slice(last) });
  return out.filter((x) => (x.m === undefined ? true : x.m.trim()));
}

let cachedFk = null;
function getFontkitFonts() {
  if (cachedFk) return cachedFk;
  const b = fontBytes();
  const open = (bytes) => fontkit.create(Buffer.from(bytes));
  cachedFk = {
    bn: { regular: open(b.bnRegular), bold: open(b.bnBold) },
    la: { regular: open(b.laRegular), bold: open(b.laBold) },
  };
  return cachedFk;
}

class Doc {
  constructor(pdf, helv, fk) {
    this.pdf = pdf;
    this.helv = helv; // { regular, bold }: built-in PDF fonts for plain Latin text
    this.fk = fk; // { bn: {regular,bold}, la: {regular,bold} }: fontkit fonts, drawn as vector shapes
    this.helvSet = { regular: new Set(helv.regular.getCharacterSet()), bold: new Set(helv.bold.getCharacterSet()) };
    this.glyphCache = new Map();
    this.addPage();
  }

  static async create() {
    await loadMath();
    const pdf = await PDFDocument.create();
    const helv = {
      regular: await pdf.embedFont(StandardFonts.Helvetica),
      bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    };
    return new Doc(pdf, helv, getFontkitFonts());
  }

  addPage() {
    this.page = this.pdf.addPage(PAGE);
    this.y = PAGE[1] - M;
  }

  // Splits text into runs. Bengali is drawn as vector shapes (so conjuncts and vowel signs are
  // shaped correctly); plain Latin uses the built-in font; any other symbol uses Noto Sans shapes.
  runs(text, bold) {
    const weight = bold ? 'bold' : 'regular';
    const out = [];
    for (const ch of String(text ?? '').replace(/[\r\n\t]+/g, ' ')) {
      const cp = ch.codePointAt(0);
      let kind;
      let c = ch;
      if (isBengaliCp(cp)) kind = 'bn';
      else if (ch === ' ' || this.helvSet[weight].has(cp)) kind = 'helv';
      else if (this.fk.la[weight].hasGlyphForCodePoint(cp)) kind = 'la';
      else { kind = 'helv'; c = '?'; }
      const last = out[out.length - 1];
      if (last && last.kind === kind) last.text += c;
      else out.push({ kind, text: c });
    }
    return out;
  }

  runWidth(r, size, bold) {
    const weight = bold ? 'bold' : 'regular';
    if (r.kind === 'helv') return this.helv[weight].widthOfTextAtSize(r.text, size);
    const font = this.fk[r.kind][weight];
    const run = font.layout(r.text);
    let w = 0;
    for (const p of run.positions) w += p.xAdvance;
    return (w * size) / font.unitsPerEm;
  }

  glyphPath(font, glyph) {
    const key = font.postscriptName + ':' + glyph.id;
    let d = this.glyphCache.get(key);
    if (d === undefined) {
      d = glyph.path ? glyph.path.toSVG() : '';
      this.glyphCache.set(key, d);
    }
    return d;
  }

  drawRuns(page, text, x, baseline, { size, bold, color }) {
    const weight = bold ? 'bold' : 'regular';
    let px = x;
    for (const r of this.runs(text, bold)) {
      if (r.kind === 'helv') {
        page.drawText(r.text, { x: px, y: baseline, size, font: this.helv[weight], color });
        px += this.helv[weight].widthOfTextAtSize(r.text, size);
        continue;
      }
      const font = this.fk[r.kind][weight];
      const k = size / font.unitsPerEm;
      const run = font.layout(r.text);
      let pen = 0;
      run.glyphs.forEach((g, i) => {
        const pos = run.positions[i];
        const d = this.glyphPath(font, g);
        if (d) {
          page.pushOperators(
            pushGraphicsState(),
            concatTransformationMatrix(k, 0, 0, -k, px + (pen + pos.xOffset) * k, baseline + pos.yOffset * k)
          );
          page.drawSvgPath(d, { x: 0, y: 0, scale: 1, color, borderWidth: 0 });
          page.pushOperators(popGraphicsState());
        }
        pen += pos.xAdvance;
      });
      px += pen * k;
    }
    return px - x;
  }

  width(text, size, bold) {
    let w = 0;
    for (const r of this.runs(text, bold)) w += this.runWidth(r, size, bold);
    return w;
  }

  ensure(height) {
    if (this.y - height < M + 24) this.addPage();
  }

  space(h) {
    this.y -= h;
  }

  // Draws one plain line with its top at the current y. Does not move y.
  draw(text, { x = M, size = 10, bold = false, color = INK, align = 'left', width = 0 } = {}) {
    let px = x;
    if (align === 'right') px = x + width - this.width(text, size, bold);
    this.drawRuns(this.page, text, px, this.y - size, { size, bold, color });
  }

  // Cuts a string with "..." so it fits in maxW (binary search avoids repeated fontkit layouts).
  fit(text, size, bold, maxW) {
    const t = String(text ?? '');
    if (this.width(t, size, bold) <= maxW) return t;
    let lo = 1;
    let hi = t.length - 1;
    let best = t.slice(0, 1);
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const cand = t.slice(0, mid);
      if (this.width(cand + '...', size, bold) <= maxW) {
        best = cand;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return best + '...';
  }

  // Turns text into tokens: words and typeset math boxes.
  tokens(text, size, bold, math) {
    const src = String(text ?? '').replace(/[\r\n\t]+/g, ' ');
    const parts = [];
    if (math) {
      let last = 0;
      for (const m of src.matchAll(MATH_RE)) {
        if (m.index > last) parts.push({ t: src.slice(last, m.index) });
        for (const piece of splitMath(m[1] ?? m[2])) {
          parts.push(piece.t !== undefined ? piece : { m: piece.m, raw: m[0] });
        }
        last = m.index + m[0].length;
      }
      if (last < src.length) parts.push({ t: src.slice(last) });
      // LaTeX typed without dollar signs
      for (let k = parts.length - 1; k >= 0; k -= 1) {
        if (parts[k].t === undefined) continue;
        const split = splitAutoMath(parts[k].t).map((x) => (x.m !== undefined ? { m: x.m, raw: x.m } : x));
        parts.splice(k, 1, ...split);
      }
    } else parts.push({ t: src });

    const out = [];
    let glue = false; // true when the next token continues the previous one without a space
    for (const p of parts) {
      if (p.m !== undefined) {
        let box = null;
        try { box = typeset(p.m, size); } catch { box = null; }
        if (box && box.width > 0) out.push({ math: box, w: box.width, glue });
        else out.push({ text: mathToPlain(p.raw), w: this.width(mathToPlain(p.raw), size, bold), glue });
        glue = true;
        continue;
      }
      const words = p.t.split(/(\s+)/);
      let pendingSpace = false;
      for (const w of words) {
        if (!w) continue;
        if (/^\s+$/.test(w)) { pendingSpace = true; glue = false; continue; }
        out.push({ text: w, w: this.width(w, size, bold), glue: glue && !pendingSpace });
        glue = true;
        pendingSpace = false;
      }
      if (/\s$/.test(p.t)) glue = false;
    }
    return out;
  }

  // Greedy line wrapping. Each line: { items, asc, desc }
  layout(text, size, bold, maxW, math = false) {
    const toks = this.tokens(text, size, bold, math);
    const spaceW = this.width(' ', size, bold);
    const lines = [];
    let cur = { items: [], w: 0, asc: size * 0.8, desc: size * 0.25 };
    const push = () => { lines.push(cur); cur = { items: [], w: 0, asc: size * 0.8, desc: size * 0.25 }; };
    for (const t of toks) {
      const gap = cur.items.length && !t.glue ? spaceW : 0;
      if (cur.items.length && cur.w + gap + t.w > maxW) {
        // do not start a line with a glued token if the previous token can move down with it
        push();
      }
      const g = cur.items.length && !t.glue ? spaceW : 0;
      cur.items.push({ ...t, x: cur.w + g });
      cur.w += g + t.w;
      if (t.math) {
        cur.asc = Math.max(cur.asc, t.math.ascent);
        cur.desc = Math.max(cur.desc, t.math.descent);
      }
    }
    if (cur.items.length || !lines.length) push();
    return lines;
  }

  paragraph(text, { x = M, size = 10, bold = false, color = INK, gap = 4, lead = 1.4, maxW, math = false } = {}) {
    const w = maxW ?? PAGE[0] - M - x;
    for (const line of this.layout(text, size, bold, w, math)) {
      const height = Math.max(size * lead, line.asc + line.desc + size * 0.2);
      this.ensure(height);
      const baseline = this.y - line.asc;
      for (const it of line.items) {
        if (it.math) it.math.draw(this.page, x + it.x, baseline, color);
        else this.drawRuns(this.page, it.text, x + it.x, baseline, { size, bold, color });
      }
      this.y -= height;
    }
    this.y -= gap;
  }

  rule(gap = 8) {
    this.ensure(gap + 4);
    this.page.drawLine({
      start: { x: M, y: this.y - gap / 2 },
      end: { x: PAGE[0] - M, y: this.y - gap / 2 },
      thickness: 0.7,
      color: LINE,
    });
    this.y -= gap;
  }

  // Label on the left, value on the right, one row.
  row(label, value, { valueColor = INK, bold = true } = {}) {
    this.ensure(20);
    this.draw(label, { size: 10.5, color: MUTED });
    this.draw(value, { x: M + 190, size: 10.5, bold, color: valueColor });
    this.y -= 15;
    this.page.drawLine({
      start: { x: M, y: this.y + 3 },
      end: { x: PAGE[0] - M, y: this.y + 3 },
      thickness: 0.4,
      color: LINE,
    });
    this.y -= 4;
  }

  async bytes(footerLeft) {
    const pages = this.pdf.getPages();
    pages.forEach((page, i) => {
      this.drawRuns(page, this.fit(footerLeft, 8, false, PAGE[0] - 2 * M - 80), M, 24, { size: 8, bold: false, color: MUTED });
      const right = `Page ${i + 1} of ${pages.length}`;
      this.drawRuns(page, right, PAGE[0] - M - this.width(right, 8, false), 24, { size: 8, bold: false, color: MUTED });
    });
    return this.pdf.save();
  }
}

function resultWord(passed) {
  if (passed === true) return 'PASS';
  if (passed === false) return 'FAIL';
  return 'COMPLETED';
}

/* ------------------------------------------------------------------ */
/* One student's result                                                */
/* ------------------------------------------------------------------ */

// detail: from getAttemptDetail. options: { includeReview, includeProctor, who }
export async function buildResultPdf(detail, { includeReview = true, includeProctor = false, who = 'Your' } = {}) {
  const doc = await Doc.create();
  const W = PAGE[0] - 2 * M;

  doc.draw('MCQ EXAM PORTAL', { size: 9, bold: true, color: MUTED });
  doc.draw(`Generated ${when(new Date())}`, { size: 9, color: MUTED, align: 'right', x: M, width: W });
  doc.space(20);
  doc.paragraph(detail.examTitle || 'Exam', { size: 20, bold: true, lead: 1.25, gap: 2 });
  doc.paragraph('Exam result', { size: 11, color: MUTED, gap: 12 });

  // Result banner
  const passed = detail.passed;
  const accent = passed === true ? GREEN : passed === false ? RED : INK;
  const tint = passed === true ? GREEN_TINT : passed === false ? RED_TINT : GREY_TINT;
  const bh = 74;
  doc.ensure(bh + 10);
  doc.page.drawRectangle({
    x: M, y: doc.y - bh, width: W, height: bh, color: tint, borderColor: accent, borderWidth: 1.2,
  });
  const top = doc.y;
  doc.y = top - 14;
  doc.draw(resultWord(passed), { x: M + 18, size: 28, bold: true, color: accent });
  doc.y = top - 52;
  doc.draw(`${num(detail.score)} out of ${num(detail.totalMarks)} marks`, { x: M + 18, size: 11, color: INK });
  doc.y = top - 12;
  doc.draw(`${num(detail.percent)}%`, { x: M, width: W - 18, align: 'right', size: 34, bold: true, color: accent });
  doc.y = top - 56;
  doc.draw(
    detail.passPercent > 0 ? `Passing percentage: ${num(detail.passPercent)}%` : 'No passing percentage set',
    { x: M, width: W - 18, align: 'right', size: 10, color: MUTED }
  );
  doc.y = top - bh - 18;

  // Details
  doc.row('Student name', detail.name);
  doc.paragraph(`Submission ID: ${detail.id}`, { size: 10, gap: 5 });
  if (includeProctor) for (const f of Object.values(detail.registration || {})) doc.paragraph(`${f.label}: ${f.value}`, { size: 10, gap: 4 });
  if (detail.ref) doc.row('Roll number / ID', detail.ref);
  doc.row('Exam', detail.examTitle);
  doc.row('Started', when(detail.startedAt), { bold: false });
  doc.row('Submitted', when(detail.finishedAt), { bold: false });
  doc.row('Total marks', num(detail.totalMarks));
  doc.row('Marks obtained', num(detail.score));
  doc.row('Percentage', `${num(detail.percent)}%`);
  if (detail.passPercent > 0) doc.row('Passing percentage', `${num(detail.passPercent)}%`);
  doc.row('Result', resultWord(passed), { valueColor: accent });
  doc.row('Correct answers', String(detail.correct), { valueColor: GREEN });
  doc.row('Wrong answers', String(detail.wrong), { valueColor: detail.wrong ? RED : INK });
  doc.row('Not answered', String(detail.unanswered));
  doc.row(
    'Marking',
    `+${num(detail.markCorrect)} per correct` +
      (detail.markNegative > 0 ? `, -${num(detail.markNegative)} per wrong` : ', no negative marking'),
    { bold: false }
  );

  if (includeProctor) {
    const flags = detail.flags || {};
    doc.row('Tab / window switches', String(flags.tab_switch || 0), { valueColor: flags.tab_switch ? RED : INK });
    doc.row('Full screen exits', String(flags.fullscreen_exit || 0), { valueColor: flags.fullscreen_exit ? RED : INK });
    const blocked = (flags.copy || 0) + (flags.paste || 0) + (flags.context_menu || 0) + (flags.blocked_key || 0);
    doc.row('Blocked copy/paste attempts', String(blocked));
    const how = { submitted: 'Submitted by the student', time: 'Time ran out', violations: 'Auto-submitted: too many warnings' };
    if (detail.endReason) doc.row('How it ended', how[detail.endReason] || detail.endReason, { bold: false });
  }

  // Answer sheet
  if (includeReview && detail.review) {
    doc.space(14);
    doc.ensure(40);
    doc.paragraph('Answer sheet', { size: 14, bold: true, gap: 6 });
    detail.review.forEach((r, i) => {
      doc.ensure(110);
      doc.paragraph(`${numberFor('auto', i + 1, r.q)}. ${stripLead(r.q)}`, { size: 10.5, bold: true, gap: 2, math: true });
      r.options.forEach((opt, j) => {
        const isRight = j === r.correct;
        const isChosen = j === r.chosen;
        let tag = '';
        let color = INK;
        let bold = false;
        if (isRight) { tag = isChosen ? `  (${who} answer, correct)` : '  (Correct answer)'; color = GREEN; bold = true; }
        else if (isChosen) { tag = `  (${who} answer)`; color = RED; bold = true; }
        doc.paragraph(`${letterFor('auto', j, r.q)}.  ${opt}${tag}`, { x: M + 14, size: 10, color, bold, gap: 0, lead: 1.35, math: true });
      });
      if (r.chosen === null) doc.paragraph('Not answered', { x: M + 14, size: 9.5, color: RED, gap: 0 });
      doc.space(8);
    });
  }

  return doc.bytes(`MCQ Exam Portal - ${detail.name} - ${detail.examTitle}`);
}

/* ------------------------------------------------------------------ */
/* Whole-exam report for the admin                                     */
/* ------------------------------------------------------------------ */

// attempts: finished attempts with { name, ref, score, totalMarks, percent, passed, violations }
export async function buildReportPdf(exam, attempts, { inProgress = 0 } = {}) {
  const doc = await Doc.create();
  const W = PAGE[0] - 2 * M;

  doc.draw('MCQ EXAM PORTAL', { size: 9, bold: true, color: MUTED });
  doc.draw(`Generated ${when(new Date())}`, { size: 9, color: MUTED, align: 'right', x: M, width: W });
  doc.space(20);
  doc.paragraph(exam.title, { size: 20, bold: true, lead: 1.25, gap: 2 });
  doc.paragraph('Results report', { size: 11, color: MUTED, gap: 12 });

  const sorted = [...attempts].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const n = sorted.length;
  const passCount = sorted.filter((a) => a.passed === true).length;
  const failCount = sorted.filter((a) => a.passed === false).length;
  const avg = n ? sorted.reduce((s, a) => s + a.percent, 0) / n : 0;
  const hasPass = exam.pass_percent > 0;

  const distinctTotals = [...new Set(sorted.map((a) => num(a.totalMarks)))];
  doc.row('Total marks', !n ? '-' : distinctTotals.length === 1 ? distinctTotals[0] : `${distinctTotals.join(' / ')} (varies)`);
  doc.row('Marking', `+${num(exam.marks_correct)} per correct` + (exam.marks_negative > 0 ? `, -${num(exam.marks_negative)} per wrong` : ', no negative marking'), { bold: false });
  doc.row('Passing percentage', hasPass ? `${num(exam.pass_percent)}%` : 'Not set');
  doc.row('Students submitted', String(n));
  if (inProgress) doc.row('Still in progress (not listed)', String(inProgress), { bold: false });
  if (hasPass) {
    doc.row('Passed', String(passCount), { valueColor: GREEN });
    doc.row('Failed', String(failCount), { valueColor: failCount ? RED : INK });
    doc.row('Pass rate', n ? `${num((passCount / n) * 100)}%` : '-');
  }
  doc.row('Average percentage', n ? `${num(avg)}%` : '-');
  doc.row('Highest / lowest percentage', n ? `${num(sorted[0].percent)}% / ${num(sorted[n - 1].percent)}%` : '-');
  doc.space(14);

  // Table
  const cols = [
    { key: 'rank', label: '#', w: 30 },
    { key: 'name', label: 'Name', w: 150 },
    { key: 'ref', label: 'ID', w: 82 },
    { key: 'marks', label: 'Marks', w: 78, right: true },
    { key: 'pct', label: '%', w: 54, right: true },
    { key: 'res', label: 'Result', w: 58 },
    { key: 'warn', label: 'Warn.', w: 45, right: true },
  ];
  const drawHeader = () => {
    doc.ensure(30);
    doc.page.drawRectangle({ x: M, y: doc.y - 18, width: W, height: 18, color: GREY_TINT });
    let x = M;
    for (const c of cols) {
      doc.y -= 4;
      doc.draw(c.label, { x: x + 4, width: c.w - 8, size: 9, bold: true, color: MUTED, align: c.right ? 'right' : 'left' });
      doc.y += 4;
      x += c.w;
    }
    doc.y -= 22;
  };

  if (!n) {
    doc.paragraph('No one has submitted this exam yet.', { color: MUTED });
  } else {
    drawHeader();
    sorted.forEach((a, i) => {
      if (doc.y - 20 < M + 24) { doc.addPage(); drawHeader(); }
      const cells = {
        rank: String(i + 1),
        name: a.name,
        ref: a.ref || '',
        marks: `${num(a.score)} / ${num(a.totalMarks)}`,
        pct: `${num(a.percent)}%`,
        res: a.passed === true ? 'Pass' : a.passed === false ? 'Fail' : '-',
        warn: String(a.violations || 0),
      };
      let x = M;
      for (const c of cols) {
        const color = c.key === 'res' ? (a.passed === true ? GREEN : a.passed === false ? RED : INK) : INK;
        doc.draw(doc.fit(cells[c.key], 9.5, c.key === 'res', c.w - 8), {
          x: x + 4, width: c.w - 8, size: 9.5, bold: c.key === 'res', color, align: c.right ? 'right' : 'left',
        });
        x += c.w;
      }
      doc.y -= 16;
      doc.page.drawLine({
        start: { x: M, y: doc.y + 3 }, end: { x: PAGE[0] - M, y: doc.y + 3 }, thickness: 0.4, color: LINE,
      });
    });
    doc.space(10);
    doc.paragraph('Submission references', {size: 13, bold: true});
    sorted.forEach((a,i)=>{ doc.paragraph(`${i+1}. ${a.name} — ${a.id || ''}`, {size:9, bold:true}); for(const f of Object.values(a.registration || {})) doc.paragraph(`${f.label}: ${f.value}`, {size:9}); });
    doc.paragraph('Warn. = number of tab / window switches and full screen exits recorded during the exam.', {
      size: 8.5, color: MUTED,
    });
  }

  return doc.bytes(`MCQ Exam Portal - ${exam.title} - results report`);
}
