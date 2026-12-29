<!-- ItemTitle.svelte: the title under an item (lib/sheets/titles.js), as it prints. It goes along with a drag, and keeps its size in a resize. -->
<script>
  import { shiftBox } from '$lib/sheets/layout.js';
  import { titleSvg } from '$lib/sheets/titles.js';

  /** One of stores/sheet-ink.js placedItems. */
  export let p;
  /** stores/sheet-move.js moving */
  export let moving = null;

  $: by = moving?.ids.has(p.item.id) ? moving : null;
  $: item = by ? { ...p.item, scale: p.item.scale * by.k } : p.item;
  $: title = titleSvg(item, by ? shiftBox(p.box, by) : p.box);
</script>

<g>{@html title}</g>
