<!--
  PenSettings.svelte: Settings → Pen (moved out of SettingsDropdown in v4.0.0, V4-16). Connect straight
  to the last pen (skips the Bluetooth picker, main's select-bluetooth-device handler) and Forget it.
-->
<script>
  import { autoPickPen, rememberedPen } from '$stores';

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

<style>
  .check { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; cursor: pointer; }
  .hint { margin: 8px 0 12px; font-size: 0.78rem; line-height: 1.45; color: var(--text-secondary); }
  .s-btn {
    padding: 7px 14px; border-radius: 6px; font: inherit; font-size: 0.85rem; cursor: pointer;
    background: var(--bg-tertiary); color: var(--text-primary); border: 1px solid var(--border);
  }
  .s-btn:hover { background: var(--border); }
</style>
