<!--
  RelinkIntro.svelte — what Relink does, shown before a page is sent to MyScript
  (split out of RelinkDialog, v4.0.0). A selection pass (`count`: the selected
  strokes) says only that ink gets new links, and what happens to the rest of
  the page (kept on a page already linked, `trusted`; unlinked otherwise).
-->
<script>
  /** Strokes selected for "Relink selection…", or null for the whole page */
  export let count = null;
  /** The page was already linked */
  export let trusted = false;
</script>

{#if count != null}
  <p class="note">
    Relink sends the {count} selected stroke{count === 1 ? '' : 's'} to MyScript and uses the
    reading only to find which stored line each belongs to. The stored text, order, indents and task states are
    kept; you review the result before anything is saved. Only the selected ink gets new links{trusted
      ? '; the rest of the page keeps its links' : '; the rest of this page\'s ink is unlinked, since its old links are wrong'}.
  </p>
{:else}
  <p class="note">
    This page's transcript was saved before lines were matched to ink reliably, so its lines can't light their ink.
    Relink sends the page's ink to MyScript once and uses the reading only to find which ink belongs to each
    stored line. The stored text, order, indents and task states are kept; you review the result before anything
    is saved. Underlines, boxes and circles are held back, so they don't garble the reading.
  </p>
{/if}

<style>
  .note { margin: 0 0 10px; color: var(--text-secondary); font-size: 0.85rem; line-height: 1.45; }
</style>
