<!--
  PenConnect.svelte - the pen chip while no pen is connected (split out of PenChip in v4.0.0):
  "Pen: not connected [Connect]", or after a failed attempt "Couldn't connect · pen asleep? [Try again]"
  (V4-15), the reason read from connectPen()'s error by lib/pen-connect.js. A cancelled picker says
  nothing. The Activity Log keeps the full message; the tooltip carries the hint.
-->
<script>
  import { log } from '$stores';
  import { connectPen } from '$lib/pen-sdk.js';
  import { connectFailure } from '$lib/pen-connect.js';

  let isConnecting = false;
  /** The last attempt's failure, or null. */
  let failure = null;

  async function handleConnect() {
    isConnecting = true;
    failure = null;
    try {
      await connectPen();
    } catch (error) {
      log(`Connection failed: ${error.message}`, 'error');
      failure = connectFailure(error);
    } finally {
      isConnecting = false;
    }
  }
</script>

<span class="dot" aria-hidden="true"></span>
{#if failure && !isConnecting}
  <span class="label failed" title={failure.hint} role="status">{failure.text}</span>
{:else}
  <span class="label muted">Pen: not connected</span>
{/if}
<button
  class="chip-action connect"
  on:click={handleConnect}
  disabled={isConnecting}
  title={failure && !isConnecting ? failure.hint : 'Connect the smartpen via Bluetooth'}
>{isConnecting ? 'Connecting…' : failure ? 'Try again' : 'Connect'}</button>

<style>
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-secondary);
    flex-shrink: 0;
  }
  .label.muted { color: var(--text-secondary); }
  .label.failed { color: var(--warning); }
  /* Connect is the one coloured thing in the header, so the eye finds it when it is needed. */
  .chip-action {
    border: none;
    font-size: 0.8125rem;
    font-weight: 500;
    padding: 3px 9px;
    border-radius: var(--radius);
    cursor: pointer;
    background: none;
    color: var(--link);
  }
  .chip-action:hover:not(:disabled) { background: var(--hover); color: var(--link-hover); }
  .chip-action:disabled { opacity: 0.6; cursor: wait; }
</style>
