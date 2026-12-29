<!--
  SheetInk.svelte: one item's ink as a picture, drawn away from the window (lib/sheets/ink-painter.js). It holds what shows
  and some more round it. Until the next one is there the last is moved and stretched to where the item is now.
-->
<script>
  import { onDestroy } from 'svelte';
  import { pathsKey, visibleStrokes, screenDetail } from '$lib/sheets/ink.js';
  import { partSeen, pictureOf, pictureAt, stillGood } from '$lib/sheets/picture.js';
  import { paintInk } from '$lib/sheets/ink-painter.js';

  /** As in stores/sheet-ink.js placedItems. */
  export let ink;
  export let item;
  export let geo;
  export let lineWidthMm;
  export let view;
  /** { w, h } of the pane, px. */
  export let pane;
  /** The zoom the sheet is drawn at: the view's, once that rests. */
  export let z;
  /** How much more than shows is drawn on each side, in panes. */
  export let margin;
  /** A CSS transform while it is dragged. */
  export let shift = '';
  export let faded = false;

  let el;
  let pic = null; // on the canvas: pictureOf(), with `of` the strokes and `key` the look it was drawn for
  let busy = false;
  let gone = false;

  $: at = pic && pictureAt(pic, item, geo, z);
  $: if (el) check(ink, item, geo, lineWidthMm, view, pane, z);

  async function check() {
    if (busy || view.z !== z) return;
    const dpr = window.devicePixelRatio || 1;
    const detail = screenDetail(z * dpr);
    const of = visibleStrokes(ink, item);
    const key = pathsKey(item, lineWidthMm, detail);
    const what = { item, geo, lineWidthMm };
    if (pic && pic.of === of && pic.key === key && stillGood(pic, item, geo, partSeen(what, view, pane), z, dpr)) return;
    const part = partSeen(what, view, pane, margin);
    if (!part) return;
    const next = { ...pictureOf(item, geo, part, z, dpr), of, key };
    busy = true;
    const picture = await paintInk({ ink, item, lineWidthMm, detail, color: getComputedStyle(el).color, box: next.box, perUnit: next.perUnit, w: next.w, h: next.h });
    busy = false;
    if (gone || !el) return;
    if (picture) {
      el.width = next.w;
      el.height = next.h;
      el.getContext('2d').drawImage(picture, 0, 0);
      picture.close?.();
      pic = next;
    }
    check(); // what changed meanwhile
  }
  onDestroy(() => { gone = true; });
</script>

<canvas bind:this={el} class:faded style:transform={at ? `${shift} translate(${at.x}px, ${at.y}px) scale(${at.k / pic.dpr})` : null}></canvas>

<style>
  canvas { position: absolute; top: 0; left: 0; color: var(--ink); transform-origin: 0 0; will-change: transform; }
  .faded { opacity: 0.16; }
</style>
