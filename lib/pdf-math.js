// Typesets LaTeX (the text between $...$) into vector shapes for the PDF,
// using MathJax's SVG output. Returns a box that can be drawn on a page.
import { pushGraphicsState, popGraphicsState, concatTransformationMatrix } from 'pdf-lib';

let ctx = null;

async function init() {
  if (ctx) return ctx;
  const [{ mathjax }, { TeX }, { SVG }, { liteAdaptor }, { RegisterHTMLHandler }] = await Promise.all([
    import('mathjax-full/js/mathjax.js'),
    import('mathjax-full/js/input/tex.js'),
    import('mathjax-full/js/output/svg.js'),
    import('mathjax-full/js/adaptors/liteAdaptor.js'),
    import('mathjax-full/js/handlers/html.js'),
  ]);
  const adaptor = liteAdaptor();
  RegisterHTMLHandler(adaptor);
  const html = mathjax.document('', {
    InputJax: new TeX({ packages: ['base', 'ams', 'noerrors'] }),
    OutputJax: new SVG({ fontCache: 'none' }),
  });
  ctx = { adaptor, html };
  return ctx;
}

// 2D affine matrices as [a, b, c, d, e, f]
const I = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

function parseTransform(str) {
  let m = I;
  if (!str) return m;
  for (const [, name, args] of str.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const a = args.split(/[\s,]+/).filter(Boolean).map(Number);
    if (name === 'translate') m = mul(m, [1, 0, 0, 1, a[0] || 0, a[1] || 0]);
    else if (name === 'scale') m = mul(m, [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0]);
    else if (name === 'matrix') m = mul(m, a);
  }
  return m;
}

function walk(adaptor, node, M, items) {
  for (const child of adaptor.childNodes(node)) {
    const kind = adaptor.kind(child);
    const attr = (n) => adaptor.getAttribute(child, n);
    if (kind === 'g') {
      walk(adaptor, child, mul(M, parseTransform(attr('transform'))), items);
    } else if (kind === 'path') {
      const d = attr('d');
      if (d) items.push({ type: 'path', d, M: mul(M, parseTransform(attr('transform'))) });
    } else if (kind === 'rect') {
      items.push({
        type: 'rect', x: Number(attr('x') || 0), y: Number(attr('y') || 0),
        w: Number(attr('width')), h: Number(attr('height')), M: mul(M, parseTransform(attr('transform'))),
      });
    } else if (kind === 'svg') {
      // nested svg (stretchy brackets and similar)
      const vb = (attr('viewBox') || '').split(/\s+/).map(Number);
      const w = Number(attr('width')), h = Number(attr('height'));
      let N = mul(M, [1, 0, 0, 1, Number(attr('x') || 0), Number(attr('y') || 0)]);
      if (vb.length === 4 && vb[2] && vb[3] && w && h) {
        N = mul(N, [w / vb[2], 0, 0, h / vb[3], 0, 0]);
        N = mul(N, [1, 0, 0, 1, -vb[0], -vb[1]]);
      }
      walk(adaptor, child, N, items);
    }
  }
}

// Returns { width, ascent, descent, draw(page, x, baselineY, color) } sized for fontSize (points).
export async function loadMath() {
  await init();
}

export function typeset(tex, fontSize) {
  if (!ctx) throw new Error('Call loadMath() first.');
  const { adaptor, html } = ctx;
  const container = html.convert(tex, { display: false });
  const svg = adaptor.firstChild(container);
  const vb = (adaptor.getAttribute(svg, 'viewBox') || '0 0 0 0').split(/\s+/).map(Number);
  const items = [];
  walk(adaptor, svg, I, items);
  const k = fontSize / 1000;
  return {
    width: vb[2] * k,
    ascent: Math.max(0, -vb[1]) * k,
    descent: Math.max(0, vb[1] + vb[3]) * k,
    draw(page, x, y, color) {
      const P = [k, 0, 0, -k, x - k * vb[0], y];
      for (const it of items) {
        const T = mul(P, it.M);
        if (it.type === 'path') {
          const C = mul(T, [1, 0, 0, -1, 0, 0]);
          page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...C));
          page.drawSvgPath(it.d, { x: 0, y: 0, scale: 1, color, borderWidth: 0 });
          page.pushOperators(popGraphicsState());
        } else {
          const [x1, y1] = [T[0] * it.x + T[2] * it.y + T[4], T[1] * it.x + T[3] * it.y + T[5]];
          const [x2, y2] = [T[0] * (it.x + it.w) + T[2] * (it.y + it.h) + T[4], T[1] * (it.x + it.w) + T[3] * (it.y + it.h) + T[5]];
          page.drawRectangle({
            x: Math.min(x1, x2), y: Math.min(y1, y2),
            width: Math.abs(x2 - x1), height: Math.max(Math.abs(y2 - y1), 0.4), color, borderWidth: 0,
          });
        }
      }
    },
  };
}
