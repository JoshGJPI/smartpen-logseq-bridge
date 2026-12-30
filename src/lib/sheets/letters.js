/**
 * A set of handwritten letters (pure): what lettering/letters.json in the data folder holds, and which copy of a letter is
 * drawn where. letter-page.js makes one from a page, hand.js writes with it.
 *
 *   { version: 1, made, from: { book, page }, cap, letters: { "A": [variant, …] } }
 *   variant: { id, w, strokes: [{ xy: [x, y, …], f?: [force, …] }], off?: true, doubt?: 'parts' | 'size' }
 *
 * Lengths are 1/100 Ncode unit (INK_UNITS): x from the letter's left edge, y from the line it stands on (up is negative), `cap` a
 * capital's height. `id` is its first stroke's, so a page read again keeps what was left out (`off`).
 *
 * A title block and a frozen sheet hold a copy, `{ cap, letters }`, of what they need (lettersFor): they never change with the set.
 */
import { normalizeProfile } from '../sketch-width.js';

export const LETTERS_VERSION = 1;

/** Signs that are written the same, and the one they stand for. */
const SAME = Object.freeze({
  'Ø': 'ø', '∅': 'ø', '⌀': 'ø', 'Φ': 'φ', 'ϕ': 'φ', '\u2126': 'Ω',
  '‘': "'", '’': "'", '‚': "'", '‛': "'", '′': "'", '“': '"', '”': '"', '„': '"', '‟': '"', '″': '"',
  '‐': '-', '‑': '-', '‒': '-', '–': '-', '—': '-', '―': '-', '−': '-', '…': '...'
});

/** The letters some words are written with. */
export const plainLetters = (text) => [...String(text).normalize('NFC')].flatMap((c) => (Object.hasOwn(SAME, c) ? [...SAME[c]] : [c]));

/** The copies of a letter that may be used, or none. */
export const variantsOf = (set, ch) => (Object.hasOwn(set.letters, ch) ? set.letters[ch].filter((v) => !v.off) : []);

/** The letters of some words the set doesn't have, each once. */
export const missingLetters = (text, set) => [...new Set(plainLetters(text))].filter((c) => c.trim() && !variantsOf(set, c).length);

/** What a keyboard has and the set doesn't. */
export const notInSet = (set) => missingLetters(Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join(''), set);

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isLength = (v) => Number.isFinite(v) && Math.abs(v) < 1e5;
const isVariant = (v) => isObject(v) && isLength(v.w) && v.w >= 0 && Array.isArray(v.strokes) && v.strokes.length > 0 && v.strokes.every((s) => isObject(s)
  && Array.isArray(s.xy) && s.xy.length >= 2 && s.xy.length % 2 === 0 && s.xy.every(isLength)
  && (s.f === undefined || (Array.isArray(s.f) && s.f.length === s.xy.length / 2 && s.f.every(isLength))));

/** Is this `{ cap, letters }`, whole? What isn't would be drawn wrong. */
export const areLetters = (v) => isObject(v) && isLength(v.cap) && v.cap > 0 && isObject(v.letters)
  && Object.values(v.letters).every((list) => Array.isArray(list) && list.every(isVariant));

/** @returns {{ ok: true, set: object } | { ok: false, message: string }} */
export function readLetterSet(text) {
  let raw = null;
  try { raw = JSON.parse(text); } catch { /* said below */ }
  if (Number.isInteger(raw?.version) && raw.version > LETTERS_VERSION) return { ok: false, message: 'Your letters were saved by a newer version of the app. Update this one to use them.' };
  if (raw?.version !== LETTERS_VERSION || !areLetters(raw)) return { ok: false, message: 'The file with your letters is damaged. Make them again from the page.' };
  return { ok: true, set: raw };
}

/** One letter a line. */
export function serializeLetterSet({ letters, ...set }) {
  const head = JSON.stringify({ ...set, version: LETTERS_VERSION }, null, 2).slice(0, -2);
  return `${head},\n  "letters": {\n${Object.entries(letters).map(([ch, list]) => `    ${JSON.stringify(ch)}: ${JSON.stringify(list)}`).join(',\n')}\n  }\n}\n`;
}

/** A copy to be kept with some words: the letters in them, or all where a field can bring any. Every one is drawn the same from it. */
export function lettersFor(set, texts) {
  const all = texts.some((t) => t.includes('{{'));
  const wanted = all ? Object.keys(set.letters) : [...new Set(texts.flatMap(plainLetters))];
  const letters = {};
  for (const ch of wanted) {
    const list = variantsOf(set, ch);
    if (list.length) letters[ch] = list.map(({ w, strokes }) => ({ w, strokes }));
  }
  return { cap: set.cap, letters };
}

/** With one copy of a letter left out, or taken back. */
export const withVariant = (set, ch, at, on) => ({
  ...set,
  letters: { ...set.letters, [ch]: set.letters[ch].map((v, i) => { const { off: _, ...rest } = v; return i !== at ? v : on ? rest : { ...rest, off: true }; }) }
});

/** A page read again: what was left out of the last set stays so. */
export function keepLeftOut(set, last) {
  const out = new Set(Object.entries(last?.letters || {}).flatMap(([ch, list]) => list.filter((v) => v.off).map((v) => `${ch}${v.id}`)));
  return Object.entries(set.letters).reduce((s, [ch, list]) => list.reduce((t, v, i) => (out.has(`${ch}${v.id}`) ? withVariant(t, ch, i, false) : t), s), set);
}

/**
 * Thick and thin lines for these letters: a profile (lib/sketch-width.js) from half to one and a half times an even line, over the force
 * they were written with. A drawing's styles take a light hand for granted, and letters pressed harder came out as heavy as it goes.
 */
export function letterProfile(set) {
  const force = Object.values(set.letters).flat().flatMap((v) => v.strokes.flatMap((s) => s.f || [])).sort((a, b) => a - b);
  const at = (part) => force[Math.floor(part * (force.length - 1))] ?? 0;
  const [low, high] = [at(0.1), at(0.9)];
  return normalizeProfile({ minWidth: 0.08, maxWidth: 0.27, gamma: 1, pressureFloor: low, pressureCeil: Math.max(high, low + 20), smoothing: 3, slewLimit: 0.12, flatWidth: 0.17 });
}

/* ---------- which copy ---------- */

/** An even spread of numbers from 0 to 1, always the same for the same start (mulberry32). */
function randomFrom(start) {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * Which copy each letter gets, asked letter by letter: all of a letter's copies in a shuffled order, then again in another, never one
 * twice in a row. It goes by the seed, the letter and how many of it came before, so words added at the end change nothing before them.
 * @returns {(ch: string) => object|null} null: not in the set
 */
export function chooser(set, seed) {
  const bags = new Map();
  return (ch) => {
    const list = variantsOf(set, ch);
    if (list.length < 2) return list[0] || null;
    if (!bags.has(ch)) bags.set(ch, { random: randomFrom(Math.imul(seed ^ ch.codePointAt(0), 0x9e3779b1) ^ seed), order: [], last: -1 });
    const bag = bags.get(ch);
    if (!bag.order.length) {
      const order = list.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(bag.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      if (order[0] === bag.last) order.push(order.shift());
      bag.order = order;
    }
    bag.last = bag.order.shift();
    return list[bag.last];
  };
}

/** What Shuffle gives. */
export const newSeed = (random = Math.random) => 1 + Math.floor(random() * 0x7ffffffe);
