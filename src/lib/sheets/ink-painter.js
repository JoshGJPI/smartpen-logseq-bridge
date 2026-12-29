/**
 * Has the sheet's ink drawn by ink-worker.js. Ink and lists of ids cross to it once and are named by number after that;
 * forgetInk() lets go of them. If the worker can't run, the window draws instead: slower, the same picture.
 */
import { drawInk } from './ink-draw.js';

let worker = null;
let broken = false;
let sent = new WeakMap(); // ink or list → its number
let nextId = 1;
const waiting = new Map(); // job → { job, done }

function start() {
  worker = new Worker(new URL('./ink-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const w = waiting.get(data.id);
    waiting.delete(data.id);
    if (w) w.done(data.picture || here(w.job));
  };
  worker.onerror = () => {
    broken = true;
    forgetInk();
  };
}

/** Drawn in the window. */
function here(job) {
  const canvas = document.createElement('canvas');
  canvas.width = job.w;
  canvas.height = job.h;
  drawInk(canvas.getContext('2d', { willReadFrequently: true }), job);
  return canvas;
}

/** The number of something the worker is to keep, and itself the first time. */
function name(thing) {
  const known = sent.get(thing);
  if (known) return [known, undefined];
  sent.set(thing, nextId);
  return [nextId++, thing];
}

/**
 * @param {Object} job  as drawInk()'s, with `w`, `h`: the picture's size, px
 * @returns {Promise<ImageBitmap|HTMLCanvasElement>}
 */
export function paintInk(job) {
  if (broken || typeof Worker === 'undefined') return Promise.resolve(here(job));
  if (!worker) start();
  const { item, ink, ...rest } = job;
  const listAs = Array.isArray(item.only) ? 'only' : 'hidden';
  const list = item[listAs];
  const [inkId, inkOnce] = name(ink);
  const [listId, listOnce] = Array.isArray(list) ? name(list) : [0];
  const id = nextId++;
  return new Promise((done) => {
    waiting.set(id, { job, done });
    worker.postMessage({ ...rest, id, inkId, ink: inkOnce && { strokes: ink.strokes }, listAs, listId, list: listOnce, item: { scale: item.scale, ink: item.ink } });
  });
}

/** Another sheet, or none: what the worker holds is of no more use. What was waited for is drawn here. */
export function forgetInk() {
  worker?.terminate();
  worker = null;
  sent = new WeakMap();
  const left = [...waiting.values()];
  waiting.clear();
  for (const { job, done } of left) done(broken ? here(job) : null);
}
