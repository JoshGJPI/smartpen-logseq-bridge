/**
 * Lining items up (pure; sheet inches). Items come as `{ id, box, fixed }` (`fixed`: locked), and what comes back is
 * `Map id → { x, y }`, the new corner of each item that may move; edits.js placeItems() writes them.
 */
import { unionBox } from './layout.js';

const SAME = 1e-6;

/** With the title under it as part of its height. */
const whole = (i) => (i.box.under ? { ...i, box: { ...i.box, h: i.box.h + i.box.under } } : i);

const ALIGN = {
  left: (b, r) => ({ x: r.x, y: b.y }),
  center: (b, r) => ({ x: r.x + (r.w - b.w) / 2, y: b.y }),
  right: (b, r) => ({ x: r.x + r.w - b.w, y: b.y }),
  top: (b, r) => ({ x: b.x, y: r.y }),
  middle: (b, r) => ({ x: b.x, y: r.y + (r.h - b.h) / 2 }),
  bottom: (b, r) => ({ x: b.x, y: r.y + r.h - b.h })
};

/**
 * Several items line up with each other, or with the locked ones among them, which can't come to the others. One item
 * alone lines up inside the margins. @param {'left'|'center'|'right'|'top'|'middle'|'bottom'} how
 */
export function alignPlaces(items, how, area) {
  const fixed = items.filter((i) => i.fixed);
  const to = items.length === 1 ? { x: area.x0, y: area.y0, w: area.x1 - area.x0, h: area.y1 - area.y0 - (items[0].box.under || 0) }
    : unionBox((fixed.length ? fixed : items).map((i) => i.box));
  return new Map(items.filter((i) => !i.fixed).map((i) => [i.id, ALIGN[how](i.box, to)]));
}

/**
 * The same gap between neighbors, across ('x') or down ('y'). The outer two stay, and so does a locked item: the ones
 * between two that stay share the room there.
 */
export function spreadPlaces(items, axis) {
  const [at, size] = axis === 'x' ? ['x', 'w'] : ['y', 'h'];
  const row = items.map(whole).sort((a, b) => a.box[at] + a.box[size] / 2 - (b.box[at] + b.box[size] / 2));
  const places = new Map();
  let from = 0;
  for (let to = 1; to < row.length; to++) {
    if (!row[to].fixed && to < row.length - 1) continue;
    const inner = row.slice(from + 1, to);
    const start = row[from].box[at] + row[from].box[size];
    const gap = (row[to].box[at] - start - inner.reduce((n, i) => n + i.box[size], 0)) / (inner.length + 1);
    let next = start + gap;
    for (const i of inner) {
      places.set(i.id, { x: i.box.x, y: i.box.y, [at]: next });
      next += i.box[size] + gap;
    }
    from = to;
  }
  return places;
}

/** As they are read: rows from the top, each from the left. An item belongs to the row whose first item's middle it starts above. */
function readingOrder(items) {
  const left = [...items].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  const out = [];
  while (left.length) {
    const middle = left[0].box.y + left[0].box.h / 2;
    const n = left.findIndex((i) => i.box.y >= middle);
    out.push(...left.splice(0, n < 0 ? left.length : n).sort((a, b) => a.box.x - b.box.x));
  }
  return out;
}

/** Rows from the top left, round what is locked. Null when they don't fit. */
function packRows(items, blocks, area, spacing) {
  const places = new Map();
  const inTheWay = (x, y, b) => blocks.find((o) => x < o.x + o.w + spacing - SAME && x + b.w > o.x - spacing + SAME
    && y < o.y + o.h + spacing - SAME && y + b.h > o.y - spacing + SAME);
  let x = area.x0;
  let y = area.y0;
  let tall = 0; // the row's height; 0 = nothing in it yet
  for (const { id, box } of items) {
    for (;;) {
      if (y + box.h > area.y1 + SAME || box.w > area.x1 - area.x0 + SAME) return null;
      const block = inTheWay(x, y, box);
      if (block) x = block.x + block.w + spacing;
      else if (x + box.w <= area.x1 + SAME) break;
      if (x + box.w > area.x1 + SAME) {
        // Next row. One that could take nothing starts again below the first locked item that ends.
        const ends = blocks.map((o) => o.y + o.h + spacing).filter((v) => v > y + SAME);
        y = tall ? y + tall + spacing : Math.min(...ends);
        x = area.x0;
        tall = 0;
        if (!Number.isFinite(y)) return null;
      }
    }
    places.set(id, { x, y });
    x += box.w + spacing;
    tall = Math.max(tall, box.h);
  }
  return places;
}

/**
 * Every item in rows inside the margins, `spacing` apart, in the order they are read now; when they don't fit that way,
 * the tallest first, which packs closer. Locked items stay, with nothing over them.
 * @returns {Map<string, {x, y}>|null} null when they don't fit at all
 */
export function tidyPlaces(all, area, spacing) {
  const items = all.map(whole);
  const free = items.filter((i) => !i.fixed);
  const blocks = items.filter((i) => i.fixed).map((i) => i.box);
  const byHeight = [...free].sort((a, b) => b.box.h - a.box.h);
  return packRows(readingOrder(free), blocks, area, spacing) || packRows(byHeight, blocks, area, spacing);
}
