/**
 * electron/scan-cache.cjs: the scan reads only the page files that changed, and never trusts another build's records.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';

const require = createRequire(import.meta.url);
const { codeStamp, cachePath, readScanCache, scanWithCache, writeScanCache } = require('../../../electron/scan-cache.cjs');

let dir, files;
const readMeta = vi.fn(async (f) => ({ text: fs.readFileSync(f.path, 'utf8') }));
const texts = (r) => r.metas.map((m) => m.meta.text);

beforeEach(() => {
  readMeta.mockClear();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-cache-'));
  files = ['a', 'b', 'c'].map((k) => ({ key: `1/${k}`, path: path.join(dir, `${k}.json`) }));
  files.forEach((f) => fs.writeFileSync(f.path, f.key));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

async function scanTwice(between = () => {}, stamp2 = 's') {
  const first = await scanWithCache(files, new Map(), readMeta);
  await writeScanCache(dir, '/root', 's', first.entries);
  between();
  readMeta.mockClear();
  return scanWithCache(files, await readScanCache(dir, '/root', stamp2), readMeta);
}

describe('scan cache', () => {
  it('reads nothing the second time, in the same order', async () => {
    const again = await scanTwice();
    expect(again.read).toBe(0);
    expect(readMeta).not.toHaveBeenCalled();
    expect(texts(again)).toEqual(['1/a', '1/b', '1/c']);
  });

  it('reads a changed file again, by size or by time alone', async () => {
    const bySize = await scanTwice(() => fs.writeFileSync(files[1].path, 'longer text'));
    expect([bySize.read, texts(bySize)[1]]).toEqual([1, 'longer text']);
    const byTime = await scanTwice(() => {
      fs.writeFileSync(files[2].path, 'X/c!'.slice(0, fs.statSync(files[2].path).size));
      fs.utimesSync(files[2].path, new Date(), new Date(Date.now() + 5000));
    });
    expect([byTime.read, texts(byTime)[2]]).toEqual([1, 'X/c']);
  });

  it('drops a file that is gone, reads a new one, and goes on past one that fails', async () => {
    const onError = vi.fn();
    const first = await scanWithCache(files, new Map(), readMeta);
    fs.unlinkSync(files[0].path);
    const r = await scanWithCache([...files, { key: '1/d', path: path.join(dir, 'd.json') }], first.entries, readMeta, { onError });
    expect(texts(r)).toEqual(['1/b', '1/c']);
    expect([...r.entries.keys()]).toEqual(['1/b', '1/c']);
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('ignores records built by other code, another folder, or a corrupt file', async () => {
    expect((await scanTwice(() => {}, 'other code')).read).toBe(3);
    expect((await readScanCache(dir, '/elsewhere', 's')).size).toBe(0);
    fs.writeFileSync(cachePath(dir, '/root'), '{half');
    expect((await readScanCache(dir, '/root', 's')).size).toBe(0);
    expect(codeStamp(['a', 'b'])).not.toBe(codeStamp(['ab']));
  });
});
