/**
 * A sheet at true size on Letter paper (pure; inches): a proof on an ordinary printer. Neighboring pages repeat a strip
 * of the sheet; cut marks in the margins run through the middle of it, so the cut pieces meet edge to edge.
 */
export const TILE_MARGIN = 0.5;
export const TILE_OVERLAP = 0.5;
const LETTER = [8.5, 11];

const count = (length, live) => Math.max(1, Math.ceil((length - TILE_OVERLAP) / (live - TILE_OVERLAP) - 1e-9));

/** Letter upright or on its side, whichever takes fewer pages: `{ page: {w, h}, live: {w, h}, across, down }`. */
export function planTiles({ w, h }) {
  const plans = [LETTER, [...LETTER].reverse()].map(([pw, ph]) => {
    const live = { w: pw - 2 * TILE_MARGIN, h: ph - 2 * TILE_MARGIN };
    return { page: { w: pw, h: ph }, live, across: count(w, live.w), down: count(h, live.h) };
  });
  return plans[1].across * plans[1].down < plans[0].across * plans[0].down ? plans[1] : plans[0];
}

/** Where to cut along one side: marks on the page, from the part of the sheet that starts at `from`. */
function cuts(from, live, length, first, last) {
  return [
    TILE_MARGIN + (first ? 0 : TILE_OVERLAP / 2),
    TILE_MARGIN + (last ? length - from : live - TILE_OVERLAP / 2)
  ];
}

/**
 * The pages in reading order: `{ col, row, x, y, cutsX, cutsY }`; `x`, `y`: the sheet's point at the corner of the page's
 * live area; `cutsX`, `cutsY`: the two cuts each way, measured on the page.
 */
export function tilesOf(dims, plan = planTiles(dims)) {
  const out = [];
  for (let row = 0; row < plan.down; row++) {
    for (let col = 0; col < plan.across; col++) {
      const x = col * (plan.live.w - TILE_OVERLAP);
      const y = row * (plan.live.h - TILE_OVERLAP);
      out.push({
        col, row, x, y,
        cutsX: cuts(x, plan.live.w, dims.w, col === 0, col === plan.across - 1),
        cutsY: cuts(y, plan.live.h, dims.h, row === 0, row === plan.down - 1)
      });
    }
  }
  return out;
}
