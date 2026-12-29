/**
 * An SVG file from outside made safe to draw in the app and in a print (pure). Nothing is taken out of the file: a new
 * drawing is written from what is on the lists below, so a thing nobody thought of is left out, not let through.
 *
 * Kept: shapes, text, groups, clip paths, gradients, <use> of a part of the same file, PNG and JPEG pictures held in it.
 * Never: scripts, event handlers, links, foreignObject, anything loaded from elsewhere, style sheets (they are written
 * onto the elements, svg-style.js). Every id gets a prefix, so none can meet one of the app or the print document.
 * Cleaning a clean drawing gives the same text, so it is done again each time a sheet is opened.
 */
import { readXml, SvgProblem } from './svg-read.js';
import { readStyles, readDeclarations, matches } from './svg-style.js';
import { escapeHtml } from '../print/print-html.js';

const MAX_ELEMENTS = 20000;
/** Characters a clean drawing may have: it is kept in the sheet's file and on every screen. */
export const MAX_SVG = 2e6;
const PREFIX = 'tb-';

const SHAPES = ['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'defs', 'symbol', 'clipPath', 'linearGradient', 'radialGradient', 'stop', 'use', 'image'];
/** Drawn as a plain group: what is in them is wanted, what they do isn't. */
const GROUPS = ['a', 'switch'];
/** Left out without a word: they draw nothing. */
const SILENT = ['title', 'desc', 'metadata', 'style'];
/** What to call the ones that would have drawn something, or done something. */
const NAMES = {
  script: 'scripts', foreignObject: 'web page parts', filter: 'effects', mask: 'masks', pattern: 'fill patterns', marker: 'line-end markers',
  textPath: 'text on a path', svg: 'drawings inside the drawing', video: 'videos', audio: 'sounds', iframe: 'web page parts'
};

const STYLE = ['fill', 'fill-opacity', 'fill-rule', 'clip-rule', 'clip-path', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset',
  'opacity', 'color', 'display', 'visibility', 'vector-effect', 'stop-color', 'stop-opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'text-anchor', 'text-decoration', 'letter-spacing', 'word-spacing',
  'dominant-baseline', 'baseline-shift'];
const GEOMETRY = ['d', 'points', 'transform', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'dx', 'dy', 'rotate', 'width', 'height', 'viewBox', 'preserveAspectRatio', 'offset',
  'gradientUnits', 'gradientTransform', 'spreadMethod', 'clipPathUnits', 'textLength', 'lengthAdjust', 'xml:space'];
const STYLES = new Set(STYLE);
const ATTRIBUTES = new Set([...STYLE, ...GEOMETRY]);

const OWN_PART = /^url\(\s*(["']?)#([\w.:-]+)\1\s*\)$/;
const PICTURE = /^data:image\/(png|jpe?g);base64,[A-Za-z0-9+/=\s]+$/;
const PLAIN = /^[\w\s.,#%()+'"-]*$/;
const withPrefix = (id) => (id.startsWith(PREFIX) ? id : PREFIX + id);

/** An attribute's value as it may be written, or null. */
function cleanValue(name, value) {
  const v = value.trim();
  const own = v.match(OWN_PART);
  if (own) return `url(#${withPrefix(own[2])})`;
  if (/url|expression|var\s*\(|\\/i.test(v) && !['d', 'font-family'].includes(name)) return null;
  return PLAIN.test(v) ? v : null;
}

const localName = (name) => (name.startsWith('svg:') ? name.slice(4) : name);

/** How many elements the drawing comes to with every <use> filled in: a few lines of them can make billions. */
function countDrawn(root) {
  const byId = new Map();
  const index = (n) => { if (n.id) byId.set(n.id, n); n.children.forEach((c) => typeof c !== 'string' && index(c)); };
  index(root);
  const known = new Map();
  const count = (n) => {
    if (known.has(n)) return known.get(n);
    known.set(n, Infinity); // met again below itself: it holds itself
    let sum = 1;
    for (const c of n.children) if (typeof c !== 'string') sum += count(c);
    const part = n.name === 'use' && byId.get(n.href);
    if (part) sum += count(part);
    known.set(n, sum);
    return sum;
  };
  return count(root);
}

// eslint-disable-next-line no-control-regex
const NOT_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

function write(n) {
  if (typeof n === 'string') return escapeHtml(n.replace(NOT_XML, ''));
  const attrs = [...n.attrs].map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join('');
  return n.children.length ? `<${n.name}${attrs}>${n.children.map(write).join('')}</${n.name}>` : `<${n.name}${attrs}/>`;
}

/** Inches in each unit; a bare number and px are one of two (title-block.js decides). */
const UNITS = { in: 1, mm: 1 / 25.4, cm: 1 / 2.54, pt: 1 / 72, pc: 1 / 6, px: null, '': null };
function readLength(text) {
  const m = String(text ?? '').trim().match(/^(\d*\.?\d+(?:e[-+]?\d+)?)\s*(in|mm|cm|pt|pc|px|)$/i);
  if (!m || !(Number(m[1]) > 0)) return null;
  const inch = UNITS[m[2].toLowerCase()];
  return inch === null ? { px: Number(m[1]) } : { inches: Number(m[1]) * inch };
}

/**
 * @param {string} text  the file's text
 * @param {{ empty?: boolean }} [o]  `empty`: a drawing with nothing in it will do
 * @returns {{ ok: true, svg: string, viewBox: number[], width: {inches}|{px}, height: {inches}|{px}, leftOut: string[] } |
 *   { ok: false, message: string }}  `svg`: what goes inside an <svg> of that viewBox; `leftOut`: in words
 */
export function cleanSvg(text, { empty = false } = {}) {
  try {
    if (text.length > MAX_SVG * 4) throw new SvgProblem('It is too large.');
    const root = readXml(text.replace(/^\uFEFF/, ''), MAX_ELEMENTS);
    if (localName(root.name) !== 'svg') throw new SvgProblem('It isn’t an SVG file.');
    const leftOut = new Set();

    let css = '';
    const findStyles = (n) => n.children.forEach((c) => {
      if (typeof c === 'string') return;
      if (localName(c.name) === 'style') css += `${c.children.filter((t) => typeof t === 'string').join('')}\n`;
      else findStyles(c);
    });
    findStyles(root);
    const rules = readStyles(css);

    const attribute = (n, name) => n.attrs.get(name) ?? null;
    const cleanAttrs = (n, chain) => {
      const out = new Map();
      const set = (name, value) => {
        const v = value === null ? null : cleanValue(name, value);
        if (v !== null) out.set(name, v);
        else if (/url\s*\(/i.test(value || '')) leftOut.add('links to other files');
      };
      for (const [name, value] of n.attrs) if (ATTRIBUTES.has(name)) set(name, value);
      // A style sheet wins over attributes, and an element's own style over both.
      for (const rule of rules) if (matches(rule, chain)) for (const [k, v] of rule.declarations) if (STYLES.has(k)) set(k, v);
      for (const [k, v] of readDeclarations(attribute(n, 'style') || '')) if (STYLES.has(k)) set(k, v);
      for (const name of n.attrs.keys()) if (/^on/i.test(name)) leftOut.add('scripts');
      return out;
    };

    const clean = (n, above, inText) => {
      if (typeof n === 'string') return inText ? n : null;
      const type = localName(n.name);
      const name = GROUPS.includes(type) || !above.length ? 'g' : type;
      if (!SHAPES.includes(name)) {
        // Other programs' own data has a prefix (sodipodi:, i:) and draws nothing.
        if (!type.includes(':') && !SILENT.includes(type) && above.at(-1).type !== 'switch') leftOut.add(NAMES[type] || `<${type}>`);
        return null;
      }
      const chain = [...above, { type, id: attribute(n, 'id'), classes: (attribute(n, 'class') || '').split(/\s+/) }];
      const out = { name, attrs: cleanAttrs(n, chain), children: [], id: null, href: null };
      const id = attribute(n, 'id');
      if (id && /^[\w.:-]+$/.test(id)) {
        out.id = withPrefix(id);
        out.attrs.set('id', out.id);
      }
      const link = (attribute(n, 'href') ?? attribute(n, 'xlink:href') ?? '').trim();
      if (name === 'image') {
        if (!PICTURE.test(link)) {
          leftOut.add(link.startsWith('data:') ? 'pictures that aren’t PNG or JPEG' : 'pictures kept in other files');
          return null;
        }
        out.attrs.set('href', link.replace(/\s+/g, ''));
      } else if (name === 'use' || name.endsWith('Gradient')) {
        if (/^#[\w.:-]+$/.test(link)) {
          out.href = withPrefix(link.slice(1));
          out.attrs.set('href', `#${out.href}`);
        } else if (name === 'use') {
          if (link) leftOut.add('links to other files');
          return null;
        }
      }
      for (const c of n.children) {
        const kept = clean(c, chain, name === 'text' || name === 'tspan');
        if (kept !== null) out.children.push(kept);
      }
      return out;
    };

    const top = clean(root, [], false);
    for (const k of ['x', 'y', 'width', 'height', 'viewBox', 'preserveAspectRatio']) top.attrs.delete(k);
    if (countDrawn(top) > MAX_ELEMENTS) throw new SvgProblem(`It is too detailed: more than ${MAX_ELEMENTS.toLocaleString()} parts.`);
    const drawn = (n) => typeof n !== 'string' && (['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'image', 'use'].includes(n.name) || n.children.some(drawn));
    if (!empty && !drawn(top)) throw new SvgProblem('There is nothing in it that can be drawn.');

    const [w, h] = [readLength(attribute(root, 'width')), readLength(attribute(root, 'height'))];
    let viewBox = (attribute(root, 'viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (viewBox.length !== 4 || !viewBox.every(Number.isFinite) || !(viewBox[2] > 0) || !(viewBox[3] > 0)) {
      if (!w || !h) throw new SvgProblem('It doesn’t say how large it is.');
      viewBox = [0, 0, w.px ?? w.inches * 96, h.px ?? h.inches * 96];
    }
    const svg = top.attrs.size ? write(top) : top.children.map(write).join('');
    if (svg.length > MAX_SVG) throw new SvgProblem('It is too large, probably because of the pictures in it.');
    return { ok: true, svg, viewBox, width: w || { px: viewBox[2] }, height: h || { px: viewBox[3] }, leftOut: [...leftOut] };
  } catch (err) {
    if (err instanceof SvgProblem) return { ok: false, message: err.message };
    if (err instanceof RangeError) return { ok: false, message: 'It is nested too deeply.' };
    throw err;
  }
}
