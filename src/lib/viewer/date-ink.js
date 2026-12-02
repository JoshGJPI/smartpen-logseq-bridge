/**
 * date-ink — which strokes of a line carry a date phrase (v4.4.0,
 * docs/DATE-REFS-SPEC.md Phase 3, 3.1). Pure; the reader's DateMarkLayer draws
 * the result.
 *
 * MyScript's word boxes are never stored, so a phrase's ink is found from the
 * line's own linked strokes, in the page's reading frame:
 *
 *   1. ROWS. A long line wraps onto a second row; each row is found from its
 *      letter-sized strokes, and ink linked to the line from a neighbouring line
 *      (a dash or a dot of the next line: common on real pages) is left out as
 *      stray. The rows are then read end to end, as one row.
 *   2. WORDS. The text says how many words there are, so the ink is split at
 *      that many widest gaps (one more for a task's box, which parseTaskMarker
 *      took out of the text). The split is trusted (`words`) only when the gaps
 *      taken clearly stand out from the ones left (MIN_CONTRAST) and every word
 *      sits about where its letters put it along the line (MAX_MISS).
 *   3. NEAR. Otherwise the ink is cut at plain word gaps (WORD_GAP_FACTOR) and
 *      the clusters nearest the phrase's character position in proportion are
 *      taken (character offset / text length ≈ x offset / ink width).
 *   4. LINE. When that is ambiguous too, the whole line's ink, and the hover says
 *      "in this line".
 *
 * A line with much less ink than text (SPARSE_INK) is not marked at all: most of
 * its ink is linked elsewhere, and any pick would be a guess.
 *
 * Tuned on the real data folder (2026-12-02, 83 trustworthy pages, 124 date
 * phrases): a fixed gap threshold matched the word count on at most 28% of
 * lines; the count-driven split is what makes `words` usable.
 *
 * Only for a trustworthy page (lib/viewer/ink-text.js isTrustworthyTranscript):
 * elsewhere the stored links are wrong and the caller draws nothing.
 *
 * Tested in `src/lib/__tests__/date-ink.test.js`.
 */
import { normalizeRotation, rotateStoredPoints, unrotatePoint, NOMINAL_FRAME } from '$lib/page-orientation.js';
import { pageDateRefs, whenLabel, dayShort } from '$lib/date-refs.js';
import { buildTranscriptionText } from '$lib/tag-scope.js';

/** A plain word gap: at least this share of the line's height (the `near` fallback's cut). */
export const WORD_GAP_FACTOR = 0.5;
/** Word-for-word only when the gaps taken stand out this much from the widest one left … */
export const MIN_CONTRAST = 1.25;
/** … and no word lands further than this share of the line from where its letters put it. */
export const MAX_MISS = 0.08;
/** A proportional pick wider than this many times the phrase's share of the ink is a guess too far. */
export const NEAR_SPREAD = 2.2;
/** Rows of a wrapped line: two groups of letter strokes whose mean centres are this many line heights apart. */
export const ROW_SPLIT = 1.2;
/** A speck: a cluster with no letter-sized stroke (or ≤ 2 strokes at a row's end) this many line heights from the rest. */
const ISOLATED_GAP = 2.5;
/** A second row covering less than this share of what the fullest row covers is stray, not a wrap. */
const MIN_COVERAGE = 0.55;
/** Stray ink: a stroke whose centre is further than this many line heights from its nearest row … */
export const STRAY_BAND = 0.9;
/** … and which misses that row's middle ± half a line height (a t-bar or a descender never does). */
const CORE_BAND = 0.5;
/** A row with fewer letter-sized strokes than this is stray ink from a neighbouring line. */
const MIN_ROW_LETTERS = 3;
/** Fewer kept strokes than this per letter of text: most of the line's ink isn't linked to it. */
export const SPARSE_INK = 0.45;
/** More strokes than this per letter: ink of another line is linked here too (the median is 1.1). */
export const DENSE_INK = 3;
/** Rows read end to end are joined by a gap of this many line heights. */
const ROW_BREAK = 1.2;

/** Each stroke's box, in the frame of its points. Strokes with no usable point are left out. */
function strokeBoxes(strokes) {
  const out = [];
  for (const s of strokes || []) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of (s && s.points) || []) {
      const x = p && p[0], y = p && p[1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (minX <= maxX) out.push({ id: s.id, minX, maxX, minY, maxY });
  }
  return out;
}

/** The line's writing height: the 75th-percentile stroke height (dots and dashes count low, loops high). */
function lineHeight(boxes) {
  const hs = boxes.map((b) => b.maxY - b.minY).sort((a, b) => a - b);
  return hs.length ? hs[Math.min(hs.length - 1, Math.floor(hs.length * 0.75))] : 0;
}

const centreY = (b) => (b.minY + b.maxY) / 2;

/**
 * A line's ink as rows of writing, top to bottom, each a list of stroke boxes, and the ids of
 * the stray ink that belongs to no row. A row's middle is the mean centre of its letter-sized
 * strokes (at least half the line height); every other stroke goes to the nearest row.
 *
 * @returns {{ rows: Array<Array<{id,minX,maxX,minY,maxY}>>, stray: string[], height: number }}
 */
export function readingRows(strokes) {
  const boxes = strokeBoxes(strokes);
  const h = lineHeight(boxes);
  if (!boxes.length) return { rows: [], stray: [], height: 0 };
  if (!(h > 0)) return { rows: [boxes], stray: [], height: 0 };
  const isLetter = (b) => b.maxY - b.minY >= 0.5 * h;
  const centres = boxes.filter(isLetter).map(centreY).sort((a, b) => a - b);
  const mids = rowMiddles(centres, h);
  const rows = mids.map(() => []);
  const stray = [];
  for (const b of boxes) {
    const c = centreY(b);
    let k = 0;
    mids.forEach((m, i) => { if (Math.abs(c - m) < Math.abs(c - mids[k])) k = i; });
    const m = mids[k];
    if (Math.abs(c - m) > STRAY_BAND * h && (b.maxY < m - CORE_BAND * h || b.minY > m + CORE_BAND * h)) stray.push(b.id);
    else rows[k].push(b);
  }
  // A speck far out at a row's end (a dot or dash of the next line, or a stray tick) is stray too.
  const kept = rows.filter((r) => r.length).map((row) => {
    const parts = clustersOf(row, ISOLATED_GAP * h);
    if (parts.length < 2) return row;
    const ids = new Set(row.map((b) => b.id));
    const byId = new Map(row.map((b) => [b.id, b]));
    parts.forEach((p, i) => {
      const speck = !p.ids.some((id) => isLetter(byId.get(id))) || (p.ids.length <= 2 && (i === 0 || i === parts.length - 1));
      if (speck) for (const id of p.ids) { ids.delete(id); stray.push(id); }
    });
    return row.filter((b) => ids.has(b.id));
  }).filter((r) => r.length);
  // A row whose ink covers little of its width is the next line's fragments, not a wrap.
  const full = Math.max(...kept.map(coverage));
  const rowsOut = kept.filter((r) => {
    if (kept.length < 2 || coverage(r) >= MIN_COVERAGE * full) return true;
    for (const b of r) stray.push(b.id);
    return false;
  });
  return { rows: rowsOut, stray, height: h };
}

/** Share of a row's width its strokes cover (union of their x ranges); writing ≈ 0.8, a row of specks far less. */
function coverage(row) {
  const xs = [...row].sort((a, b) => a.minX - b.minX);
  let covered = 0, from = xs[0].minX, to = xs[0].maxX;
  for (const b of xs.slice(1)) {
    if (b.minX > to) { covered += to - from; from = b.minX; to = b.maxX; }
    else to = Math.max(to, b.maxX);
  }
  covered += to - from;
  const extent = Math.max(...xs.map((b) => b.maxX)) - xs[0].minX;
  return extent > 0 ? covered / extent : 1;
}

/**
 * The middles of a line's rows, top to bottom, from its letter strokes' sorted centres: split in
 * two where that leaves two groups whose means are ROW_SPLIT line heights apart (each at least
 * MIN_ROW_LETTERS strokes), then each part again. A single row's descenders and loops never
 * pull its halves that far apart.
 */
function rowMiddles(centres, h) {
  const n = centres.length;
  const mean = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += centres[i]; return s / (b - a); };
  if (!n) return [];
  if (n < 2 * MIN_ROW_LETTERS) return [mean(0, n)];
  let best = null;
  for (let i = MIN_ROW_LETTERS; i <= n - MIN_ROW_LETTERS; i++) {
    const m1 = mean(0, i), m2 = mean(i, n);
    let cost = 0;
    for (let j = 0; j < n; j++) cost += (centres[j] - (j < i ? m1 : m2)) ** 2;
    if (!best || cost < best.cost) best = { i, cost, m1, m2 };
  }
  if (best.m2 - best.m1 < ROW_SPLIT * h) return [mean(0, n)];
  return [...rowMiddles(centres.slice(0, best.i), h), ...rowMiddles(centres.slice(best.i), h)];
}

/** The rows laid end to end as one row read left to right (x shifted, y kept). */
function endToEnd(rows, h) {
  const out = [];
  let offset = 0;
  for (const row of rows) {
    const x0 = Math.min(...row.map((b) => b.minX));
    const x1 = Math.max(...row.map((b) => b.maxX));
    for (const b of row) out.push({ ...b, minX: b.minX - x0 + offset, maxX: b.maxX - x0 + offset });
    offset += x1 - x0 + ROW_BREAK * h;
  }
  return out;
}

function grow(c, b) {
  c.ids.push(b.id);
  c.maxX = Math.max(c.maxX, b.maxX);
  c.minY = Math.min(c.minY, b.minY);
  c.maxY = Math.max(c.maxY, b.maxY);
}

const cluster = (b) => ({ ids: [b.id], minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY });

/** Clusters of boxes left to right, a new one at every gap wider than `gap`. */
function clustersOf(boxes, gap) {
  const out = [];
  for (const b of [...boxes].sort((x, y) => x.minX - y.minX)) {
    const cur = out[out.length - 1];
    if (cur && b.minX - cur.maxX <= gap) grow(cur, b);
    else out.push(cluster(b));
  }
  return out;
}

/**
 * Word clusters of one row of strokes, left to right: `{ ids, minX, maxX, minY, maxY }`.
 * A stroke joins the cluster before it unless it starts more than WORD_GAP_FACTOR line
 * heights to the right of everything in it (so an i-dot or a t-bar stays with its word).
 */
export function wordClusters(strokes, { gapFactor = WORD_GAP_FACTOR } = {}) {
  const boxes = strokeBoxes(strokes);
  return boxes.length ? clustersOf(boxes, Math.max(lineHeight(boxes) * gapFactor, 0.05)) : [];
}

/**
 * Boxes split into exactly `count` clusters at their `count - 1` widest gaps (a gap is
 * measured from everything to its left, so an i-dot or t-bar never opens one).
 * `contrast` = narrowest gap taken / widest gap left (Infinity when none is left); null when
 * the ink has fewer gaps than that.
 */
function splitBoxes(boxes, count) {
  const sorted = [...boxes].sort((a, b) => a.minX - b.minX);
  if (!sorted.length || count < 1) return null;
  const gaps = [];
  let reach = sorted[0].maxX;
  for (let i = 1; i < sorted.length; i++) {
    const g = sorted[i].minX - reach;
    if (g > 0) gaps.push({ i, g });
    reach = Math.max(reach, sorted[i].maxX);
  }
  if (gaps.length < count - 1) return null;
  const bySize = [...gaps].sort((a, b) => b.g - a.g);
  const taken = bySize.slice(0, count - 1);
  const cuts = new Set(taken.map((t) => t.i));
  const left = bySize[count - 1];
  const contrast = !taken.length || !left ? Infinity : taken[taken.length - 1].g / left.g;
  const clusters = [];
  sorted.forEach((b, i) => {
    const cur = clusters[clusters.length - 1];
    if (cur && !cuts.has(i)) grow(cur, b);
    else clusters.push(cluster(b));
  });
  return { clusters, contrast };
}

/** One row of strokes split at its `count - 1` widest gaps: `{ clusters, contrast }`, or null. */
export function splitAtGaps(strokes, count) {
  return splitBoxes(strokeBoxes(strokes), count);
}

/**
 * Word spans `{ start, end }` of a text: runs of non-space, or with `dashes`, a dash inside a
 * word stands alone ("schedule-just" → schedule, -, just: often written with gaps around it).
 */
export function textWords(text, { dashes = false } = {}) {
  const out = [];
  const re = dashes ? /[^\s\-–—]+|[\-–—]+/g : /\S+/g;
  let m;
  while ((m = re.exec(String(text || ''))) !== null) out.push({ start: m.index, end: m.index + m[0].length });
  return out;
}

/** Each cluster's centre against its word's centre, as shares of the ink and the text: the worst miss. */
export function proportionMiss(clusters, words) {
  const x0 = clusters[0].minX, width = clusters[clusters.length - 1].maxX - x0;
  const t0 = words[0].start, len = words[words.length - 1].end - t0;
  if (!(width > 0) || !(len > 0)) return 0;
  let worst = 0;
  clusters.forEach((c, i) => {
    const cx = ((c.minX + c.maxX) / 2 - x0) / width;
    const wx = ((words[i].start + words[i].end) / 2 - t0) / len;
    worst = Math.max(worst, Math.abs(cx - wx));
  });
  return worst;
}

/** A task box: about square and no wider than a short word. */
function looksLikeBox(c, h) {
  const w = c.maxX - c.minX, ht = c.maxY - c.minY;
  return w > 0 && ht > 0 && w / ht > 0.5 && w / ht < 2 && w <= Math.max(h, ht) * 1.6;
}

/** Which clusters (of the rows laid end to end) hold words first..last, and how sure that is; null = unsure. */
function pickClusters(flat, h, words, first, last, task) {
  return wordsPick(flat, h, words, first, last, task) || nearPick(flat, h, words, first, last, task);
}

/** Word for word, when the split is clear: `{ picked, how: 'words', miss }`, or null. */
function wordsPick(flat, h, words, first, last, task) {
  const boxed = task ? splitBoxes(flat, words.length + 1) : null;
  const split = boxed && looksLikeBox(boxed.clusters[0], h)
    ? { ...boxed, clusters: boxed.clusters.slice(1) }
    : splitBoxes(flat, words.length);
  if (!split || split.contrast < MIN_CONTRAST) return null;
  const miss = proportionMiss(split.clusters, words);
  return miss <= MAX_MISS ? { picked: split.clusters.slice(first, last + 1), how: 'words', miss } : null;
}

/** In proportion, on plain word gaps: `{ picked, how: 'near' }`, or null when ambiguous. */
function nearPick(flat, h, words, first, last, task) {
  let clusters = clustersOf(flat, Math.max(h * WORD_GAP_FACTOR, 0.05));
  if (task && clusters.length > 1 && looksLikeBox(clusters[0], h)) clusters = clusters.slice(1);
  const x0 = clusters[0].minX, width = clusters[clusters.length - 1].maxX - x0;
  const textStart = words[0].start, textLen = words[words.length - 1].end - textStart;
  if (!(width > 0) || !(textLen > 0)) return null;
  const t0 = x0 + (width * (words[first].start - textStart)) / textLen;
  const t1 = x0 + (width * (words[last].end - textStart)) / textLen;
  const overlap = (c) => Math.max(0, Math.min(c.maxX, t1) - Math.max(c.minX, t0));
  let picked = clusters.filter((c) => overlap(c) >= 0.5 * Math.max(c.maxX - c.minX, 1e-6));
  if (!picked.length) {
    const best = clusters.reduce((a, c) => (overlap(c) > overlap(a) ? c : a), clusters[0]);
    if (overlap(best) > 0) picked = [best];
  }
  if (!picked.length) return null;
  // Everything picked while the phrase is only part of the text: no better than the line.
  if (picked.length === clusters.length && last - first + 1 < words.length) return null;
  const pMin = Math.min(...picked.map((c) => c.minX)), pMax = Math.max(...picked.map((c) => c.maxX));
  if (pMax - pMin > NEAR_SPREAD * (t1 - t0)) return null;
  return { picked, how: 'near' };
}

function boxOf(list) {
  return {
    minX: Math.min(...list.map((c) => c.minX)), maxX: Math.max(...list.map((c) => c.maxX)),
    minY: Math.min(...list.map((c) => c.minY)), maxY: Math.max(...list.map((c) => c.maxY))
  };
}

/**
 * A mark's box: its strokes' box, with the foot at the 80th percentile of their feet once there
 * are a few, so one long descender (or a stroke of the row below) doesn't drop the underline.
 */
function markBox(list) {
  const box = boxOf(list);
  if (list.length >= 4) {
    const feet = list.map((b) => b.maxY).sort((a, b) => a - b);
    box.maxY = feet[Math.floor((feet.length - 1) * 0.8)];
  }
  return box;
}

/**
 * The strokes of the phrase `text.slice(start, end)` among one line's linked strokes.
 *
 * @param {Array<{id: string, points: Array}>} lineStrokes  the line's strokes, in the reading frame
 * @param {string} text   the line's text (no leading indent)
 * @param {number} start  phrase start in `text`
 * @param {number} end    phrase end in `text`
 * @param {{task?: boolean}} [opts]  task: the line has a box (checked not null)
 * @returns {{ ids: string[], boxes: Array<{minX,maxX,minY,maxY}>, how: 'words'|'near'|'line' } | null}
 *   `boxes`: one per row the mark covers, in the reading frame. null when the line has no ink,
 *   too little of it (SPARSE_INK), or the phrase is not in the text.
 */
export function phraseStrokes(lineStrokes, text, start, end, opts = {}) {
  const body = String(text || '');
  if (!(start >= 0 && end > start && end <= body.length)) return null;
  const span = (words) => {
    const first = words.findIndex((w) => w.end > start);
    let last = -1;
    words.forEach((w, i) => { if (w.start < end) last = i; });
    return first < 0 || last < first ? null : { words, first, last };
  };
  const plain = span(textWords(body));
  if (!plain) return null;
  const readings = [plain];
  if (/\S[\-–—]|[\-–—]\S/.test(body)) readings.push(span(textWords(body, { dashes: true })));
  const { rows, height } = readingRows(lineStrokes);
  const kept = rows.reduce((n, r) => n + r.length, 0);
  const letters = body.replace(/\s/g, '').length;
  if (!kept || kept < SPARSE_INK * letters) return null;

  // Several rows may be a wrap, or the next line's ink linked here: each row alone is tried too,
  // unless its ink is far out of proportion to the text (DENSE_INK), and of every row choice and
  // both readings of a dash (written apart or joined), the cleanest word-for-word split wins.
  const task = !!opts.task;
  const fits = (n) => n >= SPARSE_INK * letters && n <= DENSE_INK * letters;
  const choices = rows.length > 1 ? [rows, ...rows.map((r) => [r])] : [rows];
  const usable = choices.filter((c) => fits(c.reduce((n, r) => n + r.length, 0)));
  let found = null;
  for (const choice of usable.length ? usable : [rows]) {
    const flat = endToEnd(choice, height);
    for (const r of readings) {
      const got = r && wordsPick(flat, height, r.words, r.first, r.last, task);
      if (got && (!found || got.miss < found.miss)) found = got;
    }
  }
  found = found || nearPick(endToEnd(usable.length ? usable[0] : rows, height), height, plain.words, plain.first, plain.last, task);
  const ids = found ? new Set(found.picked.flatMap((c) => c.ids)) : null;
  const marked = rows.map((r) => (ids ? r.filter((b) => ids.has(b.id)) : r)).filter((r) => r.length);
  return {
    ids: marked.flat().map((b) => b.id),
    boxes: marked.map(markBox),
    how: found ? found.how : 'line'
  };
}

/**
 * A mark's shapes in the page's STORED frame (what PageInk draws, inside its rotation
 * transform), from a box in the reading frame: the underline just below the box's
 * reading-frame foot, and the box's four corners down to that line (a hit area).
 *
 * @param {{minX,maxX,minY,maxY}} box  reading frame, Ncode
 * @param {number} rotation  the page's display rotation (the reading frame's turn)
 * @param {number} [gap]  how far below the ink the line sits, Ncode
 * @returns {{ underline: Array<[number, number]>, corners: Array<[number, number]> }}
 */
export function markShapes(box, rotation, gap = 0.35) {
  const turned = !!normalizeRotation(rotation);
  const back = (x, y) => (turned ? unrotatePoint(x, y, rotation, NOMINAL_FRAME) : [x, y]);
  const y = box.maxY + gap;
  return {
    underline: [back(box.minX, y), back(box.maxX, y)],
    corners: [back(box.minX, box.minY), back(box.maxX, box.minY), back(box.maxX, y), back(box.minX, y)]
  };
}

/** Strokes in the reading frame (a copy of `{ id, points }` when turned), as line-match's frame. */
export function inReadingFrame(strokes, rotation) {
  if (!normalizeRotation(rotation)) return strokes;
  return strokes.map((s) => ({ id: s.id, points: rotateStoredPoints(s.points || [], rotation) }));
}

/**
 * Every date mark of a page: each ref (lib/date-refs.js pageDateRefs over the page's own lines)
 * with the ink it underlines, `ink: { ids, how, shapes }`, or `ink: null` when it can't be put on
 * the ink (an untrusted page, a line with no or too little linked ink). Reading order.
 *
 * @param {{transcript?: {lines?: Array}, strokes?: Array}} doc
 * @param {Array<{lineIndex, start, end}>} refs  offsets into the line's transcriptionText row (indent included)
 * @param {{trusted: boolean, rotation?: number}} opts
 */
export function pageDateMarks(doc, refs, { trusted, rotation = 0 } = {}) {
  const lines = (doc && doc.transcript && doc.transcript.lines) || [];
  const byLine = new Map();
  if (trusted) {
    const wanted = new Set((refs || []).map((r) => lines[r.lineIndex] && lines[r.lineIndex].id).filter(Boolean));
    for (const s of (doc && doc.strokes) || []) {
      if (!s || !wanted.has(s.lineId) || s.textless) continue;
      const list = byLine.get(s.lineId);
      if (list) list.push(s);
      else byLine.set(s.lineId, [s]);
    }
  }
  const framed = new Map();
  return [...(refs || [])].sort((a, b) => a.lineIndex - b.lineIndex || a.start - b.start).map((r) => {
    const line = lines[r.lineIndex];
    const lead = 2 * ((line && line.indentLevel) || 0);
    let ink = null;
    if (line && byLine.has(line.id)) {
      if (!framed.has(line.id)) framed.set(line.id, inReadingFrame(byLine.get(line.id), rotation));
      const text = String(line.text || '').replace(/^ +/, '');
      const found = phraseStrokes(framed.get(line.id), text, r.start - lead, r.end - lead, { task: line.checked != null });
      if (found) ink = { ids: found.ids, how: found.how, shapes: found.boxes.map((b) => markShapes(b, rotation)) };
    }
    return { ...r, lineId: line ? line.id : null, ink };
  });
}

/**
 * A page's date refs from its own lines (the doc the reader holds, so the offsets fit its text
 * even before the scan record catches up), anchored on its RAW capture-date index entry, as
 * stores/date-refs.js anchors (lib/date-refs.js lineAnchors, rules 1–3).
 *
 * @param {{transcript?: {lines?: Array}}} doc
 * @param {Object|null} entry  `timelineIndex.pages["<bookKey>/<pageId>"]`
 */
export function docDateRefs(doc, entry) {
  const text = buildTranscriptionText((doc && doc.transcript && doc.transcript.lines) || []);
  return text ? pageDateRefs({ transcriptionText: text }, entry || null) : [];
}

/**
 * How a mark looks: `ahead` (today or later, accent), `back` (earlier, the muted colour), `guess`
 * (a D3 past-tense guess, `firm: false`: back's colour, dashed, "?") or `unknown` (no day
 * written known: grey, not clickable).
 */
export function markTone(m) {
  if (!m || !m.from) return 'unknown';
  if (m.firm === false) return 'guess';
  return m.dir === 'back' ? 'back' : 'ahead';
}

/**
 * A mark's hover chip: `{ day, written, where }`: "Thu Nov 5" ("Thu Nov 5 ?" for a guess, "Wk of
 * Nov 9", "Dec 2026"), "written Wed Nov 4", and "in this line" when the phrase's own ink wasn't
 * found (`how: 'line'`). An unresolved ref reads "date · day written unknown".
 */
export function markChipText(m) {
  if (!m) return { day: '', written: '', where: '' };
  const where = m.ink && m.ink.how === 'line' ? 'in this line' : '';
  if (!m.from) return { day: m.phrase || 'date', written: 'day written unknown', where };
  const day = whenLabel({ day: m.from, unit: m.unit, writtenDay: m.writtenDay }) + (m.firm === false ? ' ?' : '');
  return { day, written: m.writtenDay ? `written ${dayShort(m.writtenDay)}` : '', where };
}
