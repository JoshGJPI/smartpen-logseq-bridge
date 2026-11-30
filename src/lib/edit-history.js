/**
 * edit-history — the Editor's one undo stack (v4.0.0, V4-19), pure part.
 *
 * Every canvas edit that waits for Save (delete marks, Pressure ink, Not text,
 * Set time, Volume move, point deletes / snaps) changes only in-memory state:
 * stroke objects in the `strokes` array (replaced, never mutated) and the
 * `deletedIndices` set. So an entry is a snapshot of exactly what the operation
 * changed:
 *
 *   - `strokes`: per changed stroke, the keys that differ between the object
 *     before and after, with both values (a key that is absent is recorded as
 *     absent, so `movedFrom`, `retimedFrom`, `pointsEdited` and `textlessFrom`
 *     come back exactly as they were, present or not);
 *   - `marks`: the strokes added to / removed from `deletedIndices`.
 *
 * **Strokes are found by identity, not position.** `strokes` holds positions,
 * but loading a page re-sorts the array by time and unloading removes from the
 * middle, so an entry records each stroke's key (book / page / start time) in
 * the state it expects: the "after" key for undo (a retime or volume move
 * changes it), the "before" key for redo. A stroke that is gone, or whose
 * recorded fields no longer hold what the operation left there (a save cleared
 * a marker, Transcribe linked it, a page write synced it), makes the whole entry
 * refuse rather than overwrite newer state (`resolveEntry`).
 *
 * Render caches (keys starting with `_`) are never recorded, and `_sw` / `_nb`
 * are dropped from a restored stroke so the renderer recomputes them.
 */

/** Marker for "this key was absent". */
export const ABSENT = Object.freeze({ absent: true });

export const MAX_HISTORY = 50;

const CACHE_KEYS_TO_DROP = ['_sw', '_nb'];

function isRecordedKey(k) {
  return typeof k === 'string' && !k.startsWith('_');
}

function valueOf(obj, k) {
  return obj && Object.prototype.hasOwnProperty.call(obj, k) ? obj[k] : ABSENT;
}

/** A stroke's identity on the canvas: book key / page / start time. */
export function strokeKey(s) {
  if (!s) return null;
  return `${s.pageInfo?.book}/${s.pageInfo?.page}/${s.startTime}`;
}

/**
 * The keys whose values differ (by identity, or by presence) between two stroke objects.
 * @returns {string[]}
 */
export function changedKeys(before, after) {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  const out = [];
  for (const k of keys) {
    if (!isRecordedKey(k)) continue;
    if (valueOf(before, k) !== valueOf(after, k)) out.push(k);
  }
  return out.sort();
}

/**
 * What an operation changed in the strokes array. Both arrays must be the same
 * length (the operation replaces objects, it never adds or removes strokes);
 * otherwise null: such an operation can't be undone this way.
 * @returns {Array<{keyBefore:string, keyAfter:string, before:Object, after:Object}>|null}
 */
export function diffStrokes(beforeArr, afterArr) {
  if (!Array.isArray(beforeArr) || !Array.isArray(afterArr)) return null;
  if (beforeArr.length !== afterArr.length) return null;
  const out = [];
  for (let i = 0; i < afterArr.length; i++) {
    const b = beforeArr[i];
    const a = afterArr[i];
    if (b === a) continue;
    const keys = changedKeys(b, a);
    if (keys.length === 0) continue;
    const before = {};
    const after = {};
    for (const k of keys) {
      before[k] = valueOf(b, k);
      after[k] = valueOf(a, k);
    }
    out.push({ keyBefore: strokeKey(b), keyAfter: strokeKey(a), before, after });
  }
  return out;
}

/** Strokes (by key) added to and removed from the deletion marks. */
export function diffMarks(beforeSet, afterSet, strokesBefore = [], strokesAfter = []) {
  const b = beforeSet || new Set();
  const a = afterSet || new Set();
  const added = [...a].filter((i) => !b.has(i)).map((i) => strokeKey(strokesAfter[i])).filter(Boolean);
  const removed = [...b].filter((i) => !a.has(i)).map((i) => strokeKey(strokesBefore[i])).filter(Boolean);
  return { added, removed };
}

/**
 * An undo entry, or null when the operation changed nothing (or can't be undone).
 * @param {{ label: string, kind?: string, strokesBefore: Array, strokesAfter: Array,
 *           marksBefore?: Set<number>, marksAfter?: Set<number> }} op
 */
export function makeEntry({ label, kind = 'edit', strokesBefore, strokesAfter, marksBefore, marksAfter }) {
  const strokes = diffStrokes(strokesBefore, strokesAfter);
  if (strokes === null) return null;
  const marks = diffMarks(marksBefore, marksAfter, strokesBefore, strokesAfter);
  if (strokes.length === 0 && marks.added.length === 0 && marks.removed.length === 0) return null;
  return { label: String(label || 'edit'), kind, strokes, marks };
}

function indexByKey(strokesArr) {
  const map = new Map();
  strokesArr.forEach((s, i) => {
    const k = strokeKey(s);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(i);
  });
  return map;
}

function holds(stroke, values) {
  return Object.keys(values).every((k) => valueOf(stroke, k) === values[k]);
}

/**
 * Where each of the entry's strokes is now, for applying it in `direction`, or
 * null when any is gone or no longer holds what the entry expects.
 * @param {'undo'|'redo'} direction
 * @returns {{ changes: number[], marks: number[] }|null}  positions, in entry order
 */
export function resolveEntry(entry, strokesArr, direction = 'undo') {
  if (!entry || !Array.isArray(strokesArr)) return null;
  const expect = direction === 'undo' ? 'after' : 'before';
  const keyOf = (c) => (direction === 'undo' ? c.keyAfter : c.keyBefore);
  const byKey = indexByKey(strokesArr);
  const used = new Set();
  const changes = [];
  for (const c of entry.strokes) {
    const at = (byKey.get(keyOf(c)) || []).find((i) => !used.has(i) && holds(strokesArr[i], c[expect]));
    if (at === undefined) return null;
    used.add(at);
    changes.push(at);
  }
  const markKeys = direction === 'undo'
    ? [...entry.marks.added, ...entry.marks.removed]
    : [...entry.marks.removed, ...entry.marks.added];
  const marks = [];
  for (const k of markKeys) {
    const list = byKey.get(k);
    if (!list || list.length === 0) return null;
    marks.push(list[0]);
  }
  return { changes, marks };
}

/** Does the entry apply to the current strokes in this direction? */
export function entryApplies(entry, strokesArr, direction = 'undo') {
  return resolveEntry(entry, strokesArr, direction) !== null;
}

function restoreStroke(stroke, values) {
  const next = { ...stroke };
  for (const [k, v] of Object.entries(values)) {
    if (v === ABSENT) delete next[k];
    else next[k] = v;
  }
  for (const k of CACHE_KEYS_TO_DROP) delete next[k];
  return next;
}

/**
 * Apply an entry. Returns the new strokes array and marks set (both fresh), or
 * null when it doesn't apply (see resolveEntry).
 * @param {'undo'|'redo'} direction
 * @returns {{ strokes: Array, marks: Set<number> }|null}
 */
export function applyEntry(entry, strokesArr, marksSet, direction = 'undo') {
  const where = resolveEntry(entry, strokesArr, direction);
  if (!where) return null;
  const target = direction === 'undo' ? 'before' : 'after';
  const strokes = strokesArr.slice();
  entry.strokes.forEach((c, n) => {
    const i = where.changes[n];
    strokes[i] = restoreStroke(strokes[i], c[target]);
  });
  const marks = new Set(marksSet || []);
  // Undo takes the added marks off and puts the removed ones back; redo the reverse.
  const first = direction === 'undo' ? entry.marks.added.length : entry.marks.removed.length;
  where.marks.forEach((i, n) => {
    if (n < first) marks.delete(i);
    else marks.add(i);
  });
  return { strokes, marks };
}

/** An empty history. */
export function emptyHistory() {
  return { undo: [], redo: [] };
}

/** Push a new entry: it goes on top of undo, redo is cleared, the oldest drop past `max`. */
export function pushEntry(history, entry, max = MAX_HISTORY) {
  if (!entry) return history;
  const undo = [...(history?.undo || []), entry];
  while (undo.length > max) undo.shift();
  return { undo, redo: [] };
}

/**
 * "Undo set time for 40 strokes": an entry's label is the phrase that follows
 * the verb ("set time for 40 strokes", "Pressure ink on 3 strokes").
 */
export function undoButtonLabel(entry, verb = 'Undo') {
  return entry ? `${verb} ${entry.label}` : verb;
}
