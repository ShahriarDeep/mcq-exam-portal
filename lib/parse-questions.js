// Parses question files (.csv or .txt text) into { questions, errors }.
// Each question: { text, options: string[], answer: index }

const clean = (s) => s.replace(/\s+/g, ' ').trim();

const BN_OPT_LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ', 'ছ', 'জ'];

function answerToIndex(raw, options) {
  const a = raw.trim();
  const bnMatch = a.match(/^\(?([ক-জ])(?:\)|\.|:|\s|-|$)/);
  if (bnMatch) {
    const i = BN_OPT_LETTERS.indexOf(bnMatch[1]);
    if (i >= 0 && i < options.length) return i;
  }
  const letter = a.match(/^\(?([A-Za-z])(?:[\)\.\:\s-]|$)/);
  if (letter) {
    const i = letter[1].toUpperCase().charCodeAt(0) - 65;
    if (i < options.length) return i;
  }
  if (/^\d+$/.test(a)) {
    const i = parseInt(a, 10) - 1;
    if (i >= 0 && i < options.length) return i;
  }
  return options.findIndex((o) => o.toLowerCase() === a.toLowerCase());
}

function parseCSVRows(text, delim) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

const OPTION = /^\(?([A-Ha-hক-জ])(?:\)|\.|:)\s*(.*)$/;
const ANSWER = /^(?:answer|ans|correct(?:\s+answer)?|উত্তর)\s*[:=\-]\s*(.+)$/i;
const NUMBER = /^\s*(?:q(?:uestion)?\.?\s*)?[0-9০-৯]{1,3}\s*(?:[.:\-।]\s+|\)\s*)/i;

export function parseQuestions(text, kind) {
  const errors = [];
  const questions = [];

  function add(where, q, options, answerRaw) {
    q = clean(q);
    options = options.map(clean).filter(Boolean);
    if (!q) { errors.push(`${where}: the question text is empty`); return; }
    if (options.length < 2) { errors.push(`${where}: needs at least 2 options`); return; }
    if (options.length > 6) { errors.push(`${where}: has more than 6 options`); return; }
    const answer = answerToIndex(answerRaw || '', options);
    if (answer < 0) {
      errors.push(`${where}: answer "${answerRaw}" does not match any option`);
      return;
    }
    questions.push({ text: q, options, answer });
  }

  text = String(text || '').replace(/^\uFEFF/, '');

  if (kind === 'csv') {
    const firstLine = text.split(/\r?\n/)[0] || '';
    const delim = firstLine.includes(',') ? ',' : firstLine.includes(';') ? ';' : ',';
    const rows = parseCSVRows(text, delim);
    if (rows.length) {
      const headerLast = (rows[0][rows[0].length - 1] || '').trim();
      const hasHeader = /^(answer|ans|correct(\s+answer)?)$/i.test(headerLast);
      const answerCol = hasHeader ? rows[0].length - 1 : -1;
      rows.slice(hasHeader ? 1 : 0).forEach((row, idx) => {
        const cells = row.map((c) => c.trim());
        const where = `Row ${idx + 1 + (hasHeader ? 1 : 0)}`;
        let ansIndex = answerCol;
        if (ansIndex < 0) {
          ansIndex = cells.length - 1;
          while (ansIndex > 0 && cells[ansIndex] === '') ansIndex--;
        }
        add(where, cells[0] || '', cells.slice(1, ansIndex), cells[ansIndex] || '');
      });
    }
  } else {
    let cur = null;
    text.split(/\r?\n/).forEach((raw, idx) => {
      const line = raw.trim();
      const lineNo = idx + 1;
      if (!line) return;

      const ans = line.match(ANSWER);
      if (cur && cur.options.length && ans) {
        add(`Line ${cur.line}`, cur.q, cur.options, ans[1]);
        cur = null;
        return;
      }
      if (!cur) {
        cur = { q: line.replace(NUMBER, ''), options: [], line: lineNo };
        return;
      }
      const opt = line.match(OPTION);
      if (opt && cur.q) {
        cur.options.push(opt[2]);
        return;
      }
      if (cur.options.length && NUMBER.test(line)) {
        errors.push(`Line ${cur.line}: no "Answer:" line before the next question`);
        cur = { q: line.replace(NUMBER, ''), options: [], line: lineNo };
        return;
      }
      if (cur.options.length) cur.options[cur.options.length - 1] += ' ' + line;
      else cur.q += ' ' + line;
    });
    if (cur) errors.push(`Line ${cur.line}: no "Answer:" line for the last question`);
  }

  return { questions, errors };
}

export function detectKind(filename, text) {
  if (String(filename || '').toLowerCase().endsWith('.csv')) return 'csv';
  if (/^\s*\uFEFF?question\s*[,;]/i.test(String(text || ''))) return 'csv';
  return 'txt';
}
