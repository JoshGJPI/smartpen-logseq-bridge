/**
 * settings-results.js: the result line shown under Test keys and Use / Verify (v4.0.0, V4-15).
 *
 * Both used to report only to the Activity log, which sat behind the Settings panel they were run
 * from. The line says what happened where the button is; the log still gets its entry.
 * A result: `{ ok: boolean, text: string }`.
 */
import { myscriptMessage } from './myscript-errors.js';
import { folderName } from './settings-sections.js';

/** "0.4 s" (one decimal; under 0.1 s reads "0.1 s"). */
export function secondsText(ms) {
  const s = Math.max(0.1, (Number(ms) || 0) / 1000);
  return `${s < 10 ? s.toFixed(1) : Math.round(s)} s`;
}

/**
 * Test keys.
 * @param {{ success?: boolean, status?: number, error?: string }} result  testMyScriptCredentials(),
 *   or `{ error }` when the call threw (already in plain words)
 * @param {number} ms  how long MyScript took to answer
 */
export function keysResultLine(result, ms) {
  if (result && result.success) return { ok: true, text: `✓ Keys work (MyScript answered in ${secondsText(ms)})` };
  if (result && result.error) return { ok: false, text: `✕ Couldn't test the keys: ${result.error}` };
  const status = Number(result && result.status) || 0;
  // Already in Settings: the rejection needs no "check them in Settings".
  if (status === 401 || status === 403) return { ok: false, text: `✕ MyScript rejected the keys (${status})` };
  return { ok: false, text: `✕ ${myscriptMessage(status)}` };
}

/**
 * Use / Verify / Browse on a folder field (lib/folder-draft.js verifyFolderDraft()).
 * @param {{ ok: boolean, apply?: boolean, path: string, reason?: string, error?: string }} res
 * @param {number} ms
 */
export function folderResultLine(res, ms) {
  if (!res) return null;
  if (res.ok) {
    const name = folderName(res.path) || res.path;
    return { ok: true, text: res.apply ? `✓ Now using ${name}` : `✓ ${name} answers (${secondsText(ms)})` };
  }
  if (res.reason === 'empty') return { ok: false, text: '✕ Type a folder first' };
  if (res.reason === 'error') return { ok: false, text: `✕ Couldn't check the folder: ${res.error || 'unknown error'}` };
  return { ok: false, text: `✕ Can't reach ${res.path}` };
}
