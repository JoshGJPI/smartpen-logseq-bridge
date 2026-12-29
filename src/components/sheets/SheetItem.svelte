<!-- SheetItem.svelte: one item's ink, a path per line width. The paths are made again only when what they depend on changes (pathsKey). -->
<script>
  import { inkPaths, pathsKey } from '$lib/sheets/ink.js';
  import { inkTransform } from '$lib/sheets/layout.js';

  /** As in stores/sheet-ink.js placedItems. */
  export let ink;
  export let item;
  export let geo;
  export let lineWidthMm;

  let paths = [];
  let madeOf = null;
  let madeKey = '';

  $: remake(ink, item, lineWidthMm);
  function remake() {
    const key = pathsKey(item, lineWidthMm);
    if (madeOf === ink && madeKey === key) return;
    madeOf = ink;
    madeKey = key;
    paths = inkPaths(ink, item, lineWidthMm);
  }
</script>

<g transform={inkTransform(item, geo)}>{#each paths as p}<path d={p.d} stroke-width={p.width} />{/each}</g>
