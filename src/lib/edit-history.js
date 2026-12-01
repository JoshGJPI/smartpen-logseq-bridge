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
 *
 * Two optional parts (the items deferred past Wave 3):
 *   - `pasted`: the Editor's copies (Duplicate) added to / removed from the
 *     separate pastedStrokes list, as the objects themselves. Undo takes the
 *     added ones out (found by key: moving a copy replaces its object) and puts
 *     removed ones back; a copy that is gone (Save copies as page took it)
 *     refuses the entry.
 *   - `selection`: the stroke selection before and after, by key, for edits
 *     that are only a selection change (Decorative) or move it on purpose
 *     (Duplicate selects the copies). Restored as far as the strokes are still
 *     there: a selection is never data, so it never refuses an entry.
 * An entry with neither stroke changes nor marks changes nothing a canvas save
 * writes (`savesNothing`), so undoing it never marks the canvas unsaved.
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

/** Copies (pastedStrokes objects) added to and removed from the list, by identity. */
export function diffPasted(beforeArr, afterArr) {
  const b = new Set(beforeArr || []);
  const a = new Set(afterArr || []);
  return {
    added: (afterArr || []).filter((s) => !b.has(s)),
    removed: (beforeArr || []).filter((s) => !a.has(s))
  };
}

function selectionKeys(indices, strokesArr) {
  return [...(indices || [])].sort((x, y) => x - y).map((i) => strokeKey(strokesArr?.[i])).filter(Boolean);
}

function sameList(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/**
 * An undo entry, or null when the operation changed nothing (or can't be undone).
 * @param {{ label: string, kind?: string, strokesBefore: Array, strokesAfter: Array,
 *           marksBefore?: Set<number>, marksAfter?: Set<number>,
 *           pastedBefore?: Array, pastedAfter?: Array,
 *           selectionBefore?: Set<number>, selectionAfter?: Set<number> }} op
 *   The selection is recorded only when both selection sets are passed.
 */
export function makeEntry({
  label, kind = 'edit', strokesBefore, strokesAfter, marksBefore, marksAfter,
  pastedBefore, pastedAfter, selectionBefore, selectionAfter
}) {
  const strokes = diffStrokes(strokesBefore, strokesAfter);
  if (strokes === null) return null;
  const marks = diffMarks(marksBefore, marksAfter, strokesBefore, strokesAfter);
  const pasted = diffPasted(pastedBefore, pastedAfter);
  let selection = null;
  if (selectionBefore && selectionAfter) {
    const before = selectionKeys(selectionBefore, strokesBefore);
    const after = selectionKeys(selectionAfter, strokesAfter);
    if (!sameList(before, after)) selection = { before, after };
  }
  if (strokes.length === 0 && marks.added.length === 0 && marks.removed.length === 0 &&
      pasted.added.length === 0 && pasted.removed.length === 0 && !selection) return null;
  const entry = { label: String(label || 'edit'), kind, strokes, marks };
  if (pasted.added.length || pasted.removed.length) entry.pasted = pasted;
  if (selection) entry.selection = selection;
  return entry;
}

/** True when the entry changes nothing a canvas save writes (only copies and / or the selection). */
export function savesNothing(entry) {
  return !!entry && entry.strokes.length === 0 && entry.marks.added.length === 0 && entry.marks.removed.length === 0;
}

/**
 * The pages (`savePageKey` form, "book-page") whose strokes an entry changes or marks. A volume move
 * names both its source and its target page.
 * @returns {Set<string>}
 */
export function entryPages(entry) {
  const out = new Set();
  const add = (k) => {
    if (typeof k !== 'string') return;
    const parts = k.split('/');
    if (parts.length >= 3) out.add(`${parts[0]}-${parts[1]}`);
  };
  for (const c of entry?.strokes || []) { add(c.keyBefore); add(c.keyAfter); }
  for (const k of entry?.marks?.added || []) add(k);
  for (const k of entry?.marks?.removed || []) add(k);
  return out;
}

/**
 * After a save: drop every entry (undo and redo) that touches a page the save wrote. The save spent
 * those pages' in-memory markers (retimedFrom, movedFrom, pointsEdited, textlessFrom), so undoing
 * such an entry would leave the canvas disagreeing with the disk. Entries on pages left unsaved
 * (unticked, or their write failed) stay, and so do copies and selection entries (a canvas save
 * writes neither). Entries above a dropped one are safe to keep: each is checked against the
 * strokes it expects before it applies (resolveEntry).
 * @param {{undo: Array, redo: Array}} history
 * @param {Set<string>} savedKeys  `savePageKey` keys ("book-page") of the pages written
 */
export function dropEntriesForPages(history, savedKeys) {
  const keep = (e) => {
    for (const p of entryPages(e)) if (savedKeys?.has(p)) return false;
    return true;
  };
  return { undo: (history?.undo || []).filter(keep), redo: (history?.redo || []).filter(keep) };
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
 * @param {Set<number>|null} [marksSet]  the deletion marks now: a mark the entry takes off must be on that
 *   copy of the stroke, one it puts back must be off (v4.0.0 review fix: it used to take the first copy
 *   by key without looking, so an undo could unmark a different stroke with the same key)
 * @returns {{ changes: number[], marks: number[] }|null}  positions, in entry order
 */
export function resolveEntry(entry, strokesArr, direction = 'undo', marksSet = null) {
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
  // First the marks this direction takes off (they must be marked now), then those it puts back
  // (they must be unmarked now). Without a marks set only the key is checked.
  const takeOff = direction === 'undo' ? entry.marks.added : entry.marks.removed;
  const putBack = direction === 'undo' ? entry.marks.removed : entry.marks.added;
  const marks = [];
  const usedMarks = new Set();
  const pick = (k, wantMarked) => {
    const list = byKey.get(k) || [];
    return list.find((i) => !usedMarks.has(i) && (!marksSet || marksSet.has(i) === wantMarked));
  };
  for (const k of takeOff) {
    const i = pick(k, true);
    if (i === undefined) return null;
    usedMarks.add(i);
    marks.push(i);
  }
  for (const k of putBack) {
    const i = pick(k, false);
    if (i === undefined) return null;
    usedMarks.add(i);
    marks.push(i);
  }
  return { changes, marks };
}

/** Does the entry apply to the current strokes in this direction? */
export function entryApplies(entry, strokesArr, direction = 'undo', marksSet = null) {
  return resolveEntry(entry, strokesArr, direction, marksSet) !== null;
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
export function applyEntry(entry, strokesArr, marksSet, direction = 'undo', pastedArr = []) {
  const where = resolveEntry(entry, strokesArr, direction, marksSet || new Set());
  if (!where) return null;
  const pasted = applyPasted(entry, pastedArr, direction);
  if (!pasted) return null;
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
  const out = { strokes, marks, pasted: pasted.list, pastedBack: pasted.back };
  if (entry.selection) {
    out.selection = selectionFromKeys(direction === 'undo' ? entry.selection.before : entry.selection.after, strokes);
  }
  return out;
}

/**
 * The copies list after applying an entry's `pasted` part, or null when a copy it takes out is gone
 * or one it puts back is already there. `back` = the positions of the copies put back (to select them).
 * @returns {{ list: Array, back: number[] }|null}
 */
export function applyPasted(entry, pastedArr = [], direction = 'undo') {
  const list = Array.isArray(pastedArr) ? pastedArr : [];
  if (!entry?.pasted) return { list, back: [] };
  const takeOut = direction === 'undo' ? entry.pasted.added : entry.pasted.removed;
  const putBack = direction === 'undo' ? entry.pasted.removed : entry.pasted.added;
  const out = list.slice();
  for (const c of takeOut) {
    const k = strokeKey(c);
    const at = out.findIndex((s) => strokeKey(s) === k);
    if (at < 0) return null;
    out.splice(at, 1);
  }
  const back = [];
  for (const c of putBack) {
    const k = strokeKey(c);
    if (out.some((s) => strokeKey(s) === k)) return null;
    back.push(out.length);
    out.push(c);
  }
  return { list: out, back };
}

/** Positions of the strokes named by key (each key once, first unused copy); missing keys are skipped. */
export function selectionFromKeys(keys, strokesArr) {
  const byKey = indexByKey(strokesArr || []);
  const used = new Set();
  const out = new Set();
  for (const k of keys || []) {
    const i = (byKey.get(k) || []).find((j) => !used.has(j));
    if (i === undefined) continue;
    used.add(i);
    out.add(i);
  }
  return out;
}

/**
 * Where the undo stack stands, counting only entries a save writes (copies and selection entries
 * don't change what is unsaved): `{ top, depth }`, the topmost such entry (null for none) and how
 * many there are.
 */
export function cleanPointOf(history) {
  const saved = (history?.undo || []).filter((e) => !savesNothing(e));
  return { top: saved[saved.length - 1] || null, depth: saved.length };
}

/**
 * Whether undo / redo has brought the canvas back to the state last saved, so the amber dot may go.
 * `clean` is `cleanPointOf()` as it was when the unsaved flag was last cleared. The store sets it to
 * null whenever anything else marks the canvas unsaved, a save runs, or the stack drops entries
 * (stores/edit-history.js), so a match means only stack steps happened since and they cancel out.
 * `pendingWork`: unsaved work outside the stack (a page transcription or a re-transcribe reset not
 * saved yet); while there is any the answer is always false.
 */
export function atCleanPoint(history, clean, pendingWork = false) {
  // Review fix: a pending MyScript run or Re-transcribe reset is unsaved work the stack doesn't track.
  if (!clean || pendingWork) return false;
  const now = cleanPointOf(history);
  return now.depth === clean.depth && now.top === clean.top;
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
