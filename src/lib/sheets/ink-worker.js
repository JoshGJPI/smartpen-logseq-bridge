/** Draws the open sheet's ink away from the window (ink-painter.js), so a dense page never holds it up. */
import { drawInk } from './ink-draw.js';

const inks = new Map();
const lists = new Map(); // id → hidden / only ids: the same array every time, as visibleStrokes() keeps its answer by it

self.onmessage = ({ data: m }) => {
  try {
    if (m.ink) inks.set(m.inkId, m.ink);
    if (m.list) lists.set(m.listId, m.list);
    const canvas = new OffscreenCanvas(m.w, m.h);
    // By the processor: on the graphics card it would hold up the very screen it is for.
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const item = m.listId ? { ...m.item, [m.listAs]: lists.get(m.listId) } : m.item;
    drawInk(ctx, { ...m, ink: inks.get(m.inkId), item });
    const picture = canvas.transferToImageBitmap();
    self.postMessage({ id: m.id, picture }, [picture]);
  } catch (err) {
    self.postMessage({ id: m.id, error: err?.message || String(err) });
  }
};
