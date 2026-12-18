<!--
  PenSettings.svelte: Settings → Pen (moved out of SettingsDropdown in v4.0.0, V4-16). Connect straight
  to the last pen (skips the Bluetooth picker, main's select-bluetooth-device handler) and Forget it;
  and where live ink shows when you write with the Timeline open (docs/TIMELINE-LIVE-PEN-SPEC.md).
-->
<script>
  import { autoPickPen, rememberedPen } from '$stores';
  import { livePenWindow } from '$stores/settings.js';

  $: penName = $rememberedPen?.deviceName || ($rememberedPen?.deviceId ? 'a pen' : '');
</script>

<label class="check">
  <input type="checkbox" bind:checked={$autoPickPen} />
  Connect straight to my last pen
</label>
<p class="hint">
  {#if penName}
    Turn the pen on, then click Connect: {penName} is picked automatically.
    If it isn't found within a few seconds, the picker opens.
  {:else}
    Connect once from the picker and the app will remember that pen.
  {/if}
</p>
{#if $rememberedPen}
  <button type="button" class="s-btn" on:click={() => ($rememberedPen = null)}>Forget {penName || 'remembered pen'}</button>
{/if}

<fieldset class="where">
  <legend>When the pen writes on the Timeline</legend>
  <label class="check"><input type="radio" name="live-pen" value={true} bind:group={$livePenWindow} /> Show it here, in a window at the end of today</label>
  <label class="check"><input type="radio" name="live-pen" value={false} bind:group={$livePenWindow} /> Switch to the Editor</label>
</fieldset>
<p class="hint">The window shows only while a connected pen is writing. Written from the Library, and for an import from the pen, the Editor always comes up.</p>

<style>
  .check { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; cursor: pointer; }
  .where { margin: 18px 0 0; padding: 0; border: none; }
  .where legend { padding: 0; margin-bottom: 6px; font-size: 0.85rem; font-weight: 600; }
  .where .check { margin-top: 5px; }
  .hint { margin: 8px 0 12px; font-size: 0.78rem; line-height: 1.45; color: var(--text-secondary); }
  .s-btn {
    padding: 7px 14px; border-radius: var(--radius); font: inherit; font-size: 0.85rem; cursor: pointer;
    background: var(--bg-tertiary); color: var(--text-primary); border: 1px solid var(--border);
  }
  .s-btn:hover { background: var(--border); }
</style>
