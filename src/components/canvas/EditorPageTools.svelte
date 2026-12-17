<!--
  EditorPageTools.svelte: what acts on the pages (v4.11.0), Tags and rotate, on the row above the canvas beside the
  selection's tools (EditorToolbar). Both are written straight to the data folder. The word Tags and the rotate arrows
  fold away on a narrow Editor (`data-fold`); the Portrait choice is the last thing on the row to go. Export is on the bar under the canvas.
-->
<script>
  import { hasSelection } from '$stores/selection.js';
  import CanvasPageTags from './CanvasPageTags.svelte';
  import OrientationControl from '../viewer/OrientationControl.svelte';

  export let selectionPageIds = [];
  export let shownPageIds = [];
  /** [book, pageId] the rotate control acts on, or [null, null] */
  export let orientationTarget = [null, null];
</script>

<div class="ept" role="group" aria-label="Pages">
  <CanvasPageTags selectionIds={selectionPageIds} shownIds={shownPageIds} hasSelection={$hasSelection} />
  <span class="turn" data-fold="-3">
  <OrientationControl
    book={orientationTarget[0]}
    pageId={orientationTarget[1]}
    disabledReason="Select strokes on one page (or show a single page) to rotate it"
    foldArrows="7"
  />
  </span>
</div>

<style>
  .turn { display: inline-flex; }
  .ept { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
  /* The reader's control without its frames, as the rest of this row. */
  .ept :global(.oc-btn), .ept :global(.oc-select) { height: 28px; border-color: transparent; background: none; color: var(--text); font-size: 13.5px; }
  .ept :global(.oc-btn) { width: 28px; font-size: 16px; }
  .ept :global(.oc-btn:hover:not(:disabled)), .ept :global(.oc-select:hover:not(:disabled)) { border-color: transparent; background: var(--hover); }
</style>
