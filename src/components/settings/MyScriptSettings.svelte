<!--
  MyScriptSettings.svelte — the handwriting-recognition keys (MyScript Cloud),
  with Show keys and Test. Moved out of SettingsDropdown in v3.14.0, where it
  now sits under "Handwriting recognition", folded once the keys are set.
  The keys are never logged, not even in part. v4.0.0 (V4-15): Test keys shows its result on a line
  under the button ("✓ Keys work (MyScript answered in 0.4 s)"), not only in the Activity log.
-->
<script>
  import { myscriptAppKey, myscriptHmacKey, hasMyScriptCredentials, getMyScriptCredentials, log } from '$stores';
  import { testMyScriptCredentials } from '$lib/myscript-api.js';
  import { myscriptMessage, describeMyScriptFailure } from '$lib/myscript-errors.js';
  import { noteMyScriptRequest, clearMyScriptFailure } from '$stores/myscript-status.js';
  import { keysResultLine } from '$lib/settings-results.js';

  let showKeys = false;
  let isTesting = false;
  /** `{ ok, text }` after a test; cleared when a key is changed. */
  let result = null;
  let testedWith = '';

  $: if (result && testedWith !== `${$myscriptAppKey}|${$myscriptHmacKey}`) result = null;

  async function test() {
    if (!$hasMyScriptCredentials) {
      log('Please enter MyScript API credentials', 'warning');
      return;
    }
    isTesting = true;
    result = null;
    const t0 = performance.now();
    try {
      const { appKey, hmacKey } = getMyScriptCredentials();
      noteMyScriptRequest();
      const res = await testMyScriptCredentials(appKey, hmacKey);
      result = keysResultLine(res, performance.now() - t0);
      if (res.success) {
        clearMyScriptFailure();
        log('MyScript keys work', 'success');
      } else {
        // Plain words (V4-10); a missing status means MyScript wasn't reached.
        log(`MyScript test failed: ${myscriptMessage(res.status ?? 0)}`, 'error');
      }
    } catch (error) {
      const why = describeMyScriptFailure(error);
      result = keysResultLine({ error: why }, performance.now() - t0);
      log(`MyScript test failed: ${why}`, 'error');
    } finally {
      testedWith = `${$myscriptAppKey}|${$myscriptHmacKey}`;
      isTesting = false;
    }
  }
</script>

<div class="input-group">
  <label for="myscriptAppKey">Application Key</label>
  {#if showKeys}
    <input type="text" id="myscriptAppKey" bind:value={$myscriptAppKey} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
  {:else}
    <input type="password" id="myscriptAppKey" bind:value={$myscriptAppKey} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
  {/if}
</div>

<div class="input-group">
  <label for="myscriptHmacKey">HMAC Key</label>
  {#if showKeys}
    <input type="text" id="myscriptHmacKey" bind:value={$myscriptHmacKey} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
  {:else}
    <input type="password" id="myscriptHmacKey" bind:value={$myscriptHmacKey} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
  {/if}
</div>

<label class="show-keys">
  <input type="checkbox" bind:checked={showKeys} />
  Show keys
</label>

<button class="btn" on:click={test} disabled={isTesting || !$hasMyScriptCredentials}>
  {isTesting ? 'Testing…' : 'Test keys'}
</button>
{#if result}
  <p class="result" class:bad={!result.ok} role="status">{result.text}</p>
{/if}

<p class="help-text">
  <a href="https://developer.myscript.com/" target="_blank" rel="noopener">
    Get MyScript API keys (free: 2,000 requests/month)
  </a>
</p>

<style>
  .input-group { margin-bottom: 15px; }
  .input-group label { display: block; font-size: 0.85rem; margin-bottom: 5px; color: var(--text-secondary); }
  .input-group input {
    width: 100%;
    padding: 10px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--paper);
    color: var(--text-primary);
    font-size: 0.875rem;
  }
  .input-group input:focus { outline: none; border-color: var(--accent); }
  .show-keys {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.8rem;
    color: var(--text-secondary);
    cursor: pointer;
    margin-bottom: 12px;
  }
  .show-keys input { width: auto; }
  .btn {
    width: 100%;
    padding: 10px 16px;
    border-radius: var(--radius);
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    background: var(--bg-tertiary);
    color: var(--text-primary);
    border: 1px solid var(--border);
  }
  .btn:hover:not(:disabled) { background: var(--border); }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .result { margin: 6px 0 0; font-size: 0.8rem; color: var(--success); text-align: center; }
  .result.bad { color: var(--error); }
  .help-text { font-size: 0.75rem; color: var(--text-secondary); text-align: center; margin-top: 10px; }
  .help-text a { color: var(--accent); text-decoration: none; }
  .help-text a:hover { text-decoration: underline; }
</style>
