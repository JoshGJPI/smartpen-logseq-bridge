// electron/preload.cjs
// Provides secure IPC bridge between Electron main process and Svelte renderer
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Bluetooth device picker
  onBluetoothScanStarted: (callback) => {
    ipcRenderer.on('bluetooth-scanning-started', callback);
  },
  onBluetoothDeviceFound: (callback) => {
    ipcRenderer.on('bluetooth-device-found', (_, devices) => callback(devices));
  },
  selectBluetoothDevice: (deviceId) => {
    ipcRenderer.send('bluetooth-device-selected', deviceId);
  },
  cancelBluetoothScan: () => {
    ipcRenderer.send('bluetooth-scan-cancelled');
  },
  notifyBluetoothConnectionComplete: () => {
    ipcRenderer.send('bluetooth-connection-complete');
  },
  // Remembered pen: arm before scanning ({deviceId, deviceName}, or null to
  // clear) so main connects to it without the picker; main reports which
  // device it handed to Chromium (picked by hand or automatically).
  setBluetoothAutoTarget: (target) => {
    ipcRenderer.send('bluetooth-set-auto-target', target);
  },
  onBluetoothPenChosen: (callback) => {
    ipcRenderer.on('bluetooth-pen-chosen', (_, device) => callback(device));
  },

  // Graceful shutdown: main asks the renderer to release the BLE GATT link
  // before the app quits (including on Windows log-off). The renderer must
  // reply with notifyDisconnectComplete() so main can finish quitting.
  onAppBeforeQuit: (callback) => {
    ipcRenderer.on('app-before-quit', callback);
  },
  notifyDisconnectComplete: () => {
    ipcRenderer.send('renderer-disconnect-complete');
  },

  // Mirror the renderer's "unsaved changes" state to main, so the close/quit
  // gate can show a real, visible confirmation dialog before discarding work.
  // (Electron does NOT surface a prompt from a beforeunload returnValue on its
  // own — it just silently cancels the close, which looked like "won't close".)
  setUnsavedState: (hasUnsaved) => {
    ipcRenderer.send('unsaved-state-changed', !!hasUnsaved);
  },

  // Cleanup listeners (call on component unmount)
  removeBluetoothListeners: () => {
    ipcRenderer.removeAllListeners('bluetooth-scanning-started');
    ipcRenderer.removeAllListeners('bluetooth-device-found');
    ipcRenderer.removeAllListeners('bluetooth-pen-chosen');
    ipcRenderer.removeAllListeners('app-before-quit');
  },

  // MyScript API proxy (routes through Node.js to preserve header casing)
  myscriptApiCall: (appKey, hmacKey, body) => {
    return ipcRenderer.invoke('myscript-api-call', { appKey, hmacKey, body });
  }
});

// ===== v2.0 Local Storage API =====
// Each call returns { ok, result } | { ok: false, error }.
// See docs/LOCAL-STORAGE-PIVOT-SPEC.md.
contextBridge.exposeInMainWorld('storageAPI', {
  pickFolder:       ()                       => ipcRenderer.invoke('storage:pickFolder'),
  isAvailable:      (root)                   => ipcRenderer.invoke('storage:isAvailable', root),
  openInExplorer:   (root)                   => ipcRenderer.invoke('storage:openInExplorer', root),
  listPages:        (root, opts)             => ipcRenderer.invoke('storage:listPages', root, opts),
  listNamedPages:   (root, pages)            => ipcRenderer.invoke('storage:listNamedPages', root, pages),
  getPage:          (root, book, page)       => ipcRenderer.invoke('storage:getPage', root, book, page),
  getPageText:      (root, book, page)       => ipcRenderer.invoke('storage:getPageText', root, book, page),
  savePage:         (root, book, page, doc)  => ipcRenderer.invoke('storage:savePage', root, book, page, doc),
  deletePage:       (root, book, page)       => ipcRenderer.invoke('storage:deletePage', root, book, page),
  // Capture-date index — per page, a {day: strokeCount} histogram (main.cjs buildTimeline)
  getTimeline:      (root, options)          => ipcRenderer.invoke('storage:getTimeline', root, options),
  getAliases:       (root)                   => ipcRenderer.invoke('storage:getAliases', root),
  setAlias:         (root, book, alias)      => ipcRenderer.invoke('storage:setAlias', root, book, alias),
  removeAlias:      (root, book)             => ipcRenderer.invoke('storage:removeAlias', root, book),
  // Notebook types — "Work", "Personal", … per book key, pages/_book-types.json
  getBookTypes:     (root)                   => ipcRenderer.invoke('storage:getBookTypes', root),
  setBookType:      (root, book, type)       => ipcRenderer.invoke('storage:setBookType', root, book, type),
  // Planners — the dated notebooks and where their pages start, pages/_planners.json
  getPlanners:      (root)                   => ipcRenderer.invoke('storage:getPlanners', root),
  setPlanner:       (root, book, planner)    => ipcRenderer.invoke('storage:setPlanner', root, book, planner),

  // Volumes — which volume new strokes route to, per NCode book
  getVolumes:       (root)                       => ipcRenderer.invoke('storage:getVolumes', root),
  setActiveVolume:  (root, ncodeBook, volume)    => ipcRenderer.invoke('storage:setActiveVolume', root, ncodeBook, volume),

  // Page orientation — display rotation per page, pages/_orientation.json
  getOrientation:   (root)                       => ipcRenderer.invoke('storage:getOrientation', root),
  setOrientation:   (root, book, page, rotation) => ipcRenderer.invoke('storage:setOrientation', root, book, page, rotation),

  // Page tags — keywords and project numbers per page, pages/_tags.json
  getTags:          (root)                       => ipcRenderer.invoke('storage:getTags', root),
  patchTags:        (root, patch)                => ipcRenderer.invoke('storage:patchTags', root, patch),
  // Retimed strokes — pen ids moved by a retime, pages/_retimed.json
  getRetimed:       (root)                       => ipcRenderer.invoke('storage:getRetimed', root),
  recordRetimes:    (root, entries)              => ipcRenderer.invoke('storage:recordRetimes', root, entries),

  // Page backgrounds — Neo's printed pages, cached under pages/_backgrounds/ (read-only)
  listBackgrounds:       (root)               => ipcRenderer.invoke('storage:listBackgrounds', root),
  getBackgroundManifest: (root, book)         => ipcRenderer.invoke('storage:getBackgroundManifest', root, book),
  getBackgroundImage:    (root, book, page)   => ipcRenderer.invoke('storage:getBackgroundImage', root, book, page),

  // "Export to graph" — publish curated strokes into a LogSeq graph folder
  readGraphIndex:   (graphRoot)                                    => ipcRenderer.invoke('storage:readGraphIndex', graphRoot),
  readGraphAsset:   (graphRoot, book, pageId)                      => ipcRenderer.invoke('storage:readGraphAsset', graphRoot, book, pageId),
  publishToGraph:   (graphRoot, book, pageId, assetText, indexText) => ipcRenderer.invoke('storage:publishToGraph', graphRoot, book, pageId, assetText, indexText),
});

// ===== Claude's transcript edits (v3.18.0) =====
// The MCP server posts an edit to main's localhost endpoint (on only while the
// setting is on); main hands it here and waits for replyEdit().
contextBridge.exposeInMainWorld('mcpAPI', {
  setEnabled: (on) => ipcRenderer.invoke('mcp:setEnabled', !!on),
  /** handler({ reqId, payload }); registering it tells main the renderer is listening */
  onEdit: (handler) => {
    ipcRenderer.removeAllListeners('mcp:edit');
    ipcRenderer.on('mcp:edit', (_, msg) => handler(msg));
    ipcRenderer.send('mcp:ready');
  },
  replyEdit: (reqId, result) => ipcRenderer.send('mcp:edit-result', { reqId, result }),
  editLog: (action, book, page, payload) => ipcRenderer.invoke('mcp:editLog', action, book, page, payload),
});

// Relink old transcripts (v3.21.0): MyScript runs cached in <userData>/relink-cache/.
contextBridge.exposeInMainWorld('relinkAPI', {
  cache: (action, book, page, entry) => ipcRenderer.invoke('relink:cache', action, book, page, entry),
});

// Sheets: ink laid out for large prints, <dataRoot>/sheets/<id>.json, as text both ways.
contextBridge.exposeInMainWorld('sheetsAPI', {
  list:  (root)                 => ipcRenderer.invoke('sheets:list', root),
  read:  (root, id)             => ipcRenderer.invoke('sheets:read', root, id),
  save:  (root, id, text, opts) => ipcRenderer.invoke('sheets:save', root, id, text, opts),
  trash: (root, id)             => ipcRenderer.invoke('sheets:trash', root, id),
  // One's own handwritten letters, <dataRoot>/lettering/letters.json.
  readLetters: (root)       => ipcRenderer.invoke('letters:read', root),
  saveLetters: (root, text) => ipcRenderer.invoke('letters:save', root, text),
  // A PNG or SVG of a sheet: ask where to save it, then write its bytes there.
  pickPicture:  (kind, suggestedName) => ipcRenderer.invoke('sheets:pickPicture', kind, suggestedName),
  writePicture: (bytes)               => ipcRenderer.invoke('sheets:writePicture', bytes),
});

// Print to PDF or a printer: main asks where to save, renders the document in a hidden
// window and writes the PDF. Returns { ok, result: { path, bytes } | { canceled } }.
contextBridge.exposeInMainWorld('printAPI', {
  savePdf: (html, suggestedName, open) => ipcRenderer.invoke('print:savePdf', html, suggestedName, !!open),
  // Show the PDF saved last in Explorer (the Save PDF toast's Open folder).
  showSavedPdf: () => ipcRenderer.invoke('print:showSavedPdf'),
  // Print through the Windows print dialog. Returns { ok, result: { printed, reason } }.
  toPrinter: (html, sheet) => ipcRenderer.invoke('print:toPrinter', html, sheet),
  // The PDF Save PDF would write, as bytes, for the dialog's preview.
  previewPdf: (html) => ipcRenderer.invoke('print:previewPdf', html),
});
