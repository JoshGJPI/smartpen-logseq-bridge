<!--
  TranscriptPreviewToolbar.svelte - the stroke preview's title row (where the
  strokes came from: canvas / saved) and its zoom buttons. Owns no state; the
  preview (TranscriptStrokePreview) holds the zoom and handles the events.
-->
<script>
  import { createEventDispatcher } from 'svelte';

  /** 'canvas' | 'disk' | '' */
  export let source = '';
  export let zoom = 1;

  const dispatch = createEventDispatcher();
</script>

<div class="preview-toolbar">
  <span class="preview-title">
    Strokes
    {#if source === 'canvas'}<span class="src">canvas</span>
    {:else if source === 'disk'}<span class="src">saved</span>{/if}
  </span>
  <div class="zoom-group">
    <button class="zoom-btn" on:click={() => dispatch('zoom', 1 / 1.25)} title="Zoom out">&minus;</button>
    <span class="zoom-label">{Math.round(zoom * 100)}%</span>
    <button class="zoom-btn" on:click={() => dispatch('zoom', 1.25)} title="Zoom in">+</button>
    <button class="zoom-btn wide" on:click={() => dispatch('fit')} title="Fit page width">Fit</button>
  </div>
</div>

<style>
  .preview-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }

  .preview-title {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .src {
    font-size: 0.6rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    padding: 2px 6px;
    border-radius: 8px;
    background: rgba(107, 114, 128, 0.18);
    color: #9ca3af;
    text-transform: none;
  }

  .zoom-group {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .zoom-btn {
    min-width: 24px;
    height: 24px;
    padding: 0 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-tertiary);
    color: var(--text-secondary);
    border: 1px solid var(--border);
    border-radius: 4px;
    font-size: 0.75rem;
    cursor: pointer;
  }

  .zoom-btn:hover {
    color: var(--text-primary);
    border-color: var(--accent);
  }

  .zoom-btn.wide { min-width: 34px; }

  .zoom-label {
    font-size: 0.7rem;
    color: var(--text-tertiary);
    min-width: 38px;
    text-align: center;
  }
</style>
