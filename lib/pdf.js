import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { mathToPlain } from '@/lib/math-plain';

const PAGE = [595.28, 841.89]; // A4
const M = 44; // page margin
const INK = rgb(0.078, 0.129, 0.239);
const MUTED = rgb(0.34, 0.38, 0.47);
const GREEN = rgb(0.09, 0.5, 0.31);
const RED = rgb(0.75, 0.22, 0.18);
const LINE = rgb(0.83, 0.85, 0.9);
const GREEN_TINT = rgb(0.89, 0.95, 0.91);
const RED_TINT = rgb(0.98, 0.91, 0.9);
const GREY_TINT = rgb(0.95, 0.96, 0.98);

const num = (n) => String(Math.round(Number(n) * 100) / 100);
const when = (d) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '');

class Doc {
  constructor(pdf, regular, bold) {
    this.pdf = pdf;
    this.fonts = { regular, bold };
    // The built-in PDF fonts only cover Latin characters. Anything else is shown as "?".
    this.sets = {
      regular: new Set(regular.getCharacterSet()),
      bold: new Set(bold.getCharacterSet()),
    };
    this.addPage();
  }

  static async create() {
    const pdf = await PDFDocument.create();
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    return new Doc(pdf, regular, bold);
  }

  addPage() {
    this.page = this.pdf.addPage(PAGE);
    this.y = PAGE[1] - M;
  }

  safe(text, bold) {
    const set = this.sets[bold ? 'bold' : 'regular'];
    let out = '';
    for (const ch of mathToPlain(String(text ?? '')).replace(/[\r\n\t]+/g, ' ')) {
      out += set.has(ch.codePointAt(0)) ? ch : '?';
    }
    return out;
  }

  font(bold) {
    return this.fonts[bold ? 'bold' : 'regular'];
  }

  width(text, size, bold) {
    return this.font(bold).widthOfTextAtSize(this.safe(text, bold), size);
  }

  ensure(height) {
    if (this.y - height < M + 24) this.addPage();
  }

  space(h) {
    this.y -= h;
  }

  // Draws one line with its top at the current y. Does not move y.
  draw(text, { x = M, size = 10, bold = false, color = INK, align = 'left', width = 0 } = {}) {
    const t = this.safe(text, bold);
    let px = x;
    if (align === 'right') px = x + width - this.font(bold).widthOfTextAtSize(t, size);
    this.page.drawText(t, { x: px, y: this.y - size, size, font: this.font(bold), color });
  }

  // Cuts a string with "..." so it fits in maxW.
  fit(text, size, bold, maxW) {
    let t = this.safe(text, bold);
    if (this.width(t, size, bold) <= maxW) return t;
    while (t.length > 1 && this.width(t + '...', size, bold) > maxW) t = t.slice(0, -1);
    return t + '...';
  }

  wrap(text, size, bold, maxW) {
    const lines = [];
    let line = '';
    const push = () => { if (line) lines.push(line); line = ''; };
    for (const word of this.safe(text, bold).split(' ')) {
      if (!word) continue;
      const trial = line ? `${line} ${word}` : word;
      if (this.width(trial, size, bold) <= maxW) { line = trial; continue; }
      push();
      if (this.width(word, size, bold) <= maxW) { line = word; continue; }
      // a single very long word: break it by characters
      let chunk = '';
      for (const ch of word) {
        if (this.width(chunk + ch, size, bold) > maxW) { lines.push(chunk); chunk = ch; } else chunk += ch;
      }
      line = chunk;
    }
    push();
    return lines.length ? lines : [''];
  }

  paragraph(text, { x = M, size = 10, bold = false, color = INK, gap = 4, lead = 1.4, maxW } = {}) {
    const w = maxW ?? PAGE[0] - M - x;
    for (const line of this.wrap(text, size, bold, w)) {
      this.ensure(size * lead);
      this.draw(line, { x, size, bold, color });
      this.y -= size * lead;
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
      const f = this.fonts.regular;
      page.drawText(this.safe(footerLeft, false), { x: M, y: 24, size: 8, font: f, color: MUTED });
      const right = `Page ${i + 1} of ${pages.length}`;
      page.drawText(right, {
        x: PAGE[0] - M - f.widthOfTextAtSize(right, 8), y: 24, size: 8, font: f, color: MUTED,
      });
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
    const letters = 'ABCDEF';
    detail.review.forEach((r, i) => {
      doc.ensure(60);
      doc.paragraph(`${i + 1}. ${r.q}`, { size: 10.5, bold: true, gap: 2 });
      r.options.forEach((opt, j) => {
        const isRight = j === r.correct;
        const isChosen = j === r.chosen;
        let tag = '';
        let color = INK;
        let bold = false;
        if (isRight) { tag = isChosen ? `  (${who} answer, correct)` : '  (Correct answer)'; color = GREEN; bold = true; }
        else if (isChosen) { tag = `  (${who} answer)`; color = RED; bold = true; }
        doc.paragraph(`${letters[j]}.  ${opt}${tag}`, { x: M + 14, size: 10, color, bold, gap: 0, lead: 1.35 });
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

  doc.row('Total marks', n ? num(sorted[0].totalMarks) : '-');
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
