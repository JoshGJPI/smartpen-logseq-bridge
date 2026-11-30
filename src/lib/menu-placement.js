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
