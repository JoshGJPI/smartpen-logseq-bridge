<!--
  EditorPageTools.svelte — what acts on the pages shown (v4.11.0): Tags, rotate,
  Export. On the bar below the canvas beside Pages ▾ (EditorViewBar's `pages`
  slot), so the top row holds only the selection and Undo / Redo / Transcribe /
  Save (docs/EDITOR-TOOLBAR-MOCKUPS.html, option C). Tags and rotation are written
  straight to the data folder; Export writes a file out. The rotate arrows fold
  away on a narrow Editor (`data-fold`); the Portrait ▾ choice stays.
-->
<script>
  import { hasSelection } from '$stores/selection.js';
  import CanvasPageTags from './CanvasPageTags.svelte';
  import ExportMenu from './ExportMenu.svelte';
  import OrientationControl from '../viewer/OrientationControl.svelte';

  export let selectionPageIds = [];
  export let shownPageIds = [];
  /** [book, pageId] the rotate control acts on, or [null, null] */
  export let orientationTarget = [null, null];
  export let visibleStrokes = [];
</script>

<div class="ept" role="group" aria-label="Pages">
  <CanvasPageTags selectionIds={selectionPageIds} shownIds={shownPageIds} hasSelection={$hasSelection} />
  <OrientationControl
    book={orientationTarget[0]}
    pageId={orientationTarget[1]}
    disabledReason="Select strokes on one page (or show a single page) to rotate it"
    foldArrows="3"
  />
  <ExportMenu {visibleStrokes} />
</div>

<style>
  .ept { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
</style>
