// electron/main.cjs
const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const fs = require('fs');
const fsp = fs.promises;
const { profileName, profileUserDataDir, profileTitle } = require('./profile.cjs');
const tagsSidecar = require('./tags-sidecar.cjs');
const bookTypesSidecar = require('./book-types-sidecar.cjs');
const plannersSidecar = require('./planners-sidecar.cjs');
const retimedSidecar = require('./retimed-sidecar.cjs');
const penMatch = require('./pen-match.cjs');
const pageStore = require('./page-store.cjs');
const { buildTaskSummary, buildSketchSummary, lineScanText } = require('./task-summary.cjs');
const { pageLinked } = require('./ink-trust.cjs');
const { buildLineDays } = require('./line-days.cjs');
const mcpEndpoint = require('./mcp-endpoint.cjs');
const mcpEditLog = require('./mcp-edit-log.cjs');
const relinkCache = require('./relink-cache.cjs');
const timelinePages = require('./timeline-pages.cjs');
const scanCache = require('./scan-cache.cjs');
const sheetStore = require('./sheet-store.cjs');
const letterStore = require('./letter-store.cjs');

const {
  parseBookKey, requireBookKey, requirePageId, pagesDir, writeFileAtomic, createLock, readSidecarJson,
  walkPageFiles, readPageDoc, writePageDoc, deletePageDoc,
} = pageStore;

// A test build's own profile (SMARTPEN_PROFILE, electron/profile.cjs): before the single-instance lock and before
// anything reads userData, so its settings, lock, endpoint file and caches never touch the normal ones.
const PROFILE = profileName(process.env);
if (PROFILE) {
  const dir = profileUserDataDir(app.getPath('userData'), PROFILE);
  fs.mkdirSync(dir, { recursive: true });
  app.setPath('userData', dir);
  app.setPath('sessionData', dir);
}

// Must be set before 'ready' so Windows links the running process to the
// installed shortcut and shows the correct taskbar icon (rather than grouping
// the app under a generic electron.exe entry).
if (process.platform === 'win32') {
  app.setAppUserModelId(`com.jpi.smartpen-logseq-bridge${PROFILE ? `.${PROFILE}` : ''}`);
}

let mainWindow;

// ===== Close / quit gate state =====
// rendererUnsaved mirrors the renderer's unsaved-changes flag (synced over IPC),
// so the close gate can show a visible warning before discarding work.
// isQuitting latches once the user has confirmed (or there was nothing to
// confirm) so the gate's second pass lets the window close.
let rendererUnsaved = false;
let isQuitting = false;

// ===== Bluetooth State =====
let isBluetoothDialogOpen = false;
let bluetoothCallback = null;
let discoveredDevices = [];

// Remembered pen to connect to without the picker (set by the renderer just
// before it scans). If it hasn't turned up after AUTO_PICK_WAIT_MS the picker
// opens as usual, so a pen that is off or renamed is never a dead end.
const AUTO_PICK_WAIT_MS = 5000;
let autoPickTarget = null;
let autoPickTimer = null;

function clearAutoPick() {
  autoPickTarget = null;
  if (autoPickTimer) {
    clearTimeout(autoPickTimer);
    autoPickTimer = null;
  }
}

/** Show the picker with whatever the scan has found so far. */
function openBluetoothPicker() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('bluetooth-device-found', discoveredDevices);
  if (!isBluetoothDialogOpen) {
    isBluetoothDialogOpen = true;
    mainWindow.webContents.send('bluetooth-scanning-started');
  }
}

function createWindow() {
  isQuitting = false; // fresh window starts in the "not quitting" state
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1200,
    minHeight: 800,
    icon: path.join(__dirname, '..', 'public', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      nodeIntegration: false,  // Security
      contextIsolation: true,  // Security
      enableRemoteModule: false, // Security
      webSecurity: true,
      // Enable Web Bluetooth API
      enableBlinkFeatures: 'WebBluetooth',
      // Preload script for IPC bridge
      preload: path.join(__dirname, 'preload.cjs')
    },
    backgroundColor: '#E8DDC7', // the default theme's page (src/lib/theme.js, Oat)
    show: false
  });

  // Development: Load from Vite dev server (vite-plugin-electron sets VITE_DEV_SERVER_URL)
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    if (!PROFILE) mainWindow.webContents.openDevTools(); // a profile is for using the app, not debugging it
  }
  // Production: Load built files
  else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  if (PROFILE) {
    mainWindow.on('page-title-updated', (event, title) => {
      event.preventDefault();
      mainWindow.setTitle(profileTitle(title, PROFILE));
    });
  }

  // Show when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Claude's transcript edits (mcp-endpoint): the renderer says when it is
  // listening; a reload or a crash means it no longer is.
  mainWindow.webContents.on('did-start-loading', () => mcpForwarder.setReady(false));
  mainWindow.webContents.on('render-process-gone', () => mcpForwarder.setReady(false));

  mainWindow.on('closed', () => {
    mcpForwarder.setReady(false);
    mainWindow = null;
  });

  // ===== Close / quit gate =====
  // The single place that decides whether the window may close. Fires for the X
  // button directly, and for Ctrl+Q / menu Exit / Windows log-off via
  // before-quit → mainWindow.close(). We drive shutdown ourselves so we can
  // (1) show a real, visible unsaved-changes warning — Electron does NOT show a
  // prompt for a renderer beforeunload returnValue, it just silently cancels the
  // close — and (2) guarantee teardown even if the renderer is unresponsive:
  // mainWindow.destroy() force-closes without waiting on a (possibly pegged)
  // renderer, so the app can never get stuck open requiring Task Manager.
  mainWindow.on('close', (event) => {
    // Already closing (a double-click on ✕): wait for the renderer's last sheet save. destroy() below ends it either way.
    if (isQuitting) {
      event.preventDefault();
      return;
    }

    event.preventDefault();
    if (!confirmDiscardUnsaved()) return; // user chose to stay

    isQuitting = true;

    // Ask the renderer to release the BLE GATT link (synchronous on its side).
    // A clean release is what stops the Windows Bluetooth stack from caching a
    // stale handle that blocks reconnection until a reboot.
    try {
      if (mainWindow && !mainWindow.webContents.isDestroyed()) {
        mainWindow.webContents.send('app-before-quit');
      }
    } catch (_) {
      // best-effort during teardown
    }

    // Destroy as soon as the renderer acks (renderer-disconnect-complete), or
    // unconditionally after a short grace period. Terminal either way, so a hung
    // or memory-pegged renderer can never trap the window open.
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
    }, 1200);
  });

  // ===== Web Bluetooth Device Selection (IPC-based) =====
  // Sends device info to renderer for custom Svelte dialog instead of native dialogs

  mainWindow.webContents.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault(); // Prevent auto-selection of first device

    // Store callback for later use
    bluetoothCallback = callback;

    // Merge new devices with existing (avoid duplicates by deviceId)
    devices.forEach(device => {
      const existingIndex = discoveredDevices.findIndex(d => d.deviceId === device.deviceId);
      if (existingIndex === -1) {
        discoveredDevices.push({
          deviceId: device.deviceId,
          deviceName: device.deviceName || 'Unknown Device'
        });
      }
    });

    // A remembered pen is in range: connect to it, no picker.
    if (autoPickTarget) {
      const pickedId = penMatch.pickRememberedDevice(discoveredDevices, autoPickTarget);
      if (pickedId) {
        const picked = discoveredDevices.find(d => d.deviceId === pickedId);
        bluetoothCallback = null;
        clearAutoPick();
        mainWindow.webContents.send('bluetooth-pen-chosen', picked);
        callback(pickedId);
        resetBluetoothState();
        return;
      }
      return; // keep scanning quietly until the fallback timer opens the picker
    }

    // Send updated device list to renderer and open the picker (once)
    openBluetoothPicker();
  });

  // Renderer arms (or clears) the remembered pen just before it scans.
  ipcMain.on('bluetooth-set-auto-target', (event, target) => {
    clearAutoPick();
    const normalized = penMatch.normalizeTarget(target);
    if (!normalized) return;
    autoPickTarget = normalized;
    autoPickTimer = setTimeout(() => {
      autoPickTimer = null;
      autoPickTarget = null;
      openBluetoothPicker();
    }, AUTO_PICK_WAIT_MS);
  });

  // Handle device selection from renderer
  ipcMain.on('bluetooth-device-selected', (event, deviceId) => {
    if (bluetoothCallback) {
      const cb = bluetoothCallback;
      bluetoothCallback = null; // Clear before calling to prevent double-invoke
      const chosen = discoveredDevices.find(d => d.deviceId === deviceId);
      if (chosen && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('bluetooth-pen-chosen', chosen);
      }
      cb(deviceId);
    }
  });

  // Handle scan cancellation from renderer
  ipcMain.on('bluetooth-scan-cancelled', () => {
    if (bluetoothCallback) {
      const cb = bluetoothCallback;
      bluetoothCallback = null; // Clear before calling to prevent double-invoke
      cb(''); // Empty string cancels the request
    }
    resetBluetoothState();
  });

  // Handle Bluetooth pairing requests (required on Windows/Linux)
  // Every pairing kind ('confirm', 'confirmPin', ...) is auto-confirmed:
  // smartpens don't use PINs.
  mainWindow.webContents.session.setBluetoothPairingHandler((_details, callback) => {
    callback({ confirmed: true });
  });

  createMenu();
}

// ===== MyScript API Proxy =====
// Routes MyScript API calls through Node.js to preserve HTTP header casing.
// Electron's Chromium uses HTTP/2 which lowercases headers, but MyScript
// requires exact casing for 'applicationKey' and 'hmac' headers.

function generateHmac(appKey, hmacKey, body) {
  const key = appKey + hmacKey;
  return crypto.createHmac('sha512', key).update(body).digest('hex');
}

function myscriptRequest(appKey, hmac, body) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'cloud.myscript.com',
      path: '/api/v4.0/iink/batch',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, application/vnd.myscript.jiix',
        'applicationKey': appKey,
        'hmac': hmac
      }
    };

    // Never log the headers: they carry the application key and the HMAC.
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          console.warn('[MyScript] HTTP', res.statusCode, data.slice(0, 500));
        }
        resolve({ status: res.statusCode, body: data });
      });
    });

    req.on('error', (err) => {
      console.error('[MyScript] Request error:', err.message);
      reject(err);
    });
    req.write(body);
    req.end();
  });
}

ipcMain.handle('myscript-api-call', async (_event, { appKey, hmacKey, body }) => {
  // Trim whitespace/tabs from keys (common paste artifact)
  const cleanAppKey = (appKey || '').trim();
  const cleanHmacKey = (hmacKey || '').trim();

  // No key material in the logs, not even fragments.
  try {
    const hmac = generateHmac(cleanAppKey, cleanHmacKey, body);
    return await myscriptRequest(cleanAppKey, hmac, body);
  } catch (err) {
    console.error('[MyScript] IPC handler error:', err.message);
    return { status: 0, body: err.message };
  }
});

// ===== Local Storage (v2.0: one JSON file per pen page) =====
// <dataRoot>/pages/B{bookKey}/P{pageId}.json. Book keys, path guards, the
// atomic write, the per-file locks, the serializer, page read / write / delete
// and the page-file walk live in electron/page-store.cjs (tested from Vitest);
// the metadata scan and the capture-date index below.
// See docs/LOCAL-STORAGE-PIVOT-SPEC.md for the design.

function aliasesPath(root) { return pageStore.sidecarPath(root, '_aliases.json'); }
function volumesPath(root) { return pageStore.sidecarPath(root, '_volumes.json'); }
function orientationPath(root) { return pageStore.sidecarPath(root, '_orientation.json'); }
function tagsPath(root) { return pageStore.sidecarPath(root, '_tags.json'); }
function bookTypesPath(root) { return pageStore.sidecarPath(root, '_book-types.json'); }
function plannersPath(root) { return pageStore.sidecarPath(root, '_planners.json'); }
function retimedPath(root) { return pageStore.sidecarPath(root, '_retimed.json'); }

/**
 * Build the 2-space-indented transcription text from transcript lines.
 * Mirrors the renderer-side builder in src/lib/storage/scan.js so the Data
 * Explorer and transcript search get identical text — without the renderer ever
 * having to load a page's strokes.
 */
function buildTranscriptionText(lines) {
  if (!Array.isArray(lines) || lines.length === 0) return null;
  // A line's own leading spaces are dropped (v3.23.0), so the text reads back at its stored indent
  // (lib/tag-scope.js buildTranscriptionText / linesFromText; parity-tested).
  // A sketch line (v3.24.0) reads `[sketch] label`, so word search finds labels (lineScanText, task-summary.cjs).
  return lines.map(l => '  '.repeat((l && l.indentLevel) || 0) + lineScanText(l)).join('\n');
}

/**
 * Count serialized stroke entries in the tail of a PageDoc (the slice starting
 * at the top-level "strokes" key). The hybrid serializer writes each stored
 * stroke on its own 4-space-indented line beginning with `{`, and full
 * pretty-print indents each array element's opening brace the same way, so this
 * matches both layouts. Used only when metadata.totalStrokes is missing.
 */
function countStrokeLines(tail) {
  const m = tail.match(/\n {4}\{/g);
  return m ? m.length : 0;
}

/**
 * Extract lightweight page metadata from a PageDoc's raw JSON WITHOUT parsing
 * the (potentially huge) strokes array — parsing 2.88M dot arrays across a large
 * library is what made opening the Saved Pages tab take seconds.
 *
 * The hybrid serializer always emits "strokes" as the final top-level key, so we
 * slice it off and parse just the document shell (version/pageInfo/metadata/
 * transcript), reading the stroke count from metadata.totalStrokes. Falls back to
 * a full parse if the layout is unexpected (older / hand-edited files).
 *
 * @returns {{strokeCount:number, lastUpdated:string|null, hasTranscription:boolean, transcriptLineCount:number, transcriptionText:string|null}}
 */
function extractPageMeta(raw) {
  const marker = '\n  "strokes":';
  const idx = raw.lastIndexOf(marker);
  if (idx !== -1) {
    // Close the shell cleanly: drop the trailing comma that preceded "strokes".
    const shell = raw.slice(0, idx).replace(/,\s*$/, '') + '\n}';
    try {
      const doc = JSON.parse(shell);
      const lines = doc?.transcript?.lines;
      let strokeCount = doc?.metadata?.totalStrokes;
      if (!Number.isFinite(strokeCount)) strokeCount = countStrokeLines(raw.slice(idx));
      return {
        strokeCount: strokeCount || 0,
        lastUpdated: doc?.metadata?.lastUpdated || null,
        hasTranscription: !!(lines && lines.length),
        transcriptLineCount: (lines && lines.length) || 0,
        transcriptionText: buildTranscriptionText(lines),
        tasks: buildTaskSummary(lines),
        sketches: buildSketchSummary(lines)
      };
    } catch {
      // fall through to a full parse
    }
  }
  const doc = JSON.parse(raw);
  const lines = doc?.transcript?.lines;
  return {
    strokeCount: Array.isArray(doc.strokes) ? doc.strokes.length : 0,
    lastUpdated: doc?.metadata?.lastUpdated || null,
    hasTranscription: !!(lines && lines.length),
    transcriptLineCount: (lines && lines.length) || 0,
    transcriptionText: buildTranscriptionText(lines),
    tasks: buildTaskSummary(lines),
    sketches: buildSketchSummary(lines)
  };
}

/** One page file's PageMeta (throws when the file can't be read or parsed). */
async function readPageMeta(f) {
  const raw = await fsp.readFile(f.path, 'utf8');
  const meta = extractPageMeta(raw);
  return {
    book: f.book,
    page: f.page,
    pageId: f.pageId,
    suffix: f.suffix,
    strokeCount: meta.strokeCount,
    lastUpdated: meta.lastUpdated,
    hasTranscription: meta.hasTranscription,
    transcriptLineCount: meta.transcriptLineCount,
    // Transcript text is tiny next to strokes; carrying it here keeps the
    // Data Explorer preview + full-text search working without the renderer
    // ever holding stroke arrays resident.
    transcriptionText: meta.transcriptionText,
    // Task lines (v3.4.0): id, text, state and parent line only, for the
    // Tasks view. Mirrors src/lib/tasks.js buildTaskSummary().
    tasks: meta.tasks,
    // Sketch lines (v3.24.0): id, label, line index, at most 20 (task-summary.cjs buildSketchSummary).
    sketches: meta.sketches,
    path: f.path
  };
}

// The code that turns a page file into its scan record: a change in any of it empties the scan cache by itself.
let scanStamp = null;
function scanCodeStamp() {
  if (!scanStamp) {
    let builders = '';
    try { builders = fs.readFileSync(path.join(__dirname, 'task-summary.cjs'), 'utf8'); } catch { builders = app.getVersion(); }
    scanStamp = scanCache.codeStamp([app.getVersion(), builders, readPageMeta, extractPageMeta, buildTranscriptionText, countStrokeLines]);
  }
  return scanStamp;
}

/**
 * Walk pages/B*\/P*.json and return lightweight PageMeta entries. Only files changed since the last scan are read
 * (scan-cache.cjs, in userData); `fresh` (Rescan) reads every one.
 */
async function listAllPages(root, { fresh = false } = {}) {
  const files = (await walkPageFiles(root)).map((f) => ({ ...f, key: `${f.book}/${f.pageId}` }));
  const userData = app.getPath('userData');
  const cache = fresh ? new Map() : await scanCache.readScanCache(userData, root, scanCodeStamp());
  const { metas, entries, read } = await scanCache.scanWithCache(files, cache, readPageMeta, {
    onError: (f, err) => console.warn(`[storage] skipping unreadable ${f.path}:`, err.message)
  });
  // Not awaited: the window has its records, the cache is for the next start.
  if (read > 0 || entries.size !== cache.size) scanCache.writeScanCache(userData, root, scanCodeStamp(), entries);
  return metas.map((m) => m.meta);
}

/**
 * PageMeta for named pages only (v4.0.2: the scan after a save), without
 * listing the folder. `missing`: index keys whose file is gone (drop the
 * record); `failed`: files that exist but couldn't be read (keep the record).
 */
async function listNamedPages(root, list) {
  const pages = [], missing = [], failed = [];
  for (const t of timelinePages.timelineTargets(root, list)) {
    try {
      pages.push(await readPageMeta(t));
    } catch (err) {
      if (err.code === 'ENOENT') missing.push(t.key);
      else {
        console.warn(`[storage] skipping unreadable ${t.path}:`, err.message);
        failed.push(t.key);
      }
    }
  }
  return { pages, missing, failed };
}

// ===== Capture-date index (`pages/_timeline.json`) =====
//
// Nothing else on disk records WHEN ink was made. metadata.lastUpdated is a
// file-write time: across the reference corpus it differs from the page's last
// stroke by more than a day on 173 of 289 pages (worst case 163 days), so it
// cannot stand in for capture date. The only real source is `startTime` on each
// stored stroke, which means opening files — 162MB of them.
//
// So the answer is cached: one entry per page holding a {day: strokeCount}
// histogram, refreshed per file by mtime+size. A cold build over that corpus
// takes ~1.6s; afterwards a refresh is one stat per page and reads nothing.
//
// buildTranscriptionText, countStrokeLines, extractPageMeta, dayKeyLocal and
// extractCaptureDays stay in this file, self-contained: the MCP's parity tests
// lift them from this source (mcp/__fixtures__/app-side.js).

// 2 (v3.18.0): entries carry `duplicateStrokes`; a version-1 cache is re-read once.
// 3 (v3.27.0): entries carry `linked` (ink-trust.cjs: true / false, null = no transcript).
// 4 (v4.1.0): entries carry `lineDays` (line-days.cjs: per transcript line, the index into the
//   sorted day keys of its earliest linked stroke, else null; null = no transcript lines).
// 5 (Dec 2026): ink-trust judges tall (paragraph) lines by height, so cached `linked` and
//   `lineDays` of paragraph pages are re-read once.
const TIMELINE_VERSION = 5;

function timelinePath(root) {
  return pageStore.sidecarPath(root, '_timeline.json');
}

/**
 * Local-calendar day key ("YYYY-MM-DD") for a capture timestamp.
 *
 * Deliberately LOCAL rather than UTC: the user picks "17 Aug" meaning the day
 * they were writing, and an evening session would land on the next UTC day.
 * Main and renderer share a clock, so the renderer's day maths agrees.
 */
function dayKeyLocal(ms) {
  const d = new Date(ms);
  return d.getFullYear()
    + '-' + String(d.getMonth() + 1).padStart(2, '0')
    + '-' + String(d.getDate()).padStart(2, '0');
}

/**
 * Per-day stroke counts for one PageDoc, read straight off the raw text.
 *
 * Regex rather than JSON.parse for the same reason extractPageMeta slices the
 * strokes array off: parsing every dot of a large page to read one integer per
 * stroke is what made the whole-library pass take seconds. `startTime` appears
 * only on stored strokes — the document shell has no such key.
 */
function extractCaptureDays(raw) {
  const days = {};
  let firstStroke = null, lastStroke = null, strokes = 0;
  // Strokes beyond the first per start time. The id IS `s{startTime}`, so this
  // counts strokes that share an id (v3.18.0, lib/storage/duplicate-strokes.js):
  // read here because this pass already visits every start time.
  let duplicateStrokes = 0;
  const seenTimes = new Set();
  const re = /"startTime":\s*(\d+)/g;  // \s*: a fully pretty-printed file has a space
  let m;
  while ((m = re.exec(raw)) !== null) {
    const t = Number(m[1]);
    if (!Number.isFinite(t) || t <= 0) continue;
    strokes++;
    if (seenTimes.has(t)) duplicateStrokes++;
    else seenTimes.add(t);
    if (firstStroke === null || t < firstStroke) firstStroke = t;
    if (lastStroke === null || t > lastStroke) lastStroke = t;
    const k = dayKeyLocal(t);
    days[k] = (days[k] || 0) + 1;
  }
  return { days, strokes, firstStroke, lastStroke, duplicateStrokes };
}

async function readTimeline(root) {
  try {
    const raw = await fsp.readFile(timelinePath(root), 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    console.warn('[storage] unreadable timeline index, rebuilding:', err.message);
    return null;
  }
}

/**
 * Build (or incrementally refresh) the capture-date index.
 *
 * A cached entry is trusted when the file's mtime AND size both match, so an
 * in-place edit that happens to preserve the size still has to change mtime to
 * slip through — and every write goes through writeFileAtomic's rename, which
 * does. `force` re-reads everything regardless.
 *
 * Failure to persist is not fatal: the index is a cache, and returning a
 * correct in-memory answer beats failing the call.
 */
/**
 * One page file's index entry: the cached one when mtime and size match, else
 * read from disk; null when the file is gone or unreadable (the page drops out).
 * `onRead` is called when the file was actually read.
 */
async function timelineEntry(f, cached, onRead) {
  let st;
  try {
    st = await fsp.stat(f.path);
  } catch {
    return null;
  }
  if (cached && cached.days && cached.mtimeMs === st.mtimeMs && cached.size === st.size) return cached;
  try {
    const raw = await fsp.readFile(f.path, 'utf8');
    const info = extractCaptureDays(raw);
    let linked = null;
    try { linked = pageLinked(raw); } catch { linked = null; }
    let lineDays = null;
    try { lineDays = buildLineDays(raw, info.days, dayKeyLocal); } catch { lineDays = null; }
    if (onRead) onRead();
    return {
      book: f.book,
      page: f.page,
      pageId: f.pageId,
      suffix: f.suffix,
      mtimeMs: st.mtimeMs,
      size: st.size,
      ...info,
      // Transcript linked to its ink (Library left panel's relink count).
      linked,
      // The day each transcript line was written (date marks, DATE-REFS-SPEC 1.2).
      lineDays
    };
  } catch (err) {
    console.warn(`[storage] timeline: skipping unreadable ${f.path}:`, err.message);
    return null;
  }
}

/**
 * `pages` (v4.0.2, electron/timeline-pages.cjs): refresh only those pages over
 * the cached index, without listing the folder. Ignored under `force` or when
 * there is no usable cache, which take the full pass.
 */
async function buildTimeline(root, { force = false, pages: only = null } = {}) {
  const prev = force ? null : await readTimeline(root);
  const usable = !!(prev && prev.version === TIMELINE_VERSION && prev.pages);
  const prevPages = usable ? prev.pages : {};

  if (usable && Array.isArray(only) && only.length) {
    const targets = timelinePages.timelineTargets(root, only);
    if (targets.length) {
      const { pages, changed } = await timelinePages.refreshTimelineEntries(prevPages, targets, (t, cached) => timelineEntry(t, cached));
      const index = { version: TIMELINE_VERSION, builtAt: new Date().toISOString(), pages };
      if (changed) {
        try {
          await writeFileAtomic(timelinePath(root), JSON.stringify(index));
        } catch (err) {
          console.warn('[storage] could not persist timeline index:', err.message);
        }
      }
      return index;
    }
  }

  const files = await walkPageFiles(root);
  const pages = {};
  let rescanned = 0;

  for (const f of files) {
    const key = `${f.book}/${f.pageId}`;
    const entry = await timelineEntry(f, prevPages[key], () => { rescanned++; });
    if (entry) pages[key] = entry;
  }

  const index = {
    version: TIMELINE_VERSION,
    builtAt: new Date().toISOString(),
    pages
  };

  const dropped = Object.keys(prevPages).length !== Object.keys(pages).length;
  if (rescanned > 0 || dropped || !prev) {
    try {
      await writeFileAtomic(timelinePath(root), JSON.stringify(index));
    } catch (err) {
      console.warn('[storage] could not persist timeline index:', err.message);
    }
  }

  return index;
}

// ----- "Publish to graph" target paths (JPI Tools plugin asset storage) -----
// The plugin (v1.9.66+) discovers pages from smartpen-index.json under its
// mandatory storages/<plugin-id>/ asset sub-folder. See the bridge module
// src/lib/storage/graph-index.js and the plugin's migrate-smartpen-assets.mjs.
const JPI_PLUGIN_ID = 'logseq-plugin-jpi-tools';

function graphAssetsDir(graphRoot) {
  return path.join(graphRoot, 'assets', 'storages', JPI_PLUGIN_ID);
}

function graphAssetPath(graphRoot, book, pageId) {
  return path.join(graphAssetsDir(graphRoot), `smartpen-B${book}-P${pageId}.json`);
}

function graphIndexPath(graphRoot) {
  return path.join(graphAssetsDir(graphRoot), 'smartpen-index.json');
}

async function readAliases(root, opts) {
  const { parsed } = await readSidecarJson(aliasesPath(root), opts);
  return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
}

async function writeAliases(root, aliases) {
  await writeFileAtomic(aliasesPath(root), JSON.stringify(aliases, null, 2));
}

/**
 * The volume registry — `<dataRoot>/pages/_volumes.json`.
 *
 * Holds only what the filesystem can't express: which volume new strokes route
 * to per NCode book. Volume *names* live in _aliases.json, keyed by book key,
 * because that already has storage and a management UI.
 *
 * Absent file ⇒ every book is volume 1 ⇒ behaviour identical to pre-volume.
 */
async function readVolumes(root, opts) {
  const { parsed } = await readSidecarJson(volumesPath(root), opts);
  if (!parsed || typeof parsed !== 'object') return { version: 1, active: {} };
  return {
    version: parsed.version || 1,
    active: (parsed.active && typeof parsed.active === 'object') ? parsed.active : {}
  };
}

async function writeVolumes(root, registry) {
  await writeFileAtomic(volumesPath(root), JSON.stringify(registry, null, 2));
}

/**
 * Page orientation — `<dataRoot>/pages/_orientation.json`.
 *
 * `{ version: 1, pages: { "<bookKey>/<pageId>": 90 | 180 | 270 } }`: the
 * clockwise turn that shows a page written with the notebook sideways the right
 * way up. Display-only, so it lives beside the PageDocs rather than in them —
 * a rotation is not a stroke edit and never goes through the save path.
 * Portrait (0) is recorded by absence. src/lib/page-orientation.js owns the
 * format; the renderer normalises whatever this returns.
 *
 * A missing or unreadable file reads as "every page portrait" rather than an
 * error: it is a display preference, and a corrupt one must not block the
 * views. The next write replaces it.
 */
async function readOrientation(root) {
  let raw;
  try {
    raw = await fsp.readFile(orientationPath(root), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { version: 1, pages: {} };
    throw err;
  }
  try {
    const parsed = JSON.parse(raw);
    const pages = parsed && typeof parsed === 'object' && parsed.pages
      && typeof parsed.pages === 'object' && !Array.isArray(parsed.pages)
      ? parsed.pages : {};
    return { version: parsed.version || 1, pages };
  } catch (err) {
    console.warn('[storage] _orientation.json is unreadable; treating every page as portrait:', err.message);
    return { version: 1, pages: {} };
  }
}

async function writeOrientation(root, registry) {
  await writeFileAtomic(orientationPath(root), JSON.stringify(registry, null, 2));
}

const ROTATIONS = [0, 90, 180, 270];

// Rotation clicks arrive faster than a read-modify-write of the sidecar takes,
// and two overlapping ones each read the file before the other wrote it, so
// the first was lost. Every update goes through this one chain instead.
const withOrientationLock = createLock();

/**
 * Page tags — `<dataRoot>/pages/_tags.json` (v3.1.0). Display metadata, like
 * rotation: never in a PageDoc, never through the save path. The format and
 * every edit are the renderer's (src/lib/tags.js); main applies per-page
 * patches (electron/tags-sidecar.cjs) inside one lock, read-merge-write per
 * call. A corrupt file reads as empty and is replaced by the next write; a
 * file from a newer version is read but never rewritten.
 */
const warnedTagFiles = new Set();
async function readTags(root) {
  let text = null;
  try {
    text = await fsp.readFile(tagsPath(root), 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const res = tagsSidecar.parseTagsFile(text);
  if (res.state === 'corrupt' || res.state === 'newer') {
    const k = `${root}|${res.state}`;
    if (!warnedTagFiles.has(k)) {
      warnedTagFiles.add(k);
      console.warn(res.state === 'corrupt'
        ? '[storage] _tags.json is unreadable; showing no tags until the next tag change replaces it'
        : `[storage] _tags.json is version ${res.file.version}; reading it but not rewriting it`);
    }
  }
  return res;
}

const withTagsLock = createLock();

/** Wraps an IPC handler so thrown errors become `{ok:false, error}` responses. */
function ipcSafe(fn) {
  return async (_event, ...args) => {
    try {
      const result = await fn(...args);
      return { ok: true, result };
    } catch (err) {
      console.error('[storage IPC] error:', err);
      return { ok: false, error: err.message || String(err) };
    }
  };
}

ipcMain.handle('storage:pickFolder', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose Smartpen data folder',
      properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || !result.filePaths.length) {
      return { ok: true, result: null };
    }
    return { ok: true, result: result.filePaths[0] };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('storage:isAvailable', ipcSafe(async (root) => {
  if (!root) return false;
  try {
    const stat = await fsp.stat(root);
    return stat.isDirectory();
  } catch {
    return false;
  }
}));

ipcMain.handle('storage:openInExplorer', ipcSafe(async (root) => {
  if (!root) throw new Error('No folder set');
  await shell.openPath(root);
  return true;
}));

ipcMain.handle('storage:listPages',   ipcSafe(async (root, opts)        => listAllPages(root, { fresh: !!(opts && opts.fresh) })));
ipcMain.handle('storage:listNamedPages', ipcSafe(async (root, pages)    => listNamedPages(root, pages)));
ipcMain.handle('storage:getPage',     ipcSafe(async (root, book, page)  => readPageDoc(root, book, page)));
// What the window reads pages with: see lib/storage/local-store.js getPage().
ipcMain.handle('storage:getPageText', ipcSafe(async (root, book, page)  => pageStore.readPageText(root, book, page)));
ipcMain.handle('storage:savePage',    ipcSafe(async (root, book, page, doc) => {
  const fp = await writePageDoc(root, book, page, doc);
  return {
    success: true,
    strokeCount: doc.strokes?.length || 0,
    lineCount: doc.transcript?.lines?.length || 0,
    path: fp
  };
}));
ipcMain.handle('storage:deletePage',  ipcSafe(async (root, book, page)  => { await deletePageDoc(root, book, page); return true; }));
// Capture-date index. Without `pages`, the incremental pass (one stat per page,
// reads only what changed); with `pages` (after a save), only those pages.
// One at a time: each pass reads the file, merges and writes it back, so two at
// once would each lose the other's pages.
const withTimelineLock = createLock();
ipcMain.handle('storage:getTimeline', ipcSafe(async (root, options)       => withTimelineLock(() => buildTimeline(root, options || {}))));
ipcMain.handle('storage:getAliases',  ipcSafe(async (root)              => readAliases(root)));
// Read-modify-write, so one lock like the other sidecars: two quick renames
// must not each start from the file before the other's write.
const withAliasesLock = createLock();
ipcMain.handle('storage:setAlias',    ipcSafe(async (root, book, alias) => withAliasesLock(async () => {
  const aliases = await readAliases(root, { forWrite: true });
  aliases[String(book)] = alias;
  await writeAliases(root, aliases);
  return aliases;
})));
ipcMain.handle('storage:removeAlias', ipcSafe(async (root, book) => withAliasesLock(async () => {
  const aliases = await readAliases(root, { forWrite: true });
  delete aliases[String(book)];
  await writeAliases(root, aliases);
  return aliases;
})));

// Notebook types (v3.15.0): `{ "<bookKey>": "Work" }` in pages/_book-types.json.
// Same read rules as _tags.json (electron/book-types-sidecar.cjs); one lock.
async function readBookTypes(root) {
  let text = null;
  try {
    text = await fsp.readFile(bookTypesPath(root), 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const res = bookTypesSidecar.parseBookTypesFile(text);
  if (res.state === 'corrupt') console.warn('[storage] _book-types.json is unreadable; showing no notebook types');
  return res;
}
const withBookTypesLock = createLock();
ipcMain.handle('storage:getBookTypes', ipcSafe(async (root) => (await readBookTypes(root)).file.books));
ipcMain.handle('storage:setBookType', ipcSafe(async (root, book, type) => withBookTypesLock(async () => {
  const { file, state } = await readBookTypes(root);
  if (state === 'newer') {
    throw new Error(`_book-types.json is from a newer version of the app (v${file.version}); not changing it`);
  }
  const next = bookTypesSidecar.applyBookType(file, book, type, { requireBookKey });
  await writeFileAtomic(bookTypesPath(root), bookTypesSidecar.serializeBookTypesFile(next));
  return next.books;
})));

// Planners: which notebooks are dated planners and the page and date each starts on, pages/_planners.json
// (electron/planners-sidecar.cjs). Same read rules; one lock.
async function readPlanners(root) {
  let text = null;
  try {
    text = await fsp.readFile(plannersPath(root), 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const res = plannersSidecar.parsePlannersFile(text);
  if (res.state === 'corrupt') console.warn('[storage] _planners.json is unreadable; showing no planners');
  return res;
}
const withPlannersLock = createLock();
ipcMain.handle('storage:getPlanners', ipcSafe(async (root) => (await readPlanners(root)).file.books));
ipcMain.handle('storage:setPlanner', ipcSafe(async (root, book, planner) => withPlannersLock(async () => {
  const { file, state } = await readPlanners(root);
  if (state === 'newer') {
    throw new Error(`_planners.json is from a newer version of the app (v${file.version}); not changing it`);
  }
  if (state === 'corrupt') throw new Error('_planners.json is damaged; not changing it. Repair or remove the file first');
  const next = plannersSidecar.applyPlanner(file, book, planner, { requireBookKey });
  await writeFileAtomic(plannersPath(root), plannersSidecar.serializePlannersFile(next));
  return next.books;
})));

const withVolumesLock = createLock();
ipcMain.handle('storage:getVolumes', ipcSafe(async (root) => readVolumes(root)));
ipcMain.handle('storage:setActiveVolume', ipcSafe(async (root, ncodeBook, volume) => {
  const n = Number(ncodeBook);
  const v = Number(volume);
  if (!Number.isInteger(n) || n < 0) throw new Error(`Invalid book: ${ncodeBook}`);
  if (!Number.isInteger(v) || v < 1) throw new Error(`Invalid volume: ${volume}`);
  return withVolumesLock(async () => {
    const registry = await readVolumes(root, { forWrite: true });
    // Volume 1 is the default, so record it by absence: keeps the file empty for
    // every book that never needed a volume.
    if (v === 1) delete registry.active[String(n)];
    else registry.active[String(n)] = v;
    await writeVolumes(root, registry);
    return registry;
  });
}));

ipcMain.handle('storage:getOrientation', ipcSafe(async (root) => readOrientation(root)));
ipcMain.handle('storage:setOrientation', ipcSafe(async (root, book, page, rotation) => {
  // Same guards as a page path: the key is built from a validated book key and
  // page id, so nothing path-like or non-canonical ("388v1") gets recorded.
  const key = `${requireBookKey(book)}/${requirePageId(page)}`;
  const r = Number(rotation);
  if (!ROTATIONS.includes(r)) throw new Error(`Invalid rotation: ${rotation}`);
  return withOrientationLock(async () => {
    const registry = await readOrientation(root);
    if (r === 0) delete registry.pages[key];
    else registry.pages[key] = r;
    await writeOrientation(root, registry);
    return registry;
  });
}));

ipcMain.handle('storage:getTags', ipcSafe(async (root) => {
  const { file, state } = await readTags(root);
  return { version: file.version, pages: file.pages, dismissed: file.dismissed, info: file.info || {}, blocks: file.blocks || {}, state };
}));
ipcMain.handle('storage:patchTags', ipcSafe(async (root, patch) => withTagsLock(async () => {
  const { file, state } = await readTags(root);
  if (state === 'newer') {
    throw new Error(`_tags.json is from a newer version of the app (v${file.version}); not changing it`);
  }
  const base = state === 'corrupt' ? tagsSidecar.emptyTagsFile() : file;
  const next = tagsSidecar.applyTagsPatch(base, patch, { requireBookKey, requirePageId });
  await writeFileAtomic(tagsPath(root), tagsSidecar.serializeTagsFile(next));
  if (state === 'corrupt') console.warn('[storage] replaced the unreadable _tags.json');
  return { replacedCorrupt: state === 'corrupt' };
})));

/*
 * Retimed strokes — `<dataRoot>/pages/_retimed.json` (v3.6.0). Pen ids that the
 * Editor retimed away, so offline import can drop the pen's copy instead of
 * adding it back at the old time. Same read rules and lock pattern as tags;
 * the format and the chain rule live in electron/retimed-sidecar.cjs.
 */
const warnedRetimedFiles = new Set();
async function readRetimed(root) {
  let text = null;
  try {
    text = await fsp.readFile(retimedPath(root), 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const res = retimedSidecar.parseRetimedFile(text);
  if (res.state === 'corrupt' || res.state === 'newer') {
    const k = `${root}|${res.state}`;
    if (!warnedRetimedFiles.has(k)) {
      warnedRetimedFiles.add(k);
      console.warn(res.state === 'corrupt'
        ? '[storage] _retimed.json is unreadable; the next retime replaces it'
        : `[storage] _retimed.json is version ${res.file.version}; reading it but not rewriting it`);
    }
  }
  return res;
}

const withRetimedLock = createLock();

ipcMain.handle('storage:getRetimed', ipcSafe(async (root) => {
  const { file, state } = await readRetimed(root);
  return { version: file.version, pages: file.pages, state };
}));
ipcMain.handle('storage:recordRetimes', ipcSafe(async (root, entries) => withRetimedLock(async () => {
  const { file, state } = await readRetimed(root);
  if (state === 'newer') {
    throw new Error(`_retimed.json is from a newer version of the app (v${file.version}); not changing it`);
  }
  const base = state === 'corrupt' ? retimedSidecar.emptyRetimedFile() : file;
  const next = retimedSidecar.applyRetimes(base, entries);
  await writeFileAtomic(retimedPath(root), retimedSidecar.serializeRetimedFile(next));
  if (state === 'corrupt') console.warn('[storage] replaced the unreadable _retimed.json');
  return { version: next.version, pages: next.pages, replacedCorrupt: state === 'corrupt' };
})));

// ===== Page backgrounds — `<dataRoot>/pages/_backgrounds/<ncodeBook>/` =====
// Neo's printed-page images, cached by scripts/fetch-neo-backgrounds.mjs and drawn
// behind the strokes in Book View and the Timeline (never in the Editor). READ-ONLY
// here: main only serves what the script put on disk. Keyed by the NCode book
// number, not the book key — volume 2 of a notebook is the same paper as volume 1.
// The `_` prefix keeps the folder out of walkPageFiles, which only takes `B<key>`.

/** A bare NCode book number: no volume suffix, nothing path-like. */
function requireNcodeBookNumber(book) {
  const s = String(book);
  if (!/^\d+$/.test(s)) throw new Error(`Invalid NCode book: ${book}`);
  return s;
}

/** A whole Ncode page number — a letter-suffixed id maps to its integer page first. */
function requirePageNumber(page) {
  const s = String(page);
  if (!/^\d+$/.test(s)) throw new Error(`Invalid page number: ${page}`);
  return s;
}

function backgroundBookDir(root, book) {
  return path.join(pagesDir(root), '_backgrounds', requireNcodeBookNumber(book));
}

/** The raw manifest.json, or null when the book has none / it is unreadable. */
async function readBackgroundManifest(root, book) {
  try {
    return JSON.parse(await fsp.readFile(path.join(backgroundBookDir(root, book), 'manifest.json'), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT' || err instanceof SyntaxError) return null;
    throw err;
  }
}

ipcMain.handle('storage:getBackgroundManifest', ipcSafe(async (root, book) => readBackgroundManifest(root, book)));

// The page image as bytes (a Buffer crosses IPC as a Uint8Array), or null.
ipcMain.handle('storage:getBackgroundImage', ipcSafe(async (root, book, page) => {
  const dir = backgroundBookDir(root, book);
  const n = requirePageNumber(page);
  for (const ext of ['jpg', 'png']) {
    try {
      return await fsp.readFile(path.join(dir, `P${n}.${ext}`));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }
  return null;
}));

// Every book that has backgrounds, so the UI knows whether there is anything to toggle.
ipcMain.handle('storage:listBackgrounds', ipcSafe(async (root) => {
  let entries;
  try {
    entries = await fsp.readdir(path.join(pagesDir(root), '_backgrounds'), { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  const out = [];
  for (const e of entries) {
    if (!e.isDirectory() || !/^\d+$/.test(e.name)) continue;
    const manifest = await readBackgroundManifest(root, e.name);
    if (manifest) out.push({ book: e.name, manifest });
  }
  return out;
}));

// ===== Sheets (docs/SHEETS-SPEC.md) =====
// <dataRoot>/sheets/<id>.json, one file per sheet, as text both ways. Rules in electron/sheet-store.cjs.
ipcMain.handle('sheets:list', ipcSafe(async (root) => sheetStore.listSheets(root)));
ipcMain.handle('sheets:read', ipcSafe(async (root, id) => sheetStore.readSheetText(root, id)));
ipcMain.handle('sheets:save', ipcSafe(async (root, id, text, opts) => sheetStore.saveSheetText(root, id, text, { create: !!(opts && opts.create) })));
ipcMain.handle('sheets:trash', ipcSafe(async (root, id) => sheetStore.trashSheet(root, id, (file) => shell.trashItem(path.resolve(file)))));
// <dataRoot>/lettering/letters.json: one's own letters, for typed words on sheets. Rules in electron/letter-store.cjs.
ipcMain.handle('letters:read', ipcSafe(async (root) => letterStore.readLettersText(root)));
ipcMain.handle('letters:save', ipcSafe(async (root, text) => letterStore.saveLettersText(root, text)));

// ===== Print to PDF, or to a printer =====
// The renderer builds a self-contained HTML document (src/lib/print/print-html.js:
// inline SVG ink, data-URL backgrounds, an @page rule that IS the sheet, no
// scripts). Main asks where to save, loads the document into a hidden window
// with JavaScript off and prints it with printToPDF + preferCSSPageSize, so the
// sheet size comes from the document and no OS print dialog or driver scaling
// is involved. The HTML goes through a temp file, not a data: URL, because a
// job of many pages with backgrounds is far past Chromium's URL length limit.

let lastPrintDir = null;

function safePdfName(name) {
  const base = String(name || 'Smartpen pages').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return `${base || 'Smartpen pages'}.pdf`;
}

// A hidden window holding the print document, owned by the main window so a
// print dialog opened from it belongs to this app (not floating over others).
async function openPrintWindow(html) {
  const tmp = path.join(app.getPath('temp'), `smartpen-print-${crypto.randomBytes(6).toString('hex')}.html`);
  await fsp.writeFile(tmp, html, 'utf8');
  const win = new BrowserWindow({
    show: false,
    parent: mainWindow || undefined,
    webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  const close = () => {
    if (!win.isDestroyed()) win.destroy();
    fsp.unlink(tmp).catch(() => {});
  };
  try {
    await win.loadFile(tmp);
  } catch (err) {
    close();
    throw err;
  }
  return { win, close };
}

async function renderHtmlToPdf(html) {
  const { win, close } = await openPrintWindow(html);
  try {
    return await win.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true });
  } finally {
    close();
  }
}

// Print through the Windows print dialog (printer, copies, two-sided, driver
// settings). Silent printing was tried and rejected: Chromium can't drive the
// "print to file" drivers (Microsoft Print to PDF, Adobe, Bluebeam) without
// their filename prompt, so the job hung with no callback. The dialog is preset
// to the document's sheet: @page orientation does not reach the driver on its
// own, so landscape and the size go in explicitly (microns, portrait order).
const MICRONS_PER_INCH = 25400;

ipcMain.handle('print:toPrinter', ipcSafe(async (html, sheet) => {
  if (typeof html !== 'string' || !html.startsWith('<!doctype html>')) throw new Error('Nothing to print');
  const w = Number(sheet && sheet.widthIn);
  const h = Number(sheet && sheet.heightIn);
  if (!(w > 0) || !(h > 0)) throw new Error('No sheet size');
  const { win, close } = await openPrintWindow(html);
  return new Promise((resolve) => {
    // Backstop for a dialog that never reports back.
    const fallback = setTimeout(() => { close(); resolve({ printed: false, reason: 'timed out' }); }, 30 * 60_000);
    win.webContents.print({
      silent: false,
      printBackground: true,
      landscape: w > h,
      pageSize: { width: Math.round(Math.min(w, h) * MICRONS_PER_INCH), height: Math.round(Math.max(w, h) * MICRONS_PER_INCH) },
      margins: { marginType: 'default' }
    }, (success, failureReason) => {
      clearTimeout(fallback);
      // The job is spooled by the time the callback runs; give the driver a
      // moment before the document goes away.
      setTimeout(close, 5000);
      resolve({ printed: !!success, reason: success ? null : (failureReason || 'failed') });
    });
  });
}));

// The file saved last (print:showSavedPdf).
let lastSavedPdf = null;

ipcMain.handle('print:savePdf', ipcSafe(async (html, suggestedName, open) => {
  if (typeof html !== 'string' || !html.startsWith('<!doctype html>')) throw new Error('Nothing to print');
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save PDF',
    defaultPath: path.join(lastPrintDir || app.getPath('documents'), safePdfName(suggestedName)),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (canceled || !filePath) return { canceled: true };
  lastPrintDir = path.dirname(filePath);
  const pdf = await renderHtmlToPdf(html);
  await fsp.writeFile(filePath, pdf);
  lastSavedPdf = filePath;
  if (open) {
    const err = await shell.openPath(filePath);
    if (err) console.warn('[print] could not open the PDF:', err);
  }
  return { path: filePath, bytes: pdf.length };
}));

// A sheet's PNG or SVG in two steps, as a large picture takes a while to make: ask where, then write. Main keeps
// the path, so the renderer can only write to a file the user just chose.
const PICTURE_KINDS = {
  png: { title: 'Save PNG', name: 'PNG picture', isOne: (b) => b.length > 8 && b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG' },
  svg: { title: 'Save SVG', name: 'SVG drawing', isOne: (b) => b.toString('latin1', 0, 5) === '<?xml' }
};
let pickedPicture = null;

ipcMain.handle('sheets:pickPicture', ipcSafe(async (kind, suggestedName) => {
  if (!Object.hasOwn(PICTURE_KINDS, kind)) throw new Error('Not a kind of picture');
  pickedPicture = null;
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: PICTURE_KINDS[kind].title,
    defaultPath: path.join(lastPrintDir || app.getPath('documents'), safePdfName(suggestedName).replace(/\.pdf$/i, `.${kind}`)),
    filters: [{ name: PICTURE_KINDS[kind].name, extensions: [kind] }]
  });
  if (canceled || !filePath) return { canceled: true };
  lastPrintDir = path.dirname(filePath);
  pickedPicture = { kind, filePath };
  return { path: filePath };
}));

ipcMain.handle('sheets:writePicture', ipcSafe(async (data) => {
  if (!pickedPicture) throw new Error('No file chosen');
  const { kind, filePath } = pickedPicture;
  pickedPicture = null;
  const bytes = Buffer.from(data);
  if (!PICTURE_KINDS[kind].isOne(bytes)) throw new Error('Nothing to save');
  await fsp.writeFile(filePath, bytes);
  lastSavedPdf = filePath;
  return { path: filePath, bytes: bytes.length };
}));

// The Save PDF toast's "Open folder": shows the PDF main saved last in Explorer. It takes no path
// from the renderer, so it can only ever reveal a file the user just chose in the save dialog.
ipcMain.handle('print:showSavedPdf', ipcSafe(async () => {
  if (!lastSavedPdf) throw new Error('No PDF saved yet');
  shell.showItemInFolder(lastSavedPdf);
  return true;
}));

// The Print dialog's preview: the very PDF Save PDF would write, handed back to
// the renderer to draw (pdf.js), so what shows is what prints.
ipcMain.handle('print:previewPdf', ipcSafe(async (html) => {
  if (typeof html !== 'string' || !html.startsWith('<!doctype html>')) throw new Error('Nothing to print');
  return new Uint8Array(await renderHtmlToPdf(html));
}));

// ===== "Publish to graph" — mirror saved pages into a LogSeq graph folder =====
// Pure filesystem writes (no LogSeq runtime). The renderer (src/lib/storage/
// publish-graph.js) does the smartpen-specific building (PageDoc serialize +
// index upsert) and hands us already-serialized text; main only computes the
// convention paths from book/pageId (so a bad pageId can't escape the asset
// folder) and writes atomically, exactly like the page store.

async function requireGraphRoot(graphRoot) {
  if (!graphRoot || typeof graphRoot !== 'string') {
    throw new Error('No graph folder set');
  }
  let stat;
  try {
    stat = await fsp.stat(graphRoot);
  } catch {
    throw new Error(`Graph folder not found: ${graphRoot}`);
  }
  if (!stat.isDirectory()) throw new Error(`Graph folder is not a directory: ${graphRoot}`);
}

// Read the current smartpen-index.json (string), or null if it doesn't exist.
ipcMain.handle('storage:readGraphIndex', ipcSafe(async (graphRoot) => {
  await requireGraphRoot(graphRoot);
  try {
    return await fsp.readFile(graphIndexPath(graphRoot), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}));

// The graph asset name and smartpen-index.json both carry a NUMERIC book, so a
// volume key has nowhere to go there yet. Refuse it explicitly rather than
// letting `Number("388v2")` become NaN — the JPI Tools plugin needs a matching
// change before volume 2+ can be published. See docs/VOLUMES-SPEC.md §4.4.
function requireGraphBook(book) {
  const parsed = parseBookKey(book);
  if (parsed && parsed.volume > 1) {
    throw new Error(
      `Volume ${parsed.volume} pages can't be exported to LogSeq yet — the JPI Tools ` +
      `plugin only understands one volume per book. Book ${parsed.ncodeBook} volume 1 exports normally.`
    );
  }
  if (!parsed) throw new Error(`Invalid book: ${book}`);
  return parsed.ncodeBook;
}

// pageId goes through requirePageId (digits + an optional letter, "42", "151b")
// like a page path: it is interpolated straight into the asset's filename.

// Read a page's published asset (string), or null if it hasn't been published.
// Needed by the additive export: the graph asset is an independently curated
// subset, so each export must merge into whatever is already there rather than
// overwrite it.
ipcMain.handle('storage:readGraphAsset', ipcSafe(async (graphRoot, book, pageId) => {
  await requireGraphRoot(graphRoot);
  const bookNum = requireGraphBook(book);
  const pid = requirePageId(pageId);
  try {
    return await fsp.readFile(graphAssetPath(graphRoot, bookNum, pid), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}));

// Write a page's asset + the (already-upserted) index manifest, atomically.
ipcMain.handle('storage:publishToGraph', ipcSafe(async (graphRoot, book, pageId, assetText, indexText) => {
  await requireGraphRoot(graphRoot);

  const bookNum = requireGraphBook(book);
  const pid = requirePageId(pageId);

  if (typeof assetText !== 'string' || typeof indexText !== 'string') {
    throw new Error('publishToGraph: assetText and indexText must be strings');
  }

  const assetPath = graphAssetPath(graphRoot, bookNum, pid);
  const indexPath = graphIndexPath(graphRoot);

  // Asset first (the data), then the manifest that points discovery at it.
  await writeFileAtomic(assetPath, assetText);
  await writeFileAtomic(indexPath, indexText);

  return { assetPath, indexPath };
}));

function resetBluetoothState() {
  clearAutoPick();
  isBluetoothDialogOpen = false;
  bluetoothCallback = null;
  discoveredDevices = [];
}

// Expose reset function for connection completion
ipcMain.on('bluetooth-connection-complete', () => {
  resetBluetoothState();
});

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Reload',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            // Reload throws away in-memory canvas/transcript state. It bypasses
            // the window 'close' gate, so confirm here too when there are
            // unsaved changes.
            if (mainWindow && confirmDiscardUnsaved()) mainWindow.reload();
          }
        },
        {
          label: 'Toggle Developer Tools',
          accelerator: 'CmdOrCtrl+Shift+I',
          click: () => {
            if (mainWindow) mainWindow.webContents.toggleDevTools();
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: 'Redo', accelerator: 'Shift+CmdOrCtrl+Z', role: 'redo' },
        { type: 'separator' },
        { label: 'Cut', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'Copy', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'Paste', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        { label: 'Select All', accelerator: 'CmdOrCtrl+A', role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+Plus', role: 'zoomIn' },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { label: 'Reset Zoom', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Toggle Fullscreen', accelerator: 'F11', role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About smartpen-bridge',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About',
              message: 'smartpen-bridge',
              detail: `Version: ${app.getVersion()}\n\nCaptures NeoSmartpen (Lamy Safari) handwriting, transcribes it with MyScript, and keeps your notebooks as plain JSON files in a folder you choose.\n\nDeveloped by Josh Gannon`,
              buttons: ['OK']
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// App lifecycle
app.on('ready', createWindow);

// ===== Graceful shutdown =====
// Releasing the BLE GATT link cleanly before teardown stops the Windows
// Bluetooth stack from caching a stale handle that blocks reconnection until a
// reboot. The window 'close' gate (in createWindow) drives this; the handlers
// below keep its state current and funnel every quit path through that one gate.

// Keep the close gate's mirror of the renderer's unsaved-changes state current.
ipcMain.on('unsaved-state-changed', (_event, hasUnsaved) => {
  rendererUnsaved = !!hasUnsaved;
});

// Visible, native confirmation shown before discarding unsaved work. Returns
// true if it's OK to proceed (discard), false to abort. No dialog when clean,
// so a normal close stays one click.
function confirmDiscardUnsaved() {
  if (!rendererUnsaved) return true;
  if (!mainWindow || mainWindow.isDestroyed()) return true;
  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'warning',
    buttons: ['Cancel', 'Discard & Close'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
    title: 'Unsaved Changes',
    message: 'You have unsaved changes.',
    detail: 'Strokes, transcript edits or sheet changes that aren’t saved will be lost if you continue.'
  });
  return choice === 1; // index 1 = "Discard & Close"
}

// ===== Claude's transcript edits (v3.18.0, docs/MCP-WRITE-SPEC.md) =====
// A localhost endpoint the MCP server posts edits to, started only while the
// renderer's setting "Allow Claude to edit transcripts" is on. Main forwards
// each request to the renderer, which runs the guards and saves through the
// app's one write path; main only checks the caller and the request's shape.
const mcpForwarder = mcpEndpoint.createForwarder({
  send: (msg) => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) {
      throw new Error('no window');
    }
    mainWindow.webContents.send('mcp:edit', msg);
  },
});
let mcpServer = null;     // { port, token, file, close } while running
let mcpStarting = null;   // the start in flight, so a second toggle waits for it

async function setMcpEndpointEnabled(on) {
  if (mcpStarting) await mcpStarting.catch(() => {});
  if (on && !mcpServer) {
    mcpStarting = mcpEndpoint.startEndpoint({
      userDataDir: app.getPath('userData'),
      version: app.getVersion(),
      forwarder: mcpForwarder,
      validate: { requireBookKey, requirePageId },
    });
    try {
      mcpServer = await mcpStarting;
    } finally {
      mcpStarting = null;
    }
  } else if (!on && mcpServer) {
    const s = mcpServer;
    mcpServer = null;
    await s.close();
  }
  return mcpServer ? { port: mcpServer.port } : null;
}

ipcMain.handle('mcp:setEnabled', ipcSafe(async (on) => setMcpEndpointEnabled(!!on)));
ipcMain.on('mcp:ready', (event) => {
  if (mainWindow && event.sender === mainWindow.webContents) mcpForwarder.setReady(true);
});
ipcMain.on('mcp:edit-result', (event, msg) => {
  if (!mainWindow || event.sender !== mainWindow.webContents || !msg) return;
  mcpForwarder.receive(msg.reqId, msg.result);
});
// The undo log: <userData>/mcp-edits/<bookKey>-<pageId>.jsonl, never in the data folder.
ipcMain.handle('mcp:editLog', ipcSafe(async (action, book, page, payload) => {
  const key = `${requireBookKey(book)}-${requirePageId(page)}`;
  return mcpEditLog.handle(app.getPath('userData'), action, key, payload);
}));

// Relink's MyScript runs (v3.21.0): <userData>/relink-cache/<bookKey>/<pageId>.json, never in the data folder.
ipcMain.handle('relink:cache', ipcSafe(async (action, book, page, entry) => {
  return relinkCache.handle(app.getPath('userData'), action, requireBookKey(book), requirePageId(page), entry);
}));

app.on('will-quit', () => {
  // Remove the endpoint file even when the quit skips the renderer.
  if (mcpServer) {
    const s = mcpServer;
    mcpServer = null;
    s.close().catch(() => {});
  }
});

// The renderer finished releasing the BLE link in response to 'app-before-quit'.
// Destroy now (faster than the gate's grace timer); window-all-closed then quits.
ipcMain.on('renderer-disconnect-complete', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
});

// Ctrl+Q, menu Exit, and Windows log-off arrive here. Route them through the
// same window 'close' gate so they get the unsaved-changes warning and the
// terminal teardown, rather than a separate path that could diverge.
app.on('before-quit', (event) => {
  if (isQuitting) return; // gate already ran — let the quit proceed
  if (!mainWindow || mainWindow.isDestroyed()) return;
  event.preventDefault();
  mainWindow.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}
