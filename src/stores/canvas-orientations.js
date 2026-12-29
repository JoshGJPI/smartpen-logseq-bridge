/**
 * Page rotations as the Editor shows them: the sidecar's (stores/orientation.js), and, for strokes moved to another volume
 * but not saved yet, the ones carryRotationsForMoves() will write when they are. Without it a turned page would fall back
 * on its side, and be transcribed that way, until Save.
 *
 * The same object comes back while nothing changed: the canvas draws everything again for a new one.
 */
import { derived } from 'svelte/store';
import { strokes } from './strokes.js';
import { savedPages } from './saved-pages.js';
import { pageOrientations, rotationsChosen } from './orientation.js';
import { orientationKey, planRotationCarry } from '$lib/page-orientation.js';

let last;

export const canvasOrientations = derived([pageOrientations, rotationsChosen, strokes, savedPages], ([map, chosen, all, saved], set) => {
  const next = withMoves(map, chosen, all, saved);
  if (last && last.map === map && JSON.stringify(last.next) === JSON.stringify(next)) return;
  last = { map, next };
  set(next);
}, {});

function withMoves(map, chosen, all, saved) {
  const moves = [];
  const own = new Set();
  for (const s of all) {
    if (!s?.pageInfo) continue;
    const to = orientationKey(s.pageInfo.book, s.pageInfo.page);
    if (s.movedFrom) moves.push({ from: orientationKey(s.movedFrom.book, s.movedFrom.page), to });
    else own.add(to);
  }
  if (!moves.some((m) => map[m.from])) return map;
  const onDisk = new Set(saved.map((r) => orientationKey(r.book, r.page)));
  const { set } = planRotationCarry(map, moves, { ownInk: (key) => own.has(key) || onDisk.has(key), chosen });
  return Object.keys(set).length ? { ...map, ...set } : map;
}
