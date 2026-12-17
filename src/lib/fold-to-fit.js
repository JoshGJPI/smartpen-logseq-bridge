/**
 * Fold a one-line toolbar to fit its width (v4.11.0, docs/EDITOR-TOOLBAR-MOCKUPS.html option C).
 *
 * A row never wraps (a second line would push the canvas down under the pointer). Instead,
 * elements inside it marked `data-fold="N"` are hidden, highest N first, one priority at a
 * time, until the row's in-flow children fit. Hidden means `data-folded` is set; the CSS
 * `[data-folded] { display: none !important }` lives with the row's owner. Svelte never
 * writes that attribute, so a re-render can't undo a fold by accident.
 *
 * Mark either a whole control (it must be reachable elsewhere: the selection tools are all
 * in More ▾) or only its label span (the icon stays, the tooltip keeps the words). Anything
 * without `data-fold` never folds: Delete, Decorative, Transcribe, Save.
 */

/**
 * The fold priorities in the order they fold: highest first, each once.
 * @param {Array<number|string>} priorities
 * @returns {number[]}
 */
export function foldOrder(priorities) {
  const nums = (priorities || [])
    .map((p) => (p === '' || p == null ? NaN : Number(p)))
    .filter((p) => Number.isFinite(p));
  return [...new Set(nums)].sort((a, b) => b - a);
}

/**
 * How far a row's content runs past its box (px; 0 or less fits).
 * @param {number[]} childWidths in-flow children's widths (leave out a `data-fold-spacer`)
 * @param {number} gap the row's column gap
 * @param {number} available the row's content width
 */
export function rowOverflow(childWidths, gap, available) {
  const widths = (childWidths || []).filter((w) => w > 0);
  if (widths.length === 0) return -available;
  const total = widths.reduce((s, w) => s + w, 0) + gap * (widths.length - 1);
  return total - available;
}

function measure(row) {
  const cs = getComputedStyle(row);
  const gap = parseFloat(cs.columnGap) || 0;
  const available = row.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  const widths = [];
  let spacers = 0;
  for (const el of row.children) {
    const pos = getComputedStyle(el).position;
    if (pos === 'absolute' || pos === 'fixed') continue;
    // A spacer (flex-grow) takes what is left, so it says nothing about overflow; its gap still counts.
    if (el.hasAttribute('data-fold-spacer')) { spacers += 1; continue; }
    const ecs = getComputedStyle(el);
    widths.push(el.getBoundingClientRect().width + (parseFloat(ecs.marginLeft) || 0) + (parseFloat(ecs.marginRight) || 0));
  }
  return rowOverflow(widths, gap, available - spacers * gap);
}

/** Unfold everything, then fold priority by priority until the row fits. Returns the priorities folded. */
export function fitRow(row) {
  const items = [...row.querySelectorAll('[data-fold]')];
  for (const el of items) el.removeAttribute('data-folded');
  const folded = [];
  if (row.clientWidth === 0 || measure(row) <= 0.5) return folded;
  for (const p of foldOrder(items.map((el) => el.dataset.fold))) {
    for (const el of items) if (Number(el.dataset.fold) === p) el.setAttribute('data-folded', '');
    folded.push(p);
    if (measure(row) <= 0.5) break;
  }
  return folded;
}

/**
 * Svelte action: keep `row` folded to fit. Refits when the row resizes or anything inside it
 * changes (a label such as "Undo set time for 40 strokes" grows), once per frame.
 */
export function foldToFit(row) {
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      fitRow(row);
    });
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  ro?.observe(row);
  // Our own data-folded writes are attributes, which this doesn't watch: no loop.
  const mo = typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
  mo?.observe(row, { childList: true, subtree: true, characterData: true });
  schedule();
  return {
    destroy() {
      if (frame) cancelAnimationFrame(frame);
      ro?.disconnect();
      mo?.disconnect();
    }
  };
}
