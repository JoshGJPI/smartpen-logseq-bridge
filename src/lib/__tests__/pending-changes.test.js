import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';
import { computePendingChangesMap, noteOnDiskStrokeIds, onDiskStrokeIds } from '$stores/pending-changes.js';

/**
 * computePendingChangesMap is the pure core of the dirty-state diff. It used to
 * read whole stroke arrays off the savedPages records; now it diffs canvas
 * strokes against a small on-disk stroke-state index. These tests pin that an
 * active canvas stroke counts as an "addition" only when it isn't already on
 * disk, and as a "modification" when it is on disk but its sketch flag has since
 * been toggled — the behaviour that drives the "Save Changes" label, the canvas
 * page-label asterisks and the save dialog's per-page diff.
 */

function stroke(book, page, startTime, extra = {}) {
  return { pageInfo: { book, page }, startTime, dotArray: [], ...extra };
}
const idOf = (startTime) => `s${startTime}`;

// Per-page on-disk state. Each stroke entry is either a bare id (stored with the
// sketch flag off and an unknown point count) or an [id, { sketch, points }] pair.
const onDisk = (entries) => new Map(entries.map(([pageKey, strokeEntries]) => [
  pageKey,
  new Map(strokeEntries.map(e => (
    Array.isArray(e)
      ? [e[0], { sketch: !!e[1].sketch, points: e[1].points }]
      : [e, { sketch: false }]
  )))
]));

/** Canvas stroke with a given number of points, for the geometry diff. */
const strokeWithPoints = (book, page, startTime, pointCount, extra = {}) => ({
  pageInfo: { book, page },
  startTime,
  dotArray: Array.from({ length: pointCount }, (_, i) => ({ x: i, y: i, f: 300 })),
  ...extra
});

describe('computePendingChangesMap', () => {
  it('says which flag a modification changed, without a second bucket (v4.0.0)', () => {
    const disk = new Map([['B3/P1', new Map([
      ['s1', { sketch: false, textless: false }], ['s2', { sketch: false, textless: false }]
    ])]]);
    const out = computePendingChangesMap([
      stroke(3, 1, 1, { sketch: true, textless: true }),
      stroke(3, 1, 2, { textless: true })
    ], new Set(), disk, new Set()).get('B3/P1');
    expect(out.modifications).toEqual([0, 1]);
    expect(out.pressure).toEqual([0]);
    expect(out.notText).toEqual([0, 1]);
    expect(out.additions).toEqual([]);
  });

  it('returns an empty map when there are no canvas strokes', () => {
    const m = computePendingChangesMap([], new Set(), new Map(), new Set());
    expect(m.size).toBe(0);
  });

  it('treats every active stroke as an addition when the page is unknown on disk', () => {
    const strokes = [stroke(1, 5, 1000), stroke(1, 5, 2000)];
    const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());
    expect(m.get('B1/P5').additions).toEqual([0, 1]);
    expect(m.get('B1/P5').modifications).toEqual([]);
    expect(m.get('B1/P5').deletions).toEqual([]);
  });

  it('reports no changes when every active stroke already exists on disk', () => {
    const strokes = [stroke(1, 5, 1000), stroke(1, 5, 2000)];
    const ids = onDisk([['B1/P5', [idOf(1000), idOf(2000)]]]);
    const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
    // No additions and no deletions → the page isn't in the changes map at all.
    expect(m.has('B1/P5')).toBe(false);
  });

  it('flags only the strokes that are not yet on disk as additions', () => {
    const strokes = [stroke(1, 5, 1000), stroke(1, 5, 2000), stroke(1, 5, 3000)];
    const ids = onDisk([['B1/P5', [idOf(1000)]]]); // only the first is saved
    const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
    expect(m.get('B1/P5').additions).toEqual([1, 2]);
  });

  it('records deletions and excludes deleted strokes from additions', () => {
    const strokes = [stroke(1, 5, 1000), stroke(1, 5, 2000)];
    const ids = onDisk([['B1/P5', [idOf(1000), idOf(2000)]]]);
    const deleted = new Set([0]); // delete the first (on-disk) stroke
    const m = computePendingChangesMap(strokes, deleted, ids, new Set());
    expect(m.get('B1/P5').deletions).toEqual([0]);
    expect(m.get('B1/P5').additions).toEqual([]); // stroke 1 is on disk → not an addition
    expect(m.get('B1/P5').modifications).toEqual([]);
  });

  it('separates pages and reflects isSaved from savedPages', () => {
    const strokes = [stroke(1, 5, 1000), stroke(2, 9, 4000)];
    const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set(['B1/P5']));
    expect(m.get('B1/P5').isSaved).toBe(true);
    expect(m.get('B2/P9').isSaved).toBe(false);
  });

  it('skips strokes without page info', () => {
    const strokes = [{ startTime: 1000, dotArray: [] }, stroke(1, 5, 2000)];
    const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());
    expect([...m.keys()]).toEqual(['B1/P5']);
    expect(m.get('B1/P5').additions).toEqual([1]); // index 1 is the only valid stroke
  });

  describe('sketch-flag modifications', () => {
    it('reports a stroke flagged as a sketch after it was saved unflagged', () => {
      const strokes = [stroke(1, 5, 1000, { sketch: true })];
      const ids = onDisk([['B1/P5', [idOf(1000)]]]); // stored with sketch off
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.get('B1/P5').modifications).toEqual([0]);
      expect(m.get('B1/P5').additions).toEqual([]);
      expect(m.get('B1/P5').deletions).toEqual([]);
    });

    it('reports a stroke unflagged after it was saved as a sketch', () => {
      const strokes = [stroke(1, 5, 1000, { sketch: false })];
      const ids = onDisk([['B1/P5', [[idOf(1000), { sketch: true }]]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.get('B1/P5').modifications).toEqual([0]);
      expect(m.get('B1/P5').additions).toEqual([]);
    });

    it('treats an absent flag and a false flag as the same state', () => {
      // `sketch` is omitted rather than written false, on disk and on the canvas.
      const strokes = [stroke(1, 5, 1000), stroke(1, 5, 2000, { sketch: false })];
      const ids = onDisk([['B1/P5', [idOf(1000), idOf(2000)]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.has('B1/P5')).toBe(false); // no change at all
    });

    it('reports no change when the flag matches what is on disk', () => {
      const strokes = [stroke(1, 5, 1000, { sketch: true })];
      const ids = onDisk([['B1/P5', [[idOf(1000), { sketch: true }]]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.has('B1/P5')).toBe(false);
    });

    it('counts a new flagged stroke once, as an addition only', () => {
      // Saving it writes the stroke and its flag together — counting it as both
      // an addition and a modification would double-report the same work.
      const strokes = [stroke(1, 5, 3000, { sketch: true })];
      const ids = onDisk([['B1/P5', [idOf(1000)]]]); // 3000 is not on disk
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.get('B1/P5').additions).toEqual([0]);
      expect(m.get('B1/P5').modifications).toEqual([]);
    });

    it('reports no modifications when the page is unknown on disk', () => {
      // Nothing to differ from — every stroke is simply an addition.
      const strokes = [stroke(1, 5, 1000, { sketch: true })];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());
      expect(m.get('B1/P5').additions).toEqual([0]);
      expect(m.get('B1/P5').modifications).toEqual([]);
    });

    it('ignores a flag change on a stroke marked for deletion', () => {
      const strokes = [stroke(1, 5, 1000, { sketch: true })];
      const ids = onDisk([['B1/P5', [idOf(1000)]]]);
      const m = computePendingChangesMap(strokes, new Set([0]), ids, new Set());
      expect(m.get('B1/P5').deletions).toEqual([0]);
      expect(m.get('B1/P5').modifications).toEqual([]);
    });

    it('classifies additions and modifications side by side on one page', () => {
      const strokes = [
        stroke(1, 5, 1000, { sketch: true }), // on disk unflagged → modification
        stroke(1, 5, 2000),                   // on disk, unchanged → neither
        stroke(1, 5, 3000)                    // not on disk → addition
      ];
      const ids = onDisk([['B1/P5', [idOf(1000), idOf(2000)]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.get('B1/P5').modifications).toEqual([0]);
      expect(m.get('B1/P5').additions).toEqual([2]);
    });

    it('puts a page whose only change is a flag toggle into the changes map', () => {
      // The reporting gap this concept closes: without `modifications` the page
      // was absent here, so it got no asterisk and no save-dialog row.
      const strokes = [stroke(7, 12, 1000, { sketch: true })];
      const ids = onDisk([['B7/P12', [idOf(1000)]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set(['B7/P12']));
      expect(m.has('B7/P12')).toBe(true);
      expect(m.get('B7/P12').isSaved).toBe(true);
    });
  });

  describe('point edits (geometry)', () => {
    it('reports a stroke with fewer points than the stored copy as an edit', () => {
      // The point editor deleted a stray dot: same id, same flag, shorter series.
      const strokes = [strokeWithPoints(1, 5, 1000, 56)];
      const ids = onDisk([['B1/P5', [[idOf(1000), { points: 57 }]]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());

      expect(m.get('B1/P5').edits).toEqual([0]);
      expect(m.get('B1/P5').additions).toEqual([]);
      expect(m.get('B1/P5').modifications).toEqual([]);
      expect(m.get('B1/P5').deletions).toEqual([]);
    });

    it('reports nothing once the counts agree again (the post-save state)', () => {
      // Self-clearing: the save refreshes the on-disk index with the new count.
      const strokes = [strokeWithPoints(1, 5, 1000, 56)];
      const ids = onDisk([['B1/P5', [[idOf(1000), { points: 56 }]]]]);
      expect(computePendingChangesMap(strokes, new Set(), ids, new Set()).has('B1/P5')).toBe(false);
    });

    it('reports a snapped stroke (same count, pointsEdited marker) as an edit', () => {
      // A snap moves points without changing the count; the marker is the signal.
      const strokes = [strokeWithPoints(1, 5, 1000, 2, { pointsEdited: true })];
      const ids = onDisk([['B1/P5', [[idOf(1000), { points: 2 }]]]]);
      expect(computePendingChangesMap(strokes, new Set(), ids, new Set()).get('B1/P5').edits).toEqual([0]);
    });

    it('stays silent when the stored point count is unknown', () => {
      // Never guess: a state entry built from a shape without points must not
      // make every stroke on the page look edited.
      const strokes = [strokeWithPoints(1, 5, 1000, 56)];
      const ids = onDisk([['B1/P5', [idOf(1000)]]]); // no points recorded
      expect(computePendingChangesMap(strokes, new Set(), ids, new Set()).has('B1/P5')).toBe(false);
    });

    it('counts a stroke that is both edited and re-flagged once, as an edit', () => {
      const strokes = [strokeWithPoints(1, 5, 1000, 56, { sketch: true })];
      const ids = onDisk([['B1/P5', [[idOf(1000), { sketch: false, points: 57 }]]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());

      expect(m.get('B1/P5').edits).toEqual([0]);
      expect(m.get('B1/P5').modifications).toEqual([]);
    });

    it('counts a brand-new stroke as an addition even if its points were edited', () => {
      // Saving writes the whole stroke, points included — one change, not two.
      const strokes = [strokeWithPoints(1, 5, 3000, 56, { pointsEdited: true })];
      const ids = onDisk([['B1/P5', [[idOf(1000), { points: 57 }]]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());

      expect(m.get('B1/P5').additions).toEqual([0]);
      expect(m.get('B1/P5').edits).toEqual([]);
    });

    it('reports no edits for a page with nothing on disk', () => {
      const strokes = [strokeWithPoints(1, 5, 1000, 56)];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());
      expect(m.get('B1/P5').edits).toEqual([]);
      expect(m.get('B1/P5').additions).toEqual([0]);
    });

    it('excludes a stroke marked for deletion from the geometry diff', () => {
      const strokes = [strokeWithPoints(1, 5, 1000, 56)];
      const ids = onDisk([['B1/P5', [[idOf(1000), { points: 57 }]]]]);
      const m = computePendingChangesMap(strokes, new Set([0]), ids, new Set());

      expect(m.get('B1/P5').deletions).toEqual([0]);
      expect(m.get('B1/P5').edits).toEqual([]);
    });

    it('puts a page whose only change is a point edit into the changes map', () => {
      const strokes = [strokeWithPoints(7, 12, 1000, 20)];
      const ids = onDisk([['B7/P12', [[idOf(1000), { points: 21 }]]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set(['B7/P12']));

      expect(m.has('B7/P12')).toBe(true);
      expect(m.get('B7/P12').edits).toEqual([0]);
    });

    it('classifies additions, edits and modifications side by side on one page', () => {
      const strokes = [
        strokeWithPoints(1, 5, 1000, 19),                   // 20 on disk → edit
        strokeWithPoints(1, 5, 2000, 20, { sketch: true }), // same count, flagged → modification
        strokeWithPoints(1, 5, 3000, 20),                   // not on disk → addition
        strokeWithPoints(1, 5, 4000, 20)                    // unchanged → neither
      ];
      const ids = onDisk([['B1/P5', [
        [idOf(1000), { points: 20 }],
        [idOf(2000), { points: 20 }],
        [idOf(4000), { points: 20 }]
      ]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());

      expect(m.get('B1/P5').edits).toEqual([0]);
      expect(m.get('B1/P5').modifications).toEqual([1]);
      expect(m.get('B1/P5').additions).toEqual([2]);
    });
  });

  /* ================================================================
   *  Volumes
   * ================================================================ */

  describe('volume book keys', () => {
    // The failure this guards: with a `\d+` book anywhere in the key path, a
    // volume page's on-disk state never loads and every one of its strokes
    // reports as a new addition on every save — silently, forever.
    it('matches a volume page against its own on-disk state', () => {
      const strokes = [stroke('388v2', 12, 1000), stroke('388v2', 12, 2000)];
      const ids = onDisk([['B388v2/P12', [idOf(1000), idOf(2000)]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.has('B388v2/P12')).toBe(false);   // nothing pending
    });

    it('keeps volumes of one book on separate pages despite the same page number', () => {
      const strokes = [stroke('388', 12, 1000), stroke('388v2', 12, 2000)];
      const ids = onDisk([['B388/P12', [idOf(1000)]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());

      // Volume 1's stroke is on disk; volume 2's is not — and volume 2 must NOT
      // inherit volume 1's state just because the page numbers match.
      expect(m.has('B388/P12')).toBe(false);
      expect(m.get('B388v2/P12').additions).toEqual([1]);
    });

    it('does not confuse book 388 volume 2 with book 3880', () => {
      const strokes = [stroke('388v2', 1, 1000)];
      const ids = onDisk([['B3880/P1', [idOf(1000)]]]);
      const m = computePendingChangesMap(strokes, new Set(), ids, new Set());
      expect(m.get('B388v2/P1').additions).toEqual([0]);
    });
  });

  describe('moves (volume reassignment)', () => {
    const moved = (fromBook, fromPage, toBook, startTime) => ({
      pageInfo: { book: toBook, page: fromPage },
      movedFrom: { book: fromBook, page: fromPage },
      startTime,
      dotArray: []
    });

    // The core hazard: under append-only, missing-from-canvas never means
    // deleted-on-disk, so the page a stroke LEFT has to be told explicitly or it
    // keeps its copy and the stroke lives in two volumes at once.
    it('attributes a moved stroke back to the page it left', () => {
      const strokes = [moved('388', 12, '388v2', 1000)];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());

      expect(m.get('B388/P12').moves).toEqual([0]);
      expect(m.get('B388/P12').book).toBe('388');
      expect(m.get('B388/P12').page).toBe(12);
    });

    it('also reports the stroke as an addition on its new page', () => {
      const strokes = [moved('388', 12, '388v2', 1000)];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());
      expect(m.get('B388v2/P12').additions).toEqual([0]);
    });

    // A whole-page move leaves the source with no canvas strokes at all, so the
    // grouping pass produces no entry for it — the moves pass has to create one.
    it('creates an entry for a source page that has no canvas strokes left', () => {
      const strokes = [
        moved('388', 12, '388v2', 1000),
        moved('388', 12, '388v2', 2000)
      ];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());

      expect(m.has('B388/P12')).toBe(true);
      expect(m.get('B388/P12').moves).toEqual([0, 1]);
      expect(m.get('B388/P12').additions).toEqual([]);
    });

    it('merges moves into an existing entry when some strokes stayed behind', () => {
      const strokes = [
        stroke('388', 12, 1000),                  // stayed, not on disk → addition
        moved('388', 12, '388v2', 2000)           // left
      ];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());

      expect(m.get('B388/P12').additions).toEqual([0]);
      expect(m.get('B388/P12').moves).toEqual([1]);
    });

    it('excludes a stroke already marked for deletion', () => {
      const strokes = [moved('388', 12, '388v2', 1000)];
      const m = computePendingChangesMap(strokes, new Set([0]), new Map(), new Set());
      expect(m.has('B388/P12')).toBe(false);
    });

    it('leaves moves empty for pages nobody moved anything from', () => {
      const strokes = [stroke(1, 5, 1000)];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());
      expect(m.get('B1/P5').moves).toEqual([]);
    });

    it('handles a move back to volume 1', () => {
      const strokes = [moved('388v2', 12, '388', 1000)];
      const m = computePendingChangesMap(strokes, new Set(), new Map(), new Set());
      expect(m.get('B388v2/P12').moves).toEqual([0]);
      expect(m.get('B388/P12').additions).toEqual([0]);
    });
  });
});

/**
 * `deletedIndices` holds positions in the strokes array. Unloading a page
 * removes strokes from the middle of that array, so every mark after the hole
 * shifts down. Left unadjusted a mark silently comes to refer to a *different*
 * stroke, and the next save deletes the wrong one from disk — the single worst
 * failure this store can produce, and invisible until the data is gone.
 */
describe('adjustDeletionsAfterRemoval', () => {
  let deletedIndices;
  let adjustDeletionsAfterRemoval;
  let markStrokesDeleted;
  let canUndo;
  let get;

  beforeEach(async () => {
    vi.resetModules();
    const store = await import('$stores/pending-changes.js');
    ({ deletedIndices, adjustDeletionsAfterRemoval, markStrokesDeleted, canUndo } = store);
    ({ get } = await import('svelte/store'));
    deletedIndices.set(new Set());
  });

  const marksAfter = (marks, removed) => {
    deletedIndices.set(new Set(marks));
    adjustDeletionsAfterRemoval(removed);
    return [...get(deletedIndices)].sort((a, b) => a - b);
  };

  it('shifts a mark down by the number of removed strokes before it', () => {
    // Remove 0 and 1; the stroke that was at 5 is now at 3.
    expect(marksAfter([5], [0, 1])).toEqual([3]);
  });

  it('leaves marks before the removal alone', () => {
    expect(marksAfter([1], [4, 5])).toEqual([1]);
  });

  it('drops marks on the removed strokes themselves', () => {
    // Off the canvas is not deleted-on-disk: unloading a page must never leave
    // a deletion queued for it.
    expect(marksAfter([2, 3], [2, 3])).toEqual([]);
  });

  it('handles marks interleaved with removals', () => {
    // Removing 1 and 4 from [0..6]: 0→0, 2→1, 3→2, 5→3, 6→4.
    expect(marksAfter([0, 2, 3, 5, 6], [1, 4])).toEqual([0, 1, 2, 3, 4]);
  });

  it('accepts a Set as well as an array', () => {
    expect(marksAfter([7], new Set([0, 1, 2]))).toEqual([4]);
  });

  it('is a no-op when nothing was removed', () => {
    expect(marksAfter([3, 9], [])).toEqual([3, 9]);
    expect(marksAfter([3, 9], null)).toEqual([3, 9]);
  });

  it('does not renumber into a collision', () => {
    // Every surviving mark must stay distinct — a collision would silently
    // reduce how many strokes get deleted.
    const marks = [2, 3, 4, 5];
    const out = marksAfter(marks, [0]);
    expect(out).toEqual([1, 2, 3, 4]);
    expect(new Set(out).size).toBe(out.length);
  });

  it('clears the undo history, which holds pre-removal indices', () => {
    markStrokesDeleted([0, 1]);
    expect(get(canUndo)).toBe(true);
    adjustDeletionsAfterRemoval([5]);
    expect(get(canUndo)).toBe(false);
  });
});

describe('deleteSelectedStrokes (Delete button and Delete key)', () => {
  it('marks the selection for deletion, clears it, and is undoable', async () => {
    const { get } = await import('svelte/store');
    const { selectedIndices } = await import('$stores/selection.js');
    const { deleteSelectedStrokes, deletedIndices, undoLastDeletion, clearDeletedIndices } = await import('$stores/pending-changes.js');
    clearDeletedIndices();
    selectedIndices.set(new Set([2, 5]));
    expect(deleteSelectedStrokes()).toBe(2);
    expect([...get(deletedIndices)].sort()).toEqual([2, 5]);
    expect(get(selectedIndices).size).toBe(0);
    expect(undoLastDeletion()).toBe(true);
    expect(get(deletedIndices).size).toBe(0);
  });

  it('does nothing with no selection', async () => {
    const { get } = await import('svelte/store');
    const { selectedIndices } = await import('$stores/selection.js');
    const { deleteSelectedStrokes, deletedIndices, clearDeletedIndices } = await import('$stores/pending-changes.js');
    clearDeletedIndices();
    selectedIndices.set(new Set());
    expect(deleteSelectedStrokes()).toBe(0);
    expect(get(deletedIndices).size).toBe(0);
  });
});

describe('computePendingChangesMap — textless modifications (v3.20.0)', () => {
  // Same cases as page-changes.test.js "textless": the two must agree.
  const disk = (entries) => new Map([['B1/P5', new Map(entries.map(([id, textless]) => [id, { sketch: false, textless, points: null }]))]]);

  it('reports Leave out of transcripts on a stored stroke as a modification', () => {
    const m = computePendingChangesMap([stroke(1, 5, 1000, { textless: true })], new Set(), disk([[idOf(1000), false]]), new Set());
    expect(m.get('B1/P5').modifications).toEqual([0]);
    expect(m.get('B1/P5').additions).toEqual([]);
    expect(m.get('B1/P5').deletions).toEqual([]);
  });

  it('reports Include in transcripts on a stored textless stroke as a modification', () => {
    const m = computePendingChangesMap([stroke(1, 5, 1000, { textless: false })], new Set(), disk([[idOf(1000), true]]), new Set());
    expect(m.get('B1/P5').modifications).toEqual([0]);
  });

  it('a canvas copy without the key has no say: no change either way', () => {
    const m = computePendingChangesMap([stroke(1, 5, 1000), stroke(1, 5, 2000)], new Set(),
      disk([[idOf(1000), true], [idOf(2000), false]]), new Set());
    expect(m.has('B1/P5')).toBe(false);
  });

  it('no change when the flag matches; a new textless stroke is an addition only', () => {
    const m = computePendingChangesMap([stroke(1, 5, 1000, { textless: true }), stroke(1, 5, 3000, { textless: true })],
      new Set(), disk([[idOf(1000), true]]), new Set());
    expect(m.get('B1/P5').modifications).toEqual([]);
    expect(m.get('B1/P5').additions).toEqual([1]);
  });

  it('the on-disk state records the flag (noteOnDiskStrokeIds after a save)', () => {
    noteOnDiskStrokeIds(1, 5, [{ id: 's1000', textless: true, points: [] }, { id: 's2000', points: [] }]);
    const states = get(onDiskStrokeIds).get('B1/P5');
    expect(states.get('s1000').textless).toBe(true);
    expect(states.get('s2000').textless).toBe(false);
  });
});
