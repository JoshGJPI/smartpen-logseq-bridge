<!--
  RemoveSketchPrompt.svelte — what Remove sketch asks (v3.24.0): the line goes,
  its strokes are never deleted, and its ink follows the same choice as a deleted
  line's (DeletedInkChoice): Not text (the default: the drawing is never sent to
  MyScript) or Transcribe it again next time (only unlinked). Owns no state.
-->
<script>
  import { onMount } from 'svelte';
  import { INK_TEXTLESS } from '$lib/deleted-ink.js';
  import { plural } from '$lib/plural.js';
  import DeletedInkChoice from '../dialog/DeletedInkChoice.svelte';

  export let label = '';
  /** Strokes linked to the sketch, or null. */
  export let count = null;
  /** (ink: 'textless' | 'retry') => void */
  export let onConfirm = () => {};
  export let onCancel = () => {};

  let ink = INK_TEXTLESS;
  let firstBtn;
  onMount(() => firstBtn?.focus());

  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    onCancel();
  }
</script>

<svelte:window on:keydown|capture={onKey} />

<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
<div class="rsp-backdrop" on:click|self={onCancel}>
  <div class="rsp" role="alertdialog" aria-modal="true" aria-label="Remove sketch">
    <p class="rsp-title">Remove the sketch “{label}”?</p>
    <!-- TR-06: say what the default does, not only that nothing is deleted. -->
    <p class="rsp-sub">The line goes from the transcript. Its {count ?? ''} {plural(count || 0, 'stroke')} stay on the page{ink === INK_TEXTLESS
      ? ' as Not text: never sent to MyScript, so the drawing won’t come back as text.'
      : ', unlinked: the next Transcribe sends them again.'}</p>
    <div class="rsp-ink"><DeletedInkChoice bind:value={ink} count={1} noun="the sketch" /></div>
    <div class="rsp-actions">
      <button class="rsp-btn" on:click={onCancel}>Cancel</button>
      <button class="rsp-btn danger" bind:this={firstBtn} on:click={() => onConfirm(ink)}>Remove sketch</button>
    </div>
  </div>
</div>

<style>
  .rsp-backdrop { position: fixed; inset: 0; z-index: 10050; display: flex; align-items: center; justify-content: center; background: var(--scrim); }
  .rsp {
    width: min(440px, 92vw); padding: 16px 18px; border-radius: 0; background: var(--bg-primary);
    color: var(--text-primary); border: 1px solid var(--border); box-shadow: var(--shadow-dialog);
  }
  .rsp-title { margin: 0 0 6px; font-weight: 600; }
  .rsp-sub { margin: 0 0 10px; font-size: 13px; color: var(--text-secondary); }
  .rsp-ink { margin-bottom: 12px; padding: 6px 8px; background: var(--attention-fill); border: 1px solid color-mix(in srgb, var(--attention) 35%, transparent); border-radius: var(--radius); color: var(--text-soft); }
  .rsp-actions { display: flex; justify-content: flex-end; gap: 8px; }
  .rsp-btn { padding: 6px 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-tertiary); color: inherit; font: inherit; cursor: pointer; }
  .rsp-btn.danger { background: var(--destructive); border-color: var(--destructive); color: var(--paper); }
  .rsp-btn.danger:hover { background: var(--destructive-hover); border-color: var(--destructive-hover); }
</style>
