// Finds LaTeX that was typed without dollar signs, for example "10 \times 36 + 5",
// "\frac{22}{7} \approx 3.14" or a lone "\rightarrow", so it can still be typeset.
// A run starts at a backslash command and grows over neighbouring numbers, single letters,
// operators and further commands. Words (two or more letters, or Bengali text) end the run.
const CMD = String.raw`\\[A-Za-z]+(?:\{[^{}]*\})*(?:_\{[^{}]*\}|\^\{[^{}]*\})*`;
const ATOM = String.raw`(?:${CMD}|\{[^{}]*\}|[0-9]+(?:\.[0-9]+)?|[A-Za-z](?![A-Za-z\u0980-\u09FF])|[+\-*/=<>^_()\[\]|!])`;
const RUN = new RegExp(String.raw`(?:(?:[0-9]+(?:\.[0-9]+)?|[A-Za-z](?![A-Za-z\u0980-\u09FF]))\s*(?=[+\-*/=<>^]|\\)|[+\-*/=<>^(]\s*)*${CMD}(?:\s*${ATOM})*`, 'g');

export function splitAutoMath(text) {
  const src = String(text ?? '');
  if (!src.includes('\\')) return [{ t: src }];
  const out = [];
  let last = 0;
  for (const m of src.matchAll(RUN)) {
    let run = m[0].replace(/[\s+\-*/=<>^]+$/, ''); // do not swallow a trailing operator or space
    if (!run) continue;
    if (m.index > last) out.push({ t: src.slice(last, m.index) });
    out.push({ m: run });
    last = m.index + run.length;
  }
  if (last < src.length) out.push({ t: src.slice(last) });
  return out;
}
