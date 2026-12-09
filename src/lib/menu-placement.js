/**
 * menu-placement.js: where a fixed-position ⋯ menu opens (v4.0.0; OverflowMenu).
 *
 * Below the button when the whole menu fits there; otherwise on whichever side has more room
 * (above flips up with `bottom`). The menu is always clamped with `maxHeight` to the room on the
 * chosen side, so it is never cut off by the window, even in a short window (it scrolls instead).
 */

export const MENU_GAP = 4;
export const VIEWPORT_MARGIN = 8;

/**
 * @param {{ top: number, bottom: number }} btnRect  the button's getBoundingClientRect()
 * @param {number} menuHeight  the menu's natural height (scrollHeight)
 * @param {number} viewportH   window.innerHeight
 * @returns {{ side: 'below'|'above', top: number|null, bottom: number|null, maxHeight: number }}
 *   `top` (below) or `bottom` (above, distance from the viewport's bottom edge) in px
 */
export function menuPlacement(btnRect, menuHeight, viewportH) {
  const h = Math.max(0, Number(menuHeight) || 0);
  const vh = Math.max(0, Number(viewportH) || 0);
  const roomBelow = Math.max(0, vh - VIEWPORT_MARGIN - (btnRect.bottom + MENU_GAP));
  const roomAbove = Math.max(0, btnRect.top - MENU_GAP - VIEWPORT_MARGIN);
  const below = h <= roomBelow || roomBelow >= roomAbove;
  if (below) {
    return { side: 'below', top: btnRect.bottom + MENU_GAP, bottom: null, maxHeight: Math.floor(roomBelow) };
  }
  return { side: 'above', top: null, bottom: vh - btnRect.top + MENU_GAP, maxHeight: Math.floor(roomAbove) };
}

/**
 * How far (px) to move a popover sideways so it sits inside `[left, right]` with `margin` to spare
 * (v4.11.0: the Timeline's Filter menu ran off the pane's left edge, under the left panel). A box
 * wider than the room is lined up with its left edge, and the caller caps its width (`roomWidth`).
 * @param {{ left: number, right: number }|null|undefined} rect  the popover's getBoundingClientRect()
 * @param {{ left: number, right: number }} bounds  the area it must stay in (viewport coordinates)
 * @param {number} [margin]
 */
export function horizontalShift(rect, bounds, margin = VIEWPORT_MARGIN) {
  if (!rect || !bounds) return 0;
  const lo = bounds.left + margin;
  const hi = bounds.right - margin;
  if (rect.left < lo) return lo - rect.left;
  if (rect.right > hi) return Math.max(lo - rect.left, hi - rect.right);
  return 0;
}

/** The widest a popover may be inside `bounds` with `margin` each side (never below 0). */
export function roomWidth(bounds, margin = VIEWPORT_MARGIN) {
  return bounds ? Math.max(0, Math.floor(bounds.right - bounds.left - 2 * margin)) : 0;
}

/**
 * The horizontal area a popover inside `el` can show in: the window, narrowed by every ancestor that
 * clips its overflow (overflow other than visible) or that is a page pane (`[data-popover-bounds]`).
 * @param {Element|null|undefined} el
 * @param {{ getComputedStyle?: Function, innerWidth?: number }} [win]
 * @returns {{ left: number, right: number }}
 */
export function popoverBounds(el, win = typeof window !== 'undefined' ? window : {}) {
  let left = 0;
  let right = Number(win.innerWidth) || 0;
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const style = win.getComputedStyle ? win.getComputedStyle(node) : null;
    const clips = style && style.overflowX && style.overflowX !== 'visible';
    if (!clips && !(node.hasAttribute && node.hasAttribute('data-popover-bounds'))) continue;
    const r = node.getBoundingClientRect();
    if (r.width <= 0) continue;
    left = Math.max(left, r.left);
    right = Math.min(right, r.right);
  }
  return { left, right: Math.max(left, right) };
}
