<!--
  TextPageCopyButtons.svelte - the per-page Copy buttons of the Editor's text
  view. Positioned in screen coords from the renderer, so they follow
  pan/zoom/page layout. StrokeCanvas owns the copy itself (onCopy).
-->
<script>
  import { pageNameNow } from '$stores/book-aliases.js';

  export let overlays = [];
  export let copiedKey = null;
  export let busy = false;
  export let onCopy = (entry, key) => {};
</script>

{#each overlays as overlay (overlay.key)}
  <button
    class="page-copy-btn"
    class:copied={copiedKey === overlay.key}
    style="left: {overlay.left + overlay.width - 8}px; top: {overlay.top + 6}px;"
    on:click|stopPropagation={() => onCopy(overlay.entry, overlay.key)}
    disabled={busy}
    title={`Copy the transcript of ${pageNameNow(overlay.entry.pageInfo.book, overlay.entry.pageId)} as LogSeq markdown`}
  >
    {copiedKey === overlay.key ? 'Copied' : 'Copy'}
  </button>
{/each}

<style>
  /* Sits in the page's top-right corner. Faint at rest so it does not compete
     with the transcript, solid on hover. */
  .page-copy-btn {
    position: absolute;
    transform: translateX(-100%);
    z-index: 11;
    padding: 3px 8px;
    font-size: 0.7rem;
    font-family: inherit;
    line-height: 1.4;
    border: 1px solid rgba(0, 0, 0, 0.15);
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.85);
    color: #333;
    cursor: pointer;
    opacity: 0.5;
    transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease;
    white-space: nowrap;
  }

  :global(.canvas-container:hover) .page-copy-btn {
    opacity: 0.85;
  }

  .page-copy-btn:hover:not(:disabled) {
    opacity: 1;
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }

  .page-copy-btn:disabled {
    cursor: default;
    opacity: 0.4;
  }

  .page-copy-btn.copied {
    opacity: 1;
    background: #16a34a;
    border-color: #16a34a;
    color: white;
  }
</style>
