// PDF fonts cannot draw typeset math, so for PDF output turn simple LaTeX
// (the text between $...$) into readable plain text. Everything outside
// dollar signs is left untouched.

const SYMBOLS = {
  '\\cap': '∩', '\\cup': '∪', '\\in': '∈', '\\le': '<=', '\\leq': '<=', '\\ge': '>=', '\\geq': '>=',
  '\\neq': '!=', '\\times': 'x', '\\cdot': '*', '\\circ': '°', '\\pm': '+/-', '\\beta': 'beta',
  '\\alpha': 'alpha', '\\pi': 'pi', '\\%': '%', '\\left': '', '\\right': '', '\\,': ' ', '\\ ': ' ',
};

function latexToPlain(t) {
  let s = t;
  for (let i = 0; i < 6; i++) {
    s = s
      .replace(/\\text\{([^{}]*)\}/g, '$1')
      .replace(/\\sqrt\[([^\]]+)\]\{([^{}]*)\}/g, 'root($1, $2)')
      .replace(/\\sqrt\{([^{}]*)\}/g, 'sqrt($1)')
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
      .replace(/\^\{([^{}]*)\}/g, '^($1)')
      .replace(/_\{([^{}]*)\}/g, '_($1)');
  }
  s = s.replace(/\\[A-Za-z]+|\\[%, ]/g, (m) => (m in SYMBOLS ? SYMBOLS[m] : m.slice(1)));
  return s.replace(/[{}]/g, '').replace(/\^\(([^()]*)\)/g, (m, x) => (/^-?\w$/.test(x) ? '^' + x : m));
}

export function mathToPlain(text) {
  return String(text ?? '').replace(/\$\$([\s\S]+?)\$\$|\$(?=\S)([^$\n]*?\S)\$(?!\d)/g, (m, a, b) => latexToPlain(a ?? b));
}
