<!--
  FocusSide.svelte — focus mode's right column: Details (each page's header: dates, project, people and page actions;
  then the tag strip) over the Transcript (both pages' lines). One column, one scroll.

  It only gives places: `hosts` are the elements each page moves its own header and transcript into
  (lib/viewer/portal.js, PageSpreadView), so nothing here knows a page's data or its draft.
-->
<script>
  import { tick } from 'svelte';
  import { transcriptEditing } from '$stores';
  import Resizer from '../ui/Resizer.svelte';
  import { panelWidths } from '$stores/panel-widths.js';
  import PageTagsStrip from '../tags/PageTagsStrip.svelte';

  /** `{ details, text }` */
  export let parts = {};
  /** The pages' scan records, for the tag strip. */
  export let records = [];
  /** Out: `{ headA, headB, textA, textB }` */
  export let hosts = {};

  let el;
  $: width = Math.max($panelWidths['focus-side'] || 330, $transcriptEditing ? 460 : 0);

  let headA, headB, textA, textB;
  $: hosts = { headA, headB, textA, textB };

  // An editor needs more than a reading column: wider while one is open, and scrolled to it (Details is above).
  let textEl;
  $: if ($transcriptEditing) showEditor();
  async function showEditor() {
    await tick();
    const editor = textEl?.querySelector('.tep') || textEl;
    editor?.scrollIntoView({ block: 'start' });
  }
</script>

<Resizer id="focus-side" label="this column" before={false} measure={() => el.offsetWidth} room={() => window.innerWidth * 0.5} />
<aside class="fs" bind:this={el} style:flex-basis="{width}px" aria-label="Beside the pages">
  {#if parts.details}
    <section class="fs-details" aria-label="Details">
      <h2>Details</h2>
      <div bind:this={headA}></div>
      <div bind:this={headB}></div>
      <PageTagsStrip {records} />
    </section>
  {/if}
  {#if parts.text}
    <section class="fs-text" bind:this={textEl} aria-label="Transcript">
      <div bind:this={textA}></div>
      <div bind:this={textB}></div>
    </section>
  {/if}
</aside>

<style>
  .fs {
    flex: 0 0 330px; min-height: 0; overflow-y: auto; display: flex; flex-direction: column;
    background: var(--page); border-left: 1px solid var(--rule);
  }
  .fs-details { flex: none; padding: 14px 18px 16px; }
  .fs-details + .fs-text { border-top: 1px solid var(--rule); }
  h2 { margin: 0 0 8px; font-size: 18px; font-weight: 600; line-height: 1.3; }
  .fs-details :global(.pts) { padding: 12px 0 0; border: none; border-top: 1px solid var(--rule); background: none; overflow: visible; }
  .fs-text { flex: none; }
  .fs-text > div:not(:empty) { padding: 8px 0 18px; }
</style>
