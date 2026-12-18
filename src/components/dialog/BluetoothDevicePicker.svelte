<!--
  BluetoothDevicePicker.svelte - the app's own Bluetooth device picker (Electron main forwards
  `select-bluetooth-device` here instead of a native dialog). On the dialog shell since v4.0.0
  (V4-14); the raw device id is in the row's tooltip only (ED-07). While connecting, Cancel reads
  "Stop connecting" and, like ✕ and Escape, aborts the attempt (lib/pen-sdk.js cancelPenConnect:
  the GATT connect is dropped and a late success released); the backdrop still waits.
-->
<script>
  import { bluetoothPicker, closeBluetoothPicker, setBluetoothStatus } from '$stores/ui.js';
  import { penConnected } from '$stores/pen.js';
  import Dialog from './Dialog.svelte';
  import { cancelPenConnect } from '$lib/pen-sdk.js';

  $: ({ isOpen, devices, status, error } = $bluetoothPicker);

  let selectedDeviceId = null;

  // A successful connection closes the picker after a moment.
  $: if ($penConnected && isOpen && status === 'connecting') {
    setBluetoothStatus('connected');
    setTimeout(() => handleClose(true), 1000);
  }

  $: connecting = status === 'connecting';
  $: title = status === 'connected' ? 'Connected' : connecting ? 'Connecting…' : 'Connect smartpen';
  $: selectedDeviceName = devices.find((d) => d.deviceId === selectedDeviceId)?.deviceName || 'the pen';

  function handleConnect() {
    if (!selectedDeviceId) return;
    setBluetoothStatus('connecting');
    window.electronAPI?.selectBluetoothDevice(selectedDeviceId);
  }

  function handleCancel() {
    if (connecting) cancelPenConnect();
    window.electronAPI?.cancelBluetoothScan();
    handleClose(false);
  }

  function handleClose(success = false) {
    // Tell main the connection flow is complete.
    if (success) window.electronAPI?.notifyBluetoothConnectionComplete();
    closeBluetoothPicker();
    selectedDeviceId = null;
  }
</script>

{#if isOpen}
  <Dialog {title} width="450px" dirty={connecting} on:close={handleCancel}>
    {#if status === 'scanning'}
      <div class="status">
        <div class="spinner"></div>
        <p class="status-text">Scanning for Bluetooth devices…</p>
        <p class="hint">Make sure your pen is awake (tap on paper or press its button).</p>
      </div>
    {/if}

    {#if devices.length > 0 && status !== 'connected'}
      <p class="list-label">Available devices ({devices.length})</p>
      <div class="devices">
        {#each devices as device (device.deviceId)}
          <label class="device" class:selected={selectedDeviceId === device.deviceId} class:disabled={connecting}
            title={device.deviceId}>
            <input type="radio" name="bluetooth-device" value={device.deviceId}
              checked={selectedDeviceId === device.deviceId} disabled={connecting}
              on:change={() => (selectedDeviceId = device.deviceId)} />
            <svg class="bt" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M6.5 6.5l11 11L12 23V1l5.5 5.5-11 11"/>
            </svg>
            <span class="device-name">{device.deviceName}</span>
          </label>
        {/each}
      </div>
    {/if}

    {#if connecting}
      <div class="status">
        <div class="spinner"></div>
        <p class="status-text">Connecting to {selectedDeviceName}…</p>
        <p class="hint">This can take up to 45 seconds.</p>
      </div>
    {:else if status === 'connected'}
      <div class="status">
        <p class="status-text ok">✓ Connected</p>
      </div>
    {:else if status === 'error'}
      <p class="err" role="alert">{error || 'Connection failed'}</p>
    {/if}

    <svelte:fragment slot="footer">
      {#if status !== 'connected'}
        <button class="dlg-btn" on:click={handleCancel}>{connecting ? 'Stop connecting' : 'Cancel'}</button>
        <button class="dlg-btn primary" on:click={handleConnect} disabled={!selectedDeviceId || connecting}>
          {connecting ? 'Connecting…' : 'Connect'}
        </button>
      {/if}
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .status { display: flex; flex-direction: column; align-items: center; padding: 16px 0; text-align: center; }
  .spinner {
    width: 32px; height: 32px; margin-bottom: 12px;
    border: 3px solid var(--border); border-top-color: var(--accent); border-radius: 50%;
    animation: spin 1s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .status-text { margin: 0 0 6px; font-size: 14px; font-weight: 500; }
  .status-text.ok { color: var(--success); }
  .hint { margin: 0; font-size: 12px; color: var(--text-secondary); }
  .err { margin: 8px 0 0; color: var(--error); }
  .list-label { margin: 0 0 8px; font-size: 12px; color: var(--text-secondary); }
  .devices { display: flex; flex-direction: column; gap: 6px; }
  .device {
    display: flex; align-items: center; gap: 10px; padding: 10px 12px; cursor: pointer;
    border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-tertiary);
  }
  .device:hover:not(.disabled), .device.selected { border-color: var(--accent); }
  .device.disabled { opacity: 0.6; cursor: not-allowed; }
  .device input { accent-color: var(--accent); flex-shrink: 0; }
  .bt { color: var(--accent); flex-shrink: 0; }
  .device-name { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
