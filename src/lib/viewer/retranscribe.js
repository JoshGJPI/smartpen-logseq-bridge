/**
 * retranscribe — the one Re-transcribe… action (v4.0.0, V4-17), from the
 * reader's Transcript ⋯, the Editor's Pages-tab cards, the Review card and the
 * Transcripts tab. It always comes with Undo.
 *
 *  1. A page not on the canvas (the reader) is opened in the Editor first
 *     (load-into-editor.js, guarded like every other way there).
 *  2. stores/transcript-reset.js resetPageTranscript() unlinks its text lines'
 *     ink in memory (nothing on disk changes; refusals are logged as before).
 *  3. Any unsaved transcription of the page is dropped (its save would merge,
 *     not replace). Undo can't bring it back, so the user is asked first
 *     (v4.0.0 review fix); No leaves everything as it was.
 *  4. A toast says what to do next and offers Undo (undoResetPageTranscript),
 *     the same Undo the Transcripts tab shows while the page stays reset.
 */
import { get } from 'svelte/store';
import {
  resetPageTranscript, undoResetPageTranscript, resetRefusalText, isPageReset
} from '$stores/transcript-reset.js';
import { pageTranscriptions, clearPageTranscription } from '$stores/transcription.js';
import { strokes } from '$stores/strokes.js';
import { log } from '$stores/ui.js';
import { showToast } from '$stores/toast.js';
import { confirmAction } from '$stores/confirm.js';
import { pageNameNow } from '$stores/book-aliases.js';
import { plural } from '$lib/plural.js';

const onCanvas = (book, page) => get(strokes).some((s) => s && s.pageInfo
  && String(s.pageInfo.book) === String(book) && String(s.pageInfo.page) === String(parseInt(String(page), 10)));

/**
 * @param {string|number} book
 * @param {string|number} pageId
 * @param {{ record?: object|null, load?: (record: object) => Promise<string> }} [opts]
 *   record: the scan record, to open the page in the Editor when it isn't there;
 *   load: loadPageIntoEditor (injected, so this module doesn't import the stores index)
 * @returns {Promise<'reset'|'refused'|'cancelled'|'empty'>}
 */
export async function retranscribePage(book, pageId, { record = null, load = null } = {}) {
  const name = pageNameNow(book, pageId);
  if (!onCanvas(book, pageId) && record && load) {
    const r = await load(record);
    if (r === 'cancelled') return 'cancelled';
    if (r === 'failed') {
      showToast({ text: `Could not open ${name} in the Editor`, kind: 'error' });
      return 'refused';
    }
  }
  const pending = pendingKeysFor(book, pageId);
  if (pending.length && !(await confirmAction({
    title: `Re-transcribe ${name}?`,
    message: `${name} has an unsaved transcription from this session. Re-transcribing drops it, and Undo won't bring it back.`,
    confirmLabel: 'Drop it and re-transcribe',
    cancelLabel: 'Keep it',
    destructive: true
  }))) return 'cancelled';
  const n = await resetPageTranscript(book, pageId);
  if (n < 0) {
    const why = resetRefusalText(n, book, pageId);
    log(why, 'warning');
    showToast({ text: why, kind: 'warning' });
    return 'refused';
  }
  if (n === 0) {
    const why = `${name} has no ink on the canvas: open it in the Editor before you re-transcribe it`;
    log(why, 'warning');
    showToast({ text: why, kind: 'warning' });
    return 'empty';
  }
  for (const key of pendingKeysFor(book, pageId)) clearPageTranscription(key);
  log(`Re-transcribe ${name}: ${n} ${plural(n, 'stroke')} unlinked; the next Transcribe + Save replaces the saved transcript`, 'info');
  showToast({
    text: `${name} is ready to re-transcribe: select its ink, Transcribe, then Save to replace the text.`,
    kind: 'info',
    ms: 12000,
    undo: () => undoRetranscribe(book, pageId)
  });
  return 'reset';
}

/** The page's unsaved transcriptions (keys of pageTranscriptions). */
function pendingKeysFor(book, pageId) {
  const keys = [];
  for (const [key, t] of get(pageTranscriptions)) {
    if (t && t.pageInfo && String(t.pageInfo.book) === String(book) && Number(t.pageInfo.page) === parseInt(String(pageId), 10)) {
      keys.push(key);
    }
  }
  return keys;
}

/** Undo a Re-transcribe before its save: the ink links come back; the saved transcript was never touched. */
export function undoRetranscribe(book, pageId) {
  if (!isPageReset(String(book), String(pageId)) && !isPageReset(String(book), parseInt(String(pageId), 10))) return false;
  undoResetPageTranscript(book, pageId);
  log(`${pageNameNow(book, pageId)}: ink links restored; the saved transcript stays as it was`, 'info');
  return true;
}
