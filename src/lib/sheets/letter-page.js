/**
 * A page of one's own letters, taken apart (pure): its strokes in, a letter set (letters.js) out.
 *
 * The page follows a layout: columns of characters, one a row, each column written three times. Where the columns and rows lie, and
 * how far apart, is measured from the ink itself: the layout is tried at many sizes and places, and the one that leaves the fewest strokes
 * astray and the fewest characters without ink is taken. A page that doesn't come near is refused, never guessed at.
 */
import { prepareInk, INK_UNITS } from './ink.js';

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** In Ncode units. A space in `rows` is a row left empty. `at`: the middle of each copy of the column. */
export const STANDARD_LAYOUT = Object.freeze({
  first: 23, // the line the first row stands on
  pitch: 2.985,
  capital: 2.75,
  groups: [
    { rows: `${AZ} {}Ωφ`, at: [19, 29, 37.5] },
    { rows: `${AZ.toLowerCase()} |^ø`, at: [46, 53.5, 61] },
    { rows: '0123456789.,:-!?/\\\'"_@#&()[]<>', at: [69, 76, 82] }
  ],
  /**
   * Signs written in the room left beside and below the columns; a page may do without them. `spots`: each copy's middle, across, and
   * its row; `up`: how far above that row's line its middle is.
   */
  extras: [
    { ch: '=', up: 1.2, spots: [[22.2, 26], [33, 26], [42.2, 26]] },
    { ch: '≈', up: 1.3, spots: [[50.4, 26], [57.2, 26], [63.3, 26]] },
    { ch: '~', up: 1.4, spots: [[86.5, 27], [86.5, 28], [86.5, 29]] },
    { ch: '+', up: 0.95, spots: [[46.1, 30], [54, 30], [61.3, 30]] },
    { ch: ';', up: 0.35, spots: [[71.6, 30], [76, 30], [80, 30]] },
    { ch: '*', up: 2, spots: [[16.7, 31], [26, 31], [35.5, 31]] },
    { ch: '$', up: 1.1, spots: [[45.7, 31], [53.2, 31], [60.7, 31]] },
    { ch: '%', up: 0.95, spots: [[66.7, 31], [72.2, 31], [78, 31]] }
  ]
});

/** Characters that hang below the line or float above it keep their height; every other one is stood on it. */
const HANGS = new Set('gjpqy,;Qφ_()[]{}|');
const FLOATS = new Set('-\'"^<>:/\\=≈~+*');
/** Those with a part as small as a slip of the pen. */
const DOTTED = new Set('.,:;!?ij\'"%');

/** Where the middle of a character's ink is looked for, from its line, on a page of the layout's own size. */
function middleOf(ch) {
  if ('gjpqy'.includes(ch)) return -0.1;
  if (/[a-z]/.test(ch)) return 'bdfhklt'.includes(ch) ? -1.2 : -0.6;
  if (ch === '.' || ch === ',') return -0.2;
  if (ch === ':') return -0.8;
  if (ch === '_') return 0.2;
  return '\'"'.includes(ch) ? -2.3 : -1.35;
}

/** Strokes this soon after another are likely of the same letter. */
const SOON_MS = 900;
const SOON = 0.2;
/** Further than this from every character, in Ncode units: not a letter's. */
const ASTRAY = 1.9;
/** The same, across, from the middle of its column. */
const BESIDE = 3;
/** The same, from the middle of an extra sign's spot. */
const AROUND = 1.6;
const SPECK = 0.25;
/** More copies unlike the others than this, and it is another kind of page. */
const MOST_UNLIKE = 0.12;

const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN; };
function* steps(from, to, by) { for (let v = from; v <= to + 1e-9; v += by) yield v; }

/** The columns' middles on this page. */
function findColumns(inks, xs) {
  const x0 = Math.min(...inks.map((s) => s.x));
  let best = { cost: Infinity };
  for (const k of steps(0.7, 1.4, 0.02)) {
    for (const first of steps(x0 - 1, x0 + 15, 0.5)) {
      const at = xs.map((x) => first + (x - xs[0]) * k);
      const count = at.map(() => 0);
      let cost = Math.abs(k - 1) * inks.length * 0.1;
      for (const { x } of inks) {
        let d = 3;
        let mine = -1;
        for (let i = 0; i < at.length; i++) if (Math.abs(at[i] - x) < d) { d = Math.abs(at[i] - x); mine = i; }
        cost += d;
        if (mine >= 0) count[mine]++;
      }
      for (const n of count) cost += 3 * Math.max(0, 10 - n);
      if (cost < best.cost) best = { cost, at, k };
    }
  }
  for (let round = 0; round < 3; round++) {
    best.at = best.at.map((x) => { const near = inks.filter((s) => Math.abs(s.x - x) < 3); return near.length > 9 ? median(near.map((s) => s.x)) : x; });
  }
  return best;
}

const columnOf = (at, x, reach) => {
  let best = 0;
  at.forEach((c, i) => { if (Math.abs(c - x) < Math.abs(at[best] - x)) best = i; });
  return Math.abs(at[best] - x) <= reach ? best : -1;
};

/** The first line and the distance between lines. */
function findRows(inks, columns, layout) {
  const own = inks.filter((s) => s.column >= 0);
  const y0 = Math.min(...own.map((s) => s.y));
  const cells = columns.reduce((n, c) => n + c.filter(Boolean).length, 0);
  let best = { cost: Infinity };
  for (const k of steps(0.7, 1.4, 0.01)) {
    const pitch = layout.pitch * k;
    for (const first of steps(y0, y0 + 25, 0.3)) {
      const filled = new Set();
      let cost = Math.abs(k - 1) * own.length * 0.1;
      for (const s of own) {
        const { row, off } = nearestRow(columns[s.column], s.y, { first, pitch, k });
        cost += Math.min(off / pitch, 0.7);
        if (row >= 0 && off < ASTRAY * k) filled.add(s.column * 1000 + row);
      }
      cost += (cells - filled.size) * 0.7;
      if (cost < best.cost) best = { cost, first, pitch, k };
    }
  }
  return best;
}

function nearestRow(column, y, { first, pitch, k }, prefer = -1) {
  const guess = Math.round((y - first) / pitch);
  let row = -1;
  let off = Infinity;
  for (let r = Math.max(0, guess - 1); r <= Math.min(column.length - 1, guess + 2); r++) {
    if (!column[r]) continue;
    const d = Math.abs(first + r * pitch + column[r].middle * k - y) - (r === prefer ? SOON * k : 0);
    if (d < off) { off = d; row = r; }
  }
  return { row, off };
}

/** Every stroke to its character: `{ found: Map "column/row" → strokes, astray: how many are no letter's }`. */
function deal(inks, columns, lines) {
  const found = new Map();
  let astray = 0;
  let last = null;
  for (const s of inks) {
    const soon = last && last.column === s.column && s.from - last.until < SOON_MS;
    const { row, off } = s.column < 0 ? { row: -1 } : nearestRow(columns[s.column], s.y, lines, soon ? last.row : -1);
    if (row < 0 || off >= ASTRAY * lines.k) { astray++; continue; }
    const key = `${s.column}/${row}`;
    if (!found.has(key)) found.set(key, []);
    found.get(key).push(s);
    last = { column: s.column, row, until: s.until };
  }
  return { found, astray };
}

/**
 * The strokes nearer an extra sign's spot than any letter: `{ found: Map "sign/copy" → strokes, others }`. The spots go by where the
 * columns and rows were found, so a page without the signs is read as if there were none.
 */
function dealExtras(inks, layout, xs, columns, across, lines) {
  const mean = (l) => l.reduce((n, v) => n + v, 0) / l.length;
  const [mx, ma] = [mean(xs), mean(across.at)];
  const wide = xs.reduce((n, x, i) => n + (x - mx) * (across.at[i] - ma), 0) / xs.reduce((n, x) => n + (x - mx) ** 2, 0);
  const spots = layout.extras.flatMap(({ up, spots: list }, i) => list.map(([x, row], copy) => (
    { key: `${i}/${copy}`, x: ma + (x - mx) * wide, y: lines.first + lines.pitch * (row - up / layout.pitch) })));
  const found = new Map();
  const others = [];
  for (const s of inks) {
    const toLetter = s.column < 0 ? Infinity : Math.hypot((s.x - across.at[s.column]) / wide, (nearestRow(columns[s.column], s.y, lines).off / lines.pitch) * layout.pitch);
    const far = (p) => Math.hypot((s.x - p.x) / wide, ((s.y - p.y) / lines.pitch) * layout.pitch);
    const spot = spots.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(spot) > AROUND || far(spot) >= toLetter) { others.push(s); continue; }
    if (!found.has(spot.key)) found.set(spot.key, []);
    found.get(spot.key).push(s);
  }
  return { found, others };
}

const boxOf = (list) => ({
  x0: Math.min(...list.map((s) => s.box.x0)), y0: Math.min(...list.map((s) => s.box.y0)),
  x1: Math.max(...list.map((s) => s.box.x1)), y1: Math.max(...list.map((s) => s.box.y1))
});

/** The lines again, by what stands on them: a straight fit that leaves out what lies far from it. */
function measureLines(found, columns, lines) {
  let feet = [];
  for (const [key, list] of found) {
    const [c, row] = key.split('/').map(Number);
    const { ch } = columns[c][row];
    if (!HANGS.has(ch) && !FLOATS.has(ch)) feet.push({ row, y: boxOf(list).y1 });
  }
  let { first, pitch } = lines;
  for (const reach of [1.2, 0.6, 0.6]) {
    const near = feet.filter((f) => Math.abs(f.y - first - pitch * f.row) < reach * lines.k);
    if (near.length < 20) break;
    const mr = near.reduce((n, f) => n + f.row, 0) / near.length;
    const my = near.reduce((n, f) => n + f.y, 0) / near.length;
    const over = near.reduce((n, f) => n + (f.row - mr) ** 2, 0);
    if (!over) break;
    pitch = near.reduce((n, f) => n + (f.row - mr) * (f.y - my), 0) / over;
    first = my - pitch * mr;
  }
  return { ...lines, first, pitch };
}

/** What makes one copy unlike the others: 'parts', another number of strokes; 'size'; or nothing. */
function doubtOf(v, all) {
  const others = all.filter((o) => o !== v);
  if (others.length < 2) return null;
  if (others.every((o) => o.strokes.length === others[0].strokes.length) && v.strokes.length !== others[0].strokes.length) return 'parts';
  const far = (a, b) => Math.abs(a - b) > 80 && Math.max(a, b) > 1.6 * Math.min(a, b);
  return far(v.w, median(others.map((o) => o.w))) || far(v.h, median(others.map((o) => o.h))) ? 'size' : null;
}

/**
 * @param {Array} strokes  as stored in the PageDoc
 * @param {{ rotation?: number, layout?: object }} [o]
 * @returns {{ ok: true, cap: number, letters: object, absent: string[], few: string[], astray: number, specks: number } | { ok: false, message: string }}
 *   `absent`: characters of the layout with no ink; `few`: with fewer copies than columns; `astray`: strokes that are no letter's
 */
export function readLetterPage(strokes, { rotation = 0, layout = STANDARD_LAYOUT } = {}) {
  const times = new Map((strokes || []).map((s) => [s?.id, s]));
  const inks = prepareInk(strokes, { rotation }).strokes.map((s) => {
    const { startTime = 0, endTime = startTime } = times.get(s.id) || {};
    return { ...s, x: (s.box.x0 + s.box.x1) / 2, y: (s.box.y0 + s.box.y1) / 2, from: startTime, until: endTime };
  });
  const no = { ok: false, message: 'This page doesn’t follow the layout for letters, so nothing was taken from it.' };
  const columns = layout.groups.flatMap((g) => g.at.map(() => [...g.rows].map((ch) => (ch === ' ' ? null : { ch, middle: middleOf(ch) }))));
  const xs = layout.groups.flatMap((g) => g.at);
  if (inks.length < 40) return no;

  const across = findColumns(inks, xs);
  for (const s of inks) s.column = columnOf(across.at, s.x, BESIDE * across.k);
  if (!inks.some((s) => s.column >= 0)) return no;
  let lines = findRows(inks, columns, layout);
  for (let round = 0; round < 2; round++) lines = measureLines(deal(inks, columns, lines).found, columns, lines);
  const more = dealExtras(inks, layout, xs, columns, across, lines);
  const { found, astray } = deal(more.others, columns, lines);

  const letters = {};
  let specks = 0;
  const heights = [];
  const inOrder = (found) => [...found].map(([key, list]) => [...key.split('/').map(Number), list]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const written = [
    ...inOrder(found).map(([c, row, list]) => ({ ...columns[c][row], row, list })),
    ...inOrder(more.found).map(([i, copy, list]) => ({ ch: layout.extras[i].ch, row: layout.extras[i].spots[copy][1], list }))
  ];
  for (const { ch, row, list } of written) {
    const small = (s) => s.box.x1 - s.box.x0 < SPECK && s.box.y1 - s.box.y0 < SPECK;
    const kept = DOTTED.has(ch) ? list : list.filter((s) => !small(s));
    specks += list.length - kept.length;
    if (!kept.length) continue;
    const b = boxOf(kept);
    const line = HANGS.has(ch) || FLOATS.has(ch) ? lines.first + lines.pitch * row : b.y1;
    const [ox, oy] = [Math.round(b.x0 * INK_UNITS), Math.round(line * INK_UNITS)];
    if (AZ.includes(ch) && !HANGS.has(ch)) heights.push(b.y1 - b.y0);
    (letters[ch] ??= []).push({
      id: kept[0].id, w: Math.round((b.x1 - b.x0) * INK_UNITS), h: Math.round((b.y1 - b.y0) * INK_UNITS),
      strokes: kept.map(({ xy, force }) => ({ xy: xy.map((v, i) => v - (i % 2 ? oy : ox)), ...(force?.every(Number.isFinite) ? { f: force } : {}) }))
    });
  }
  const wanted = layout.groups.flatMap((g) => [...g.rows].filter((ch) => ch !== ' ').map((ch) => ({ ch, n: g.at.length })));
  const cells = wanted.reduce((n, w) => n + w.n, 0);
  const filled = wanted.reduce((n, w) => n + (letters[w.ch]?.length || 0), 0);
  wanted.push(...layout.extras.map(({ ch, spots }) => ({ ch, n: spots.length })));
  if (filled < cells * 0.6 || astray > inks.length * 0.35 || heights.length < 20) return no;

  let unlike = 0;
  const ordered = {};
  for (const { ch } of wanted) {
    if (!letters[ch]) continue;
    ordered[ch] = letters[ch].map((v) => {
      const doubt = doubtOf(v, letters[ch]);
      if (doubt) unlike++;
      const { h: _, ...rest } = v;
      return doubt ? { ...rest, doubt } : rest;
    });
  }
  // Any full page has ink everywhere; on this one the copies of a letter are alike.
  if (unlike > filled * MOST_UNLIKE) return no;
  return {
    ok: true, cap: Math.round(median(heights) * INK_UNITS), letters: ordered, astray, specks,
    absent: wanted.filter((w) => !letters[w.ch]).map((w) => w.ch),
    few: wanted.filter((w) => letters[w.ch] && letters[w.ch].length < w.n).map((w) => w.ch)
  };
}
