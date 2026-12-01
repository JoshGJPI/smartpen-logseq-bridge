/**
 * Pure helpers for the Editor's mouse gestures (StrokeCanvas.svelte).
 *
 * No state, no stores: each takes its inputs and returns a value, so the
 * component keeps every flag and index and these cannot change what is selected
 * or deleted. Ncode<->screen mapping of a whole page is NOT here (that is
 * canvas-renderer's pageProjection); these only convert a drag's screen delta.
 */

/** The canvas's page key for a stroke's pageInfo (`S#/O#/B<key>/P#`, missing parts read 0). */
export function strokePageKey(pageInfo) {
  const p = pageInfo || {};
  return `S${p.section || 0}/O${p.owner || 0}/B${p.book || 0}/P${p.page || 0}`;
}

/**
 * New page scale from a drag of the SE corner (the top-left is the anchor).
 * Clamped to 25%..500%. `corner` is kept for the call's shape; only SE exists.
 */
export function calculateScaleFromDrag(corner, deltaX, deltaY, originalBounds, originalScale, maintainAspectRatio) {
  const { width, height } = originalBounds;

  let scaleChange = 0;

  if (maintainAspectRatio) {
    // Use diagonal distance for proportional scaling
    const diagonal = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    // SE corner: positive diagonal = grow
    const sign = (deltaX + deltaY) > 0 ? 1 : -1;
    scaleChange = (diagonal * sign) / Math.max(width, height);
  } else {
    // Free resize - use the larger dimension change
    const xChange = deltaX / width;
    const yChange = deltaY / height;
    scaleChange = Math.max(xChange, yChange);
  }

  const newScale = originalScale + scaleChange;
  return Math.max(0.25, Math.min(5.0, newScale));
}

/**
 * A screen-pixel delta as an Ncode delta. `pageScale` is the page's own scale
 * (1 for a pasted copy). The product is taken in this order on purpose.
 */
export function screenDeltaToNcode(deltaX, deltaY, rendererScale, pageScale, zoom) {
  return {
    x: deltaX / (rendererScale * pageScale * zoom),
    y: deltaY / (rendererScale * pageScale * zoom)
  };
}

/** A resized page's offset, scaled so its top-left corner stays put on screen. */
export function anchoredOffset(originalOffset, originalScale, newScale) {
  const scaleRatio = originalScale / newScale;
  return {
    x: originalOffset.x * scaleRatio,
    y: originalOffset.y * scaleRatio
  };
}

/** A box-select mode from the modifier keys: Ctrl/Cmd adds, Shift removes, none replaces. */
export function boxSelectMode(event) {
  return (event.ctrlKey || event.metaKey) ? 'add' : event.shiftKey ? 'remove' : 'replace';
}

/** The pasted-copy selection after a box in `mode` caught `indices` (a new Set; `sel` is not changed). */
export function pastedSelectionAfterBox(sel, indices, mode) {
  if (mode === 'replace') return new Set(indices);
  const next = new Set(sel);
  if (mode === 'add') indices.forEach(i => next.add(i));
  else if (mode === 'remove') indices.forEach(i => next.delete(i));
  return next;
}

/**
 * Where a page's layout offset stands: its stored custom position, else the
 * renderer's current offset, else null (the page is unknown to the renderer).
 * Used as the fixed start of a page drag or resize.
 */
export function pageStartOffset(renderer, pageKey, pagePositions) {
  const offset = renderer.pageOffsets.get(pageKey);
  if (!offset) return null;
  const customPos = pagePositions[pageKey];
  return customPos ? { x: customPos.x, y: customPos.y } : { x: offset.offsetX, y: offset.offsetY };
}

/**
 * The cursor for an idle hover over the canvas (no gesture running, not in
 * point-edit mode): a corner handle, a selected copy, a page header, else
 * `current` is left alone unless it is a grab / move / resize leftover.
 * Returns the cursor to set, or null for "leave it".
 */
export function idleHoverCursor(renderer, x, y, event, { pastedStrokes, pastedSelection, current }) {
  const plain = !event.ctrlKey && !event.metaKey && !event.shiftKey;
  const cornerHit = renderer.hitTestCorner(x, y);
  if (cornerHit && plain) return cornerHit.cursor;
  // Check for selected pasted stroke hover (show move cursor)
  const pastedIndex = renderer.hitTestPasted(x, y, pastedStrokes);
  if (pastedIndex !== -1 && pastedSelection.has(pastedIndex)) return 'move';
  // Check if hovering over a page header (draggable area)
  const pageKey = renderer.hitTestPageHeader(x, y);
  if (pageKey && plain) return 'grab';
  // Reset if it was set to grab, move, or resize (don't override other cursors)
  if (current === 'grab' || current === 'move' || current.includes('resize')) return 'default';
  return null;
}
