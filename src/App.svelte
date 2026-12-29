<!--
  App.svelte - Root Component
  SmartPen-LogSeq Bridge Application
-->
<script>
  import { onMount, onDestroy } from 'svelte';

  // Layout components
  import Header from './components/layout/Header.svelte';
  import LeftPanel from './components/layout/LeftPanel.svelte';

  // Dialog components
  import BookSelectionDialog from './components/dialog/BookSelectionDialog.svelte';
  import BluetoothDevicePicker from './components/dialog/BluetoothDevicePicker.svelte';
  import PrintDialog from './components/dialog/PrintDialog.svelte';
  import RelinkDialog from './components/dialog/RelinkDialog.svelte';
  import TagBlockDialog from './components/tags/TagBlockDialog.svelte';
  import MakeSketchDialog from './components/dialog/MakeSketchDialog.svelte';
  import AddToSheetDialog from './components/sheets/AddToSheetDialog.svelte';
  import ShortcutsSheet from './components/layout/ShortcutsSheet.svelte';
  import DestinationSwitch from './components/layout/DestinationSwitch.svelte';
  import ConfirmHost from './components/dialog/ConfirmHost.svelte';
  import AppToast from './components/layout/AppToast.svelte';
  import ReviewRequestHost from './components/transcription/ReviewRequestHost.svelte';
  import { initMcpEdits } from '$stores/mcp-edits.js';
  import { openSheetId, flushSheets, sheetSave } from '$stores/sheets.js';
  import { panelWidths } from '$stores/panel-widths.js';

  // Canvas components
  import StrokeCanvas from './components/canvas/StrokeCanvas.svelte';

  // Book viewer
  import BookViewer from './components/viewer/BookViewer.svelte';
  import TimelineFeed from './components/viewer/TimelineFeed.svelte';
  import SheetsView from './components/sheets/SheetsView.svelte';
  import PaneToolbar from './components/layout/PaneToolbar.svelte';
  import SpreadToolbar from './components/viewer/SpreadToolbar.svelte';

  // Stores
  import { log } from '$stores';
  import { openBluetoothPicker, updateBluetoothDevices, closeBluetoothPicker } from '$stores/ui.js';
  import { dataRoot, setDataFolderStatus, getDataRoot } from '$stores/settings.js';
  import { graphRoot, setGraphFolderStatus, getGraphRoot } from '$stores/settings.js';
  import { unsavedChanges, viewerDirty, destination, navigateTo, readerSequence, readingList, readingLabel } from '$stores';
  import { openShortcuts } from '$stores/ui.js';
  import { isShortcutsKey, destinationKey } from '$lib/shortcuts.js';
  import { leftPanelCollapsed, toggleLeftPanel, openPanelSearch, panelSearch, libraryView, viewerSelection } from '$stores';
  import { frameFor, isPanelToggleKey, isSearchTabKey, modalOpen } from '$lib/left-panel.js';
  import { focusMode, focusParts, setFocusPart } from '$stores/focus-mode.js';
  import { refreshBackgrounds } from '$stores';
  import { isAvailable as folderIsAvailable } from '$lib/storage/local-store.js';
  import { scanLocalPages } from '$lib/storage/scan.js';
  import { loadVolumes } from '$stores/volumes.js';

  // Initialize pen SDK on mount
  import { initializePenSDK, disconnectAllPens } from '$lib/pen-sdk.js';

  // v2.0: Check data folder availability at boot. Returns true once the folder
  // is confirmed accessible, so the caller can preload the saved-pages metadata.
  async function checkDataFolder() {
    const root = getDataRoot();
    if (!root) {
      setDataFolderStatus(false, 'Folder: not set');
      return false;
    }
    try {
      const ok = await folderIsAvailable(root);
      if (ok) {
        const basename = root.split(/[\\/]/).pop() || root;
        setDataFolderStatus(true, `Folder: ${basename}`);
        log(`Data folder ready: ${root}`, 'success');
        return true;
      } else {
        setDataFolderStatus(false, 'Folder: missing');
        log(`Data folder not accessible: ${root}`, 'warning');
        return false;
      }
    } catch (err) {
      setDataFolderStatus(false, 'Folder: error');
      log(`Data folder check failed: ${err.message}`, 'warning');
      return false;
    }
  }

  // "Send to LogSeq": check the graph folder at boot so the status dot is
  // accurate before the user reaches for the export button.
  async function checkGraphFolder() {
    const root = getGraphRoot();
    if (!root) {
      setGraphFolderStatus(false, 'Graph: not set');
      return;
    }
    try {
      const ok = await folderIsAvailable(root);
      if (ok) {
        const basename = root.split(/[\\/]/).pop() || root;
        setGraphFolderStatus(true, `Graph: ${basename}`);
        log(`LogSeq graph folder ready: ${root}`, 'info');
      } else {
        setGraphFolderStatus(false, 'Graph: missing');
        log(`Graph folder not accessible: ${root}`, 'warning');
      }
    } catch (err) {
      setGraphFolderStatus(false, 'Graph: error');
      log(`Graph folder check failed: ${err.message}`, 'warning');
    }
  }

  // v2.0: Mirror unsaved-changes state to the Electron main process.
  // Main owns the close/quit confirmation now — a native, visible dialog driven
  // by the window 'close' event (see electron/main.cjs). A renderer beforeunload
  // returnValue does NOT show a prompt in Electron; it silently cancels the
  // close, which is exactly what made the window appear unable to close while
  // leaving the user no warning. Pushing the real dirty state here means the
  // warning appears only when there are genuinely unsaved strokes or transcript
  // edits (or a sheet whose save failed), and the close can never be silently blocked.
  $: if (typeof window !== 'undefined' && window.electronAPI?.setUnsavedState) {
    window.electronAPI.setUnsavedState($unsavedChanges || $viewerDirty || $sheetSave.state === 'failed');
  }

  // Release the BLE GATT link as the page is actually being torn down (reload,
  // window close). Fires only after a beforeunload prompt is confirmed, so it
  // never disconnects a pen the user decided to keep. Synchronous by design —
  // disconnectAllPens() calls gatt.disconnect() directly. Skipping this leaves
  // a stale GATT handle that blocks reconnection on Windows until a restart.
  function handlePageHide() {
    flushSheets(); // a reload: a sheet change still waiting for its save
    try {
      disconnectAllPens();
    } catch (e) {
      // best-effort during teardown
    }
  }

  // Book View instance + shared state bound from BookViewer, so the pane
  // toolbar's breadcrumb, View menu and the reader's shared controls can drive
  // Home, the content mode, Single/Spread, zoom and Go to page.
  let bookViewer;
  let bookViewerContentMode = 'inktext'; // the reader opens on Ink + text (v3.15.0)
  let bookViewerSpread = true;
  let bookViewerHasSelection = false;
  let bookViewerZoom = '';
  let bookViewerOpenBook = null;

  // The Timeline and Tasks use the full width: no left panel (but while the Search tab is open), no pane toolbar.
  $: frame = frameFor({ destination: $destination, view: $libraryView, pageOpen: !!$viewerSelection, search: $panelSearch.open, sheetOpen: $openSheetId !== null });

  // A left panel you dragged to a size (ui/Resizer.svelte), the Editor's apart from the reading views'.
  $: panelW = $panelWidths[$destination === 'editor' ? 'left-editor' : 'left-reading'];

  // Window keys the shell owns: Ctrl L and `[` fold the left panel to its rail and back (isPanelToggleKey keeps
  // it out of text fields and modifier chords), `?` opens the Keyboard shortcuts sheet and Ctrl 1 / 2 / 3 / 4
  // go to Library / Timeline / Editor / Sheets (v4.0.0, V4-24, lib/shortcuts.js). Ctrl Shift F opens the Search tab
  // outside the Editor, whose canvas handles it itself. All stand down under a modal.
  function handleGlobalKeydown(e) {
    if (modalOpen()) return;
    if (isPanelToggleKey(e) && frame.panel) {
      e.preventDefault();
      // Focus mode hides the left panel: there the keys show and hide its own Pages column.
      if ($focusMode) setFocusPart('pages', !$focusParts.pages);
      else toggleLeftPanel();
      return;
    }
    if ($destination !== 'editor' && isSearchTabKey(e)) {
      e.preventDefault();
      openPanelSearch();
      return;
    }
    if (isShortcutsKey(e)) {
      e.preventDefault();
      openShortcuts();
      return;
    }
    const dest = destinationKey(e);
    if (dest) {
      e.preventDefault();
      // As clicking the tab does: from an open sheet, to the list of sheets.
      if (dest === 'sheets' && $destination === 'sheets') openSheetId.set(null);
      // Through navigateTo, which asks before dropping unsaved transcript edits (may return a Promise).
      Promise.resolve(navigateTo(dest)).catch(() => {});
    }
  }

  let stopMcpEdits = () => {};

  onMount(() => {
    initializePenSDK();
    // Claude's transcript edits (v3.18.0): listen for them; the local endpoint
    // runs only while Settings → Data folder → "Allow Claude to edit" is on.
    stopMcpEdits = initMcpEdits();
    log('smartpen-bridge ready. Click "Connect" in the header to pair the pen.', 'info');

    // Kick off data-folder availability check (non-blocking). Once the folder is
    // confirmed ready, preload the saved-pages metadata so the Saved Pages tab and
    // Book View are populated the moment they open. The scan is metadata-only
    // (perf #3) — fast and low-residency — so there's no downside to doing it at
    // boot; scanLocalPages() coalesces with any tab-triggered scan.
    checkDataFolder().then((ready) => {
      if (ready) {
        // Volume routing first: it decides which book key incoming strokes get
        // stamped with, so it has to be loaded before the pen can deliver any.
        loadVolumes().then(() => scanLocalPages());
        // Which books have Neo page backgrounds cached (independent of the scan).
        refreshBackgrounds();
      }
    });
    // Same for the LogSeq graph publish target (non-blocking)
    checkGraphFolder();

    // Graceful pen teardown on a committed unload (reload / window close)
    window.addEventListener('pagehide', handlePageHide);

    // Set up Electron IPC listeners for Bluetooth device picker
    if (window.electronAPI) {
      // Open dialog when Bluetooth scanning starts
      window.electronAPI.onBluetoothScanStarted(() => {
        openBluetoothPicker();
      });

      // Update device list as devices are discovered
      window.electronAPI.onBluetoothDeviceFound((devices) => {
        updateBluetoothDevices(devices);
      });

      // Main process is quitting (close / Ctrl+Q / Windows log-off): release
      // the BLE GATT link, then tell main it's safe to finish quitting.
      window.electronAPI.onAppBeforeQuit(() => {
        try {
          disconnectAllPens();
        } catch (e) {
          // best-effort during shutdown
        }
        // Sheets save as they are changed: write what is waiting, then go (main's grace period still caps this).
        flushSheets().finally(() => window.electronAPI.notifyDisconnectComplete());
      });
    }
  });

  onDestroy(() => {
    stopMcpEdits();
    // Release any live BLE link as the app tears down.
    try {
      disconnectAllPens();
    } catch (e) {
      // best-effort
    }
    // Clean up IPC listeners
    if (window.electronAPI) {
      window.electronAPI.removeBluetoothListeners();
    }
    window.removeEventListener('pagehide', handlePageHide);
  });
</script>

<svelte:window on:keydown={handleGlobalKeydown} />

<!-- The in-app confirm (V4-02). Mounted first, so its Escape listener runs before any dialog's. -->
<ConfirmHost />

<!-- Full window width in every destination (v3.0.0): the Library, the Timeline
     and the Editor all use a big monitor, and switching between them no longer
     changes the frame's width. The canvas follows its pane (ResizeObserver). -->
<div class="app" class:focus-mode={$focusMode}>
  <Header>
    <!-- Primary navigation: the four destinations. navigateTo (stores/viewer.js)
         asks before dropping unsaved transcript edits, for this and every other
         route between them. -->
    <DestinationSwitch slot="nav" onHome={() => bookViewer?.goHome()} />
  </Header>
  
  <main class="main-grid" class:panel-collapsed={$leftPanelCollapsed} class:no-panel={!frame.panel} class:reading={$destination !== 'editor' && !$focusMode} class:editing={$destination === 'editor'}
    style:--panel-w={panelW ? `min(${panelW}px, 60vw)` : null}>
    {#if frame.panel}<LeftPanel />{/if}
    
    <!-- Right: Canvas or Book View -->
    <div class="canvas-section" data-popover-bounds>
      <!-- The Library, but not its Tasks view (frameFor): the Editor has its own canvas toolbar, the
           Timeline its View menu in its head. -->
      {#if frame.toolbar}
        <PaneToolbar
          contentMode={bookViewerContentMode}
          spread={bookViewerSpread}
          hasSelection={bookViewerHasSelection}
          openBook={bookViewerOpenBook}
          onHome={() => bookViewer?.goHome()}
          onNotebook={(book) => bookViewer?.openNotebook(book)}
          onSequence={() => bookViewer?.openSequenceOrigin()}
          onContent={(mode) => bookViewer?.setContentMode(mode)}
          onToggleSpread={() => bookViewer?.toggleSpread()}
        >
          <!-- An open page, or a notebook's page grid (Go to page only: no ink, no zoom). -->
          {#if bookViewerOpenBook != null}
            <SpreadToolbar
              zoomLabel={bookViewerHasSelection ? bookViewerZoom : ''}
              onZoom={(op) => bookViewer?.zoomAll(op)}
              onGoTo={(text) => bookViewer?.goToPage(text) ?? false}
              order={bookViewerHasSelection && $readerSequence ? $readingList.order : null}
              orderLabel={$readingLabel}
              onOrder={(order) => bookViewer?.setReadingOrder(order)}
            />
          {/if}
        </PaneToolbar>
      {/if}

      {#if $destination === 'timeline'}
        <TimelineFeed />
      {:else if $destination === 'library'}
        <BookViewer
          bind:this={bookViewer}
          bind:contentMode={bookViewerContentMode}
          bind:twoPageMode={bookViewerSpread}
          bind:hasSelection={bookViewerHasSelection}
          bind:zoomLabel={bookViewerZoom}
          bind:openBook={bookViewerOpenBook}
        />
      {:else if $destination === 'sheets'}
        <SheetsView />
      {:else}
        <StrokeCanvas />
      {/if}
    </div>
  </main>
  
  <!-- Dialogs -->
  <BookSelectionDialog />
  <BluetoothDevicePicker />
  <PrintDialog />
  <RelinkDialog />
  <TagBlockDialog />
  <MakeSketchDialog />
  <AddToSheetDialog />
  <ReviewRequestHost />
  <AppToast />
  <ShortcutsSheet />
</div>

<style>
  /* The window: the orange cover edge at the left, then the header and two flat panes side by side. */
  .app {
    display: flex;
    flex-direction: column;
    height: 100vh;
    padding-left: 6px;
  }
  .app::before {
    content: '';
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    width: 6px;
    background: var(--cover);
  }

  /* Focus mode: only the open pages (BookViewer), which stay mounted, so a draft survives going in and out. */
  .app.focus-mode { padding-left: 0; }
  .app.focus-mode::before { display: none; }
  .app.focus-mode > :global(.header),
  .app.focus-mode :global(.left-panel),
  .app.focus-mode :global(.pane-toolbar) { display: none; }
  .app.focus-mode .main-grid { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }

  .main-grid {
    display: grid;
    grid-template-columns: var(--panel-w, 450px) 1fr;
    grid-template-rows: minmax(0, 1fr);
    flex: 1;
    min-height: 0;
  }

  /* Rail width (LeftPanel). Two classes outrank the ≤1400 px rule below, so the
     rail stays 48 px at every window width. */
  .main-grid.panel-collapsed {
    grid-template-columns: 48px 1fr;
  }

  /* Beside reading, the panel is a list: narrower than the Editor's, and the pages get the room. */
  .main-grid.reading:not(.panel-collapsed):not(.no-panel) {
    grid-template-columns: var(--panel-w, 340px) 1fr;
  }

  /* Beside the canvas: the rail, or the rail and the open tab. */
  .main-grid.editing:not(.panel-collapsed) {
    grid-template-columns: var(--panel-w, 400px) 1fr;
    grid-template-rows: minmax(0, 1fr);
  }

  .main-grid.no-panel {
    grid-template-columns: minmax(0, 1fr);
  }

  .canvas-section {
    display: flex;
    flex-direction: column;
    min-height: 0;
    /* A grid item's minimum width is its content's min-content, and a nowrap
       flex row counts its scrolling child at full length even with `min-width: 0`
       on that child. The Editor's canvas toolbar therefore held the `1fr` column
       at ~960 px and widened the whole page at 1280. Letting the column shrink
       makes the toolbar scroll inside the pane, as StrokeCanvas intends. */
    min-width: 0;
  }

  /* Responsive adjustments */
  @media (max-width: 1400px) {
    .main-grid {
      grid-template-columns: var(--panel-w, 380px) 1fr;
    }
  }

  @media (max-width: 1000px) {
    .main-grid {
      grid-template-columns: 1fr;
      grid-template-rows: auto 1fr;
    }
  }

  /* Global button styles */
  :global(.btn) {
    padding: 8px 16px;
    border: 1.5px solid transparent;
    border-radius: var(--radius);
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  :global(.btn-primary) {
    background: var(--link);
    color: var(--paper);
  }

  :global(.btn-primary:hover:not(:disabled)) {
    background: var(--link-hover);
  }

  :global(.btn-secondary) {
    background: transparent;
    color: var(--link);
    border-color: var(--link);
  }

  :global(.btn-secondary:hover:not(:disabled)) {
    background: var(--select);
  }

  :global(.btn:disabled) {
    opacity: 0.5;
    cursor: not-allowed;
  }

  :global(.btn-success) {
    background: var(--success);
    color: var(--paper);
  }

  :global(.btn-success:hover:not(:disabled)) {
    background: var(--success-hover);
  }

  /* Global panel styles: flat, one ground; a rule is all that separates panes. */
  :global(.panel) {
    padding: 14px 16px;
  }

  :global(.panel-header) {
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--rule);
  }

  /* Global input styles */
  :global(.input-group) {
    margin-bottom: 15px;
  }

  :global(.input-group label) {
    display: block;
    font-size: 13px;
    margin-bottom: 5px;
    color: var(--text-soft);
  }

  :global(.input-group input) {
    width: 100%;
    padding: 8px 10px;
    border-radius: var(--radius);
    border: 1px solid var(--rule);
    background: var(--paper);
    color: var(--text);
    font-size: 14px;
  }

  :global(.input-group input:focus) {
    outline: none;
    border-color: var(--link);
  }
</style>
