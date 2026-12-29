/** stores/canvas-orientations.js: a moved, unsaved page is shown turned in the Editor before Save. */
import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { canvasOrientations } from '$stores/canvas-orientations.js';
import { pageOrientations, rotationsChosen } from '$stores/orientation.js';
import { strokes, reassignVolume } from '$stores/strokes.js';
import { savedPages } from '$stores/saved-pages.js';

const ink = (book, t) => ({ pageInfo: { section: 3, owner: 1012, book, page: 4 }, startTime: t, endTime: t + 1, dotArray: [] });

beforeEach(() => {
  pageOrientations.set({ '388/4': 90 });
  rotationsChosen.set(new Set());
  savedPages.set([{ book: '388', pageId: '4', page: 4 }]);
  strokes.set([ink('388', 1), ink('388', 2)]);
});

describe('canvasOrientations', () => {
  it('is the sidecar map until something moves', () => {
    expect(get(canvasOrientations)).toEqual({ '388/4': 90 });
  });

  it('turns the new page as soon as the strokes move', () => {
    reassignVolume([0, 1], 2);
    expect(get(canvasOrientations)).toEqual({ '388/4': 90, '388v2/4': 90 });
  });

  it('leaves a page with ink of its own, on disk or on the canvas', () => {
    reassignVolume([0], 2);
    savedPages.set([{ book: '388', page: 4 }, { book: '388v2', page: 4 }]);
    expect(get(canvasOrientations)['388v2/4']).toBeUndefined();
    savedPages.set([]);
    strokes.update((all) => [...all, ink('388v2', 9)]);
    expect(get(canvasOrientations)['388v2/4']).toBeUndefined();
  });

  it('does not announce when only strokes were added, so the canvas is not drawn again', () => {
    let calls = 0;
    const stop = canvasOrientations.subscribe(() => calls++);
    strokes.update((all) => [...all, ink('388', 3)]);
    expect(calls).toBe(1);
    reassignVolume([0, 1, 2], 2);
    expect(calls).toBe(2);
    stop();
  });
});
