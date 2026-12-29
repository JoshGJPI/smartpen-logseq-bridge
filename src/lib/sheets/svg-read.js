/**
 * A small, strict XML reader for an SVG file from outside (pure; svg-clean.js decides what of it is kept). Its own, not
 * the browser's, so that nothing is ever loaded or run while reading, and the same bytes read the same everywhere.
 * DOCTYPE, comments and processing instructions are skipped; entities other than XML's own five are never expanded.
 */

/** Why a file can't be used, in words for the user. */
export class SvgProblem extends Error {}
const bad = (why) => { throw new SvgProblem(why); };

const MAX_DEPTH = 200;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Text with its entities read, or null when it uses one the file made up. */
function decode(text) {
  let own = false;
  const out = text.replace(/&(#x[0-9a-f]+|#\d+|[\w.:-]+);?/gi, (whole, name) => {
    if (name[0] === '#') {
      const n = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return n > 8 && n <= 0x10ffff && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : '';
    }
    if (Object.hasOwn(ENTITIES, name)) return ENTITIES[name];
    own = true;
    return '';
  });
  return own ? null : out;
}

const NAME = /[A-Za-z_][\w.:-]*/y;
const ATTRIBUTE = /\s*([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y;

/** The end of a DOCTYPE, past a list of its own in brackets. */
function afterDoctype(s, from) {
  const open = s.indexOf('[', from);
  const end = s.indexOf('>', from);
  if (open < 0 || open > end) return end;
  const close = s.indexOf(']', open);
  return close < 0 ? -1 : s.indexOf('>', close);
}

/**
 * @param {string} s
 * @param {number} maxElements
 * @returns {{ name: string, attrs: Map<string, string|null>, children: Array }} the root; a child is an element or a string
 */
export function readXml(s, maxElements) {
  const top = { name: '', attrs: new Map(), children: [] };
  const open = [top];
  let count = 0;
  let at = 0;
  const skipTo = (mark, from) => {
    const end = s.indexOf(mark, from);
    if (end < 0) bad('It is cut off or damaged.');
    return end + mark.length;
  };
  const addText = (text) => { if (open.length > 1) open.at(-1).children.push(text); };
  while (at < s.length) {
    const next = s.indexOf('<', at);
    const text = s.slice(at, next < 0 ? s.length : next);
    if (text) addText(decode(text) ?? bad('It uses entities of its own, which aren’t read. Save it as a plain SVG.'));
    if (next < 0) break;
    at = next;
    if (s.startsWith('<!--', at)) at = skipTo('-->', at + 4);
    else if (s.startsWith('<![CDATA[', at)) {
      const end = skipTo(']]>', at);
      addText(s.slice(at + 9, end - 3));
      at = end;
    } else if (s.startsWith('<?', at)) at = skipTo('?>', at);
    else if (s.startsWith('<!', at)) {
      const end = afterDoctype(s, at);
      if (end < 0) bad('It is cut off or damaged.');
      at = end + 1;
    } else if (s[at + 1] === '/') {
      NAME.lastIndex = at + 2;
      const name = NAME.exec(s)?.[0];
      if (open.length < 2 || name !== open.at(-1).name) bad('It is damaged: its tags don’t match.');
      open.pop();
      at = skipTo('>', at);
    } else {
      NAME.lastIndex = at + 1;
      const name = NAME.exec(s)?.[0] ?? bad('It is damaged: a tag can’t be read.');
      if (++count > maxElements) bad(`It is too detailed: more than ${maxElements.toLocaleString()} parts.`);
      const node = { name, attrs: new Map(), children: [] };
      at += 1 + name.length;
      for (;;) {
        ATTRIBUTE.lastIndex = at;
        const m = ATTRIBUTE.exec(s);
        if (!m) break;
        node.attrs.set(m[1], decode(m[2] ?? m[3]));
        at = ATTRIBUTE.lastIndex;
      }
      const end = /\s*(\/?)>/y;
      end.lastIndex = at;
      const e = end.exec(s) ?? bad('It is damaged: a tag can’t be read.');
      at = end.lastIndex;
      open.at(-1).children.push(node);
      if (!e[1]) open.push(node);
      if (open.length > MAX_DEPTH) bad('It is nested too deeply.');
    }
  }
  if (open.length > 1) bad('It is cut off or damaged.');
  return top.children.find((c) => typeof c !== 'string') ?? bad('It isn’t an SVG file.');
}
