/**
 * line-days — the day each transcript line was written (v4.2.0, docs/DATE-REFS-SPEC.md 1.2).
 *
 * For the capture-date index (`_timeline.json` entries' `lineDays`): an array
 * aligned with `transcript.lines`, each element the index into the entry's
 * SORTED day keys (`Object.keys(days).sort()`) of the earliest `startTime`
 * among the strokes linked to that line (`lineId`), or null when no stroke is
 * linked to it. A date written in the line ("tomorrow") is resolved against
 * that day (lib/date-refs.js, stores/date-refs.js); the renderer uses it only
 * on a `linked` page, since an untrusted page's links are wrong.
 *
 * Read off the raw text like extractCaptureDays(): the shell (everything before
 * `"strokes"`, which the hybrid serializer writes last) is parsed for the
 * lines, then each stroke row (one per text line) is read with two small
 * regexes, so a large page's points are never parsed. A file in another layout
 * falls back to JSON.parse. Pure: `dayKeyOf` is main's dayKeyLocal, passed in
 * so the day keys can never disagree with the entry's `days`.
 *
 * Tested in src/lib/__tests__/line-days.test.js.
 */

const STROKES_MARKER = '\n  "strokes":';

/** `{ lines, strokes: [{ startTime, lineId }] }` from the raw PageDoc text; null when unreadable. */
function readLinesAndLinks(raw) {
  const idx = typeof raw === 'string' ? raw.lastIndexOf(STROKES_MARKER) : -1;
  if (idx !== -1) {
    let shell = null;
    try { shell = JSON.parse(raw.slice(0, idx).replace(/,\s*$/, '') + '\n}'); } catch { shell = null; }
    const rows = shell ? raw.slice(idx + STROKES_MARKER.length).split('\n') : [];
    // The hybrid layout has one whole stroke per text line; any other layout falls through to JSON.parse.
    const first = rows.find((r) => r.trim().startsWith('{'));
    const hybrid = !first || /^\s*\{.*\},?\s*$/.test(first);
    if (shell && hybrid) {
      const lines = (shell.transcript && Array.isArray(shell.transcript.lines)) ? shell.transcript.lines : [];
      const strokes = [];
      if (lines.length) {
        // startTime and lineId are top-level keys of each stroke row.
        for (const row of rows) {
          const id = /"lineId":\s*"((?:[^"\\]|\\.)*)"/.exec(row);
          if (!id) continue;
          const t = /"startTime":\s*(\d+)/.exec(row);
          if (!t) continue;
          let lineId;
          try { lineId = JSON.parse(`"${id[1]}"`); } catch { continue; }
          strokes.push({ startTime: Number(t[1]), lineId });
        }
      }
      return { lines, strokes };
    }
  }
  try {
    const doc = JSON.parse(raw);
    const lines = (doc && doc.transcript && Array.isArray(doc.transcript.lines)) ? doc.transcript.lines : [];
    const strokes = ((doc && doc.strokes) || [])
      .filter((s) => s && typeof s.lineId === 'string')
      .map((s) => ({ startTime: Number(s.startTime), lineId: s.lineId }));
    return { lines, strokes };
  } catch {
    return null;
  }
}

/**
 * @param {string} raw  the PageDoc file's text
 * @param {Object<string, number>} days  the entry's day histogram (extractCaptureDays)
 * @param {(ms: number) => string} dayKeyOf  main's dayKeyLocal
 * @returns {Array<number|null>|null}  null when the page has no transcript lines or can't be read
 */
function buildLineDays(raw, days, dayKeyOf) {
  const read = readLinesAndLinks(raw);
  if (!read || !read.lines.length) return null;
  const earliest = new Map();
  for (const s of read.strokes) {
    if (!Number.isFinite(s.startTime) || s.startTime <= 0) continue;
    const prev = earliest.get(s.lineId);
    if (prev === undefined || s.startTime < prev) earliest.set(s.lineId, s.startTime);
  }
  const keys = Object.keys(days || {}).sort();
  const at = new Map(keys.map((k, i) => [k, i]));
  return read.lines.map((l) => {
    const t = l && typeof l.id === 'string' ? earliest.get(l.id) : undefined;
    if (t === undefined) return null;
    const i = at.get(dayKeyOf(t));
    return i === undefined ? null : i;
  });
}

module.exports = { buildLineDays };
