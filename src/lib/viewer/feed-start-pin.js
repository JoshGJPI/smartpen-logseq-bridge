/**
 * feed-start-pin — where the Timeline feed opens when days are shown ahead of its range (v4.10.0,
 * hybrid empty days). Newest first, today and referenced days past the range sit ABOVE the range's
 * newest day, so the feed opens on today (else that day) instead of the top. Those days arrive after the feed
 * opens (refs come from the scan), so the start stays pinned while they come in, until the user
 * scrolls, clicks or types (`release`). Scroll events before then are the feed's own, never the user's, so they never
 * grow the range (`holding`). No DOM: the feed passes
 * its `jumpTo`.
 */

/**
 * @returns {{ hold(): void, arm(on: boolean): void, release(): void, apply(jump: (day: string) => void, day: string|null): void, holding(): boolean }}
 */
export function createStartPin() {
  let pinned = false;
  let held = false;
  return {
    /** A feed change, whichever way it opens (its start, or a place returned to): hold endless scroll. */
    hold() { held = true; },
    /** Also keep the feed on its start while days ahead arrive (newest first). */
    arm(on) { pinned = !!on; if (on) held = true; },
    release() { pinned = false; held = false; },
    apply(jump, day) {
      if (pinned && day) jump(day);
    },
    /**
     * True until the user scrolls, clicks or types: scroll events meanwhile are the feed's own (its
     * jump, a day's ink loading and shifting the page), so endless scroll stands down.
     */
    holding() {
      return held;
    }
  };
}

/**
 * Where the feed opens: today when today is in the outline (with ink or as an empty header), else
 * the newest day entry inside the range (empty-day headers included), else null. Days ahead (later
 * than today or the range) stay above it, reached by scrolling up.
 * @param {Array<{kind: string, day?: string}>} skeleton  feedSkeleton(), newest first
 * @param {{ from: string, to: string }} range
 * @param {string|null} [today]  day key
 */
export function firstRangeDay(skeleton, range, today = null) {
  const list = skeleton || [];
  if (today && list.some((e) => e.kind === 'day' && e.day === today)) return today;
  if (!range || !range.from || !range.to) return null;
  const hi = range.from <= range.to ? range.to : range.from;
  const d = list.find((e) => e.kind === 'day' && e.day <= hi);
  return d ? d.day : null;
}
