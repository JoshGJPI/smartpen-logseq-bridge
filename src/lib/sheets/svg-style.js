/**
 * An SVG file's own style sheet, read so it can be written onto the elements themselves (pure). Illustrator puts every
 * color and line width in one. Left as a <style> it would reach out of the title block: into the ink, and the app.
 *
 * Read: type, .class, #id and * with the descendant and child combinators, which is what drawing programs write. A rule
 * with anything else (:hover, [attribute]), @media, @font-face and @import are passed over.
 */

/** "fill:red;stroke:#000 !important" → [['fill', 'red'], ['stroke', '#000']] */
export const readDeclarations = (text) => String(text).split(';').map((d) => {
  const at = d.indexOf(':');
  return at < 0 ? null : [d.slice(0, at).trim().toLowerCase(), d.slice(at + 1).replace(/!\s*important\s*$/i, '').trim()];
}).filter((d) => d && d[0] && d[1]);

const MAX_PARTS = 8;
const PART = /^(\*|[A-Za-z][\w-]*)?((?:[.#][\w-]+)*)$/;

/** One selector as its parts from the right, `child` when it must be directly inside the one to its left; null when it can't be read. */
function readSelector(text) {
  const words = text.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
  const parts = [];
  let child = false;
  let weight = 0;
  for (const w of words) {
    if (w === '>') {
      child = true;
      continue;
    }
    const m = w.match(PART);
    if (!m || !w) return null;
    const names = m[2].match(/[.#][\w-]+/g) || [];
    const type = m[1] && m[1] !== '*' ? m[1] : null;
    parts.unshift({ type, ids: names.filter((n) => n[0] === '#').map((n) => n.slice(1)), classes: names.filter((n) => n[0] === '.').map((n) => n.slice(1)), child });
    weight += names.reduce((n, c) => n + (c[0] === '#' ? 1e4 : 100), type ? 1 : 0);
    child = false;
  }
  return parts.length && parts.length <= MAX_PARTS ? { parts, weight } : null;
}

const MAX_RULES = 5000;

/** The sheet's blocks as [selectors, body], passing over whole @-blocks. */
function* readBlocks(css) {
  for (let at = 0; ;) {
    const open = css.indexOf('{', at);
    if (open < 0) return;
    const head = css.slice(css.lastIndexOf(';', open) >= at ? css.lastIndexOf(';', open) + 1 : at, open).trim();
    let depth = 1;
    let end = open + 1;
    for (; end < css.length && depth; end++) depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
    const body = css.slice(open + 1, end - 1);
    if (head[0] !== '@' && !body.includes('{')) yield [head, body];
    at = end;
  }
}

/** @param {string} css  @returns {Array<{ parts: Array, weight: number, declarations: Array }>} weakest first */
export function readStyles(css) {
  const rules = [];
  const plain = css.split('/*').map((s, i) => (i ? s.slice(s.includes('*/') ? s.indexOf('*/') + 2 : s.length) : s)).join(' ').replace(/<!--|-->/g, ' ');
  for (const [selectors, body] of readBlocks(plain)) {
    const declarations = readDeclarations(body);
    for (const s of selectors.split(',')) {
      const sel = readSelector(s);
      if (sel) rules.push({ ...sel, declarations });
    }
    if (rules.length > MAX_RULES) break;
  }
  return rules.map((r, i) => ({ ...r, i })).sort((a, b) => a.weight - b.weight || a.i - b.i);
}

const isOne = (el, p) => (!p.type || el.type === p.type) && p.ids.every((id) => el.id === id) && p.classes.every((c) => el.classes.includes(c));

/** @param {Array<{type, id, classes}>} chain  the element's ancestors and itself, the root first */
export function matches({ parts }, chain) {
  if (!isOne(chain.at(-1), parts[0])) return false;
  let places = [chain.length - 1]; // where in the chain the part to the right can be
  for (let n = 1; n < parts.length && places.length; n++) {
    const next = parts[n - 1].child ? places.map((i) => i - 1).filter((i) => i >= 0) : [...Array(Math.max(...places)).keys()];
    places = next.filter((i) => isOne(chain[i], parts[n]));
  }
  return places.length > 0;
}
