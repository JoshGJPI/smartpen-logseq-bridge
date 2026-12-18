// What the library scan read from each page file, kept between launches so a start reads only the pages that changed.
//
// The scan needs a page's transcript lines and stroke count, and gets them by reading the whole file, ink included
// (hundreds of MB over a library). An entry is reused only when the file's mtime AND size still match, as the
// capture-date index does; every app write goes through writeFileAtomic's rename, which changes the mtime.
//
// Lives in <userData>/scan-cache/, one file per data folder, NEVER in the data folder: it is this computer's own copy,
// safe to delete, and a cache written by one computer says nothing about another's file times. `stamp` names the code
// that built the entries (main.cjs hashes the builders' source), so an app version that reads pages differently
// never reuses an older one's records. Failing to read or write it only means a full scan.

const fsp = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

const hash = (text) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);

/** The stamp for the code in `parts` (function sources, module text). */
function codeStamp(parts) {
  return hash((parts || []).map(String).join('\n\u0000\n'));
}

function cachePath(userData, root) {
  return path.join(userData, 'scan-cache', `${hash(path.resolve(root).toLowerCase())}.json`);
}

/** @returns {Promise<Map<string, {mtimeMs:number, size:number, meta:object}>>} empty when missing, corrupt or another stamp's */
async function readScanCache(userData, root, stamp) {
  try {
    const parsed = JSON.parse(await fsp.readFile(cachePath(userData, root), 'utf8'));
    if (parsed && parsed.stamp === stamp && parsed.pages && typeof parsed.pages === 'object') return new Map(Object.entries(parsed.pages));
  } catch { /* no cache: a full scan */ }
  return new Map();
}

const validEntry = (e, st) => !!(e && e.meta && typeof e.meta === 'object' && e.mtimeMs === st.mtimeMs && e.size === st.size);

/**
 * Every file's meta, in the files' order, reading only those whose entry doesn't match. Unreadable files are left out.
 * @param {Array<{key:string, path:string}>} files
 * @param {Map} cache
 * @param {(file) => Promise<object>} readMeta
 * @param {{concurrency?: number, onError?: (file, err) => void}} [opts]
 * @returns {Promise<{metas: Array<{file, meta}>, entries: Map, read: number}>}
 */
async function scanWithCache(files, cache, readMeta, { concurrency = 8, onError = () => {} } = {}) {
  const results = new Array(files.length).fill(null);
  let next = 0, read = 0;
  async function worker() {
    while (next < files.length) {
      const i = next++;
      const file = files[i];
      try {
        // Stat BEFORE the read: a page saved in between leaves an old mtime here, so it is read again next time.
        const st = await fsp.stat(file.path);
        const hit = cache.get(file.key);
        if (validEntry(hit, st)) { results[i] = hit; continue; }
        const meta = await readMeta(file);
        read++;
        results[i] = { mtimeMs: st.mtimeMs, size: st.size, meta };
      } catch (err) {
        onError(file, err);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  const metas = [], entries = new Map();
  files.forEach((file, i) => {
    if (!results[i]) return;
    metas.push({ file, meta: results[i].meta });
    entries.set(file.key, results[i]);
  });
  return { metas, entries, read };
}

/** Best effort: temp file then rename. */
async function writeScanCache(userData, root, stamp, entries) {
  const target = cachePath(userData, root);
  const tmp = `${target}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.writeFile(tmp, JSON.stringify({ stamp, pages: Object.fromEntries(entries) }));
    await fsp.rename(tmp, target);
    return true;
  } catch (err) {
    await fsp.unlink(tmp).catch(() => {});
    console.warn('[storage] could not keep the scan cache:', err.message);
    return false;
  }
}

module.exports = { codeStamp, cachePath, readScanCache, scanWithCache, writeScanCache };
