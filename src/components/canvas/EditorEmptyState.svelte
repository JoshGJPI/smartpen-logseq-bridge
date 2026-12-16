<!--
  EditorEmptyState.svelte — what the Editor shows over an empty canvas (v3.14.0).

  The tool rows are hidden while nothing is loaded (StrokeCanvas), so this is
  the one thing on screen: the ways ink gets onto the canvas, as buttons.
  Live ink replaces it with the first stroke.
-->
<script>
  import { navigateTo, revealLeftPanel, penConnected, log } from '$stores';
  import { connectPen } from '$lib/pen-sdk.js';

  let connecting = false;

  async function connect() {
    connecting = true;
    try {
      await connectPen();
    } catch (error) {
      log(`Connection failed: ${error.message}`, 'error');
    } finally {
      connecting = false;
    }
  }
</script>

<div class="ees" role="note">
  <h3>Nothing on the canvas</h3>
  <p>{$penConnected ? 'Write with the pen, or open saved pages.' : 'Connect the pen and write, or open saved pages.'}</p>
  <div class="acts">
    <button type="button" class="primary" on:click={() => navigateTo('timeline')}
      title="Pick a session, day or range on the Timeline and load it here">Load a day from the Timeline</button>
    <button type="button" on:click={() => revealLeftPanel('saved-pages')}
      title="Choose saved pages to open here (left panel, Pages)">Open pages in Editor…</button>
    {#if !$penConnected}
      <button type="button" on:click={connect} disabled={connecting}>{connecting ? 'Connecting…' : 'Connect pen'}</button>
    {/if}
  </div>
  <p class="hint">In the Library, a page's ··· menu (Open in Editor) opens it here too.</p>
</div>

<style>
  .ees {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    text-align: center;
    color: var(--text-soft);
    pointer-events: none;
  }
  h3 { margin: 0; font-size: 17px; font-weight: 600; color: var(--text); }
  p { margin: 0; font-size: 13px; }
  .hint { margin-top: 6px; font-size: 12px; color: var(--text-soft); }
  .acts { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 10px; pointer-events: auto; }
  button {
    padding: 6px 14px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text);
    font-size: 13px;
    cursor: pointer;
  }
  button:hover:not(:disabled) { border-color: var(--link); color: var(--link); }
  button:disabled { opacity: 0.6; cursor: default; }
  button.primary { background: var(--link); border-color: var(--link); color: var(--paper); }
  button.primary:hover { background: var(--link-hover); color: var(--paper); }
</style>
