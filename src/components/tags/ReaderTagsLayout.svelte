<!--
  ReaderTagsLayout.svelte — the Library reader's pages with the tag strip
  beside them (v3.1.0 page tags). Wide: pages, then the strip on the right.
  Narrow (under 900px of reader): the strip folds into one bar above the pages
  (PageTagsStrip's `@container reader` rules), so the handwriting keeps its
  width either way. `bare` (focus mode): the pages alone; the strip is in the
  Details column there (viewer/FocusSide).
-->
<script>
  import PageTagsStrip from './PageTagsStrip.svelte';
  import Resizer from '../ui/Resizer.svelte';
  import { panelWidths } from '$stores/panel-widths.js';

  /** Scan records on screen (see PageTagsStrip). */
  export let records = [];
  export let bare = false;

  let rtl;
  $: width = $panelWidths['reader-tags'];
</script>

<div class="rtl-box">
  <div class="rtl" bind:this={rtl} style:--tags-w={width ? `min(${width}px, 50%)` : null}>
    <div class="rtl-main"><slot /></div>
    {#if !bare}
      <div class="rtl-edge"><Resizer id="reader-tags" label="the tags" before={false} measure={() => rtl.lastElementChild.offsetWidth} room={() => rtl.clientWidth * 0.5} /></div>
      <PageTagsStrip {records} />
    {/if}
  </div>
</div>

<style>
  .rtl-box { flex: 1; display: flex; min-width: 0; min-height: 0; container: reader / inline-size; }
  .rtl { flex: 1; display: flex; min-width: 0; min-height: 0; }
  .rtl-main { flex: 1; display: flex; min-width: 0; min-height: 0; }
  .rtl-edge { display: flex; }
  @container reader (max-width: 900px) {
    .rtl-edge { display: none; }
    .rtl { flex-direction: column-reverse; }
  }
</style>
