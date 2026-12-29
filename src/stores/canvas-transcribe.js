/**
 * canvas-transcribe — the Editor's Transcribe: sends each page's unlinked
 * strokes (of the selection, else the whole canvas) to MyScript, one page per
 * request, and keeps the result per page in stores/transcription.js for the
 * save. `transcriptionProgress` drives ActionBar's progress popup.
 */
import { writable, get } from 'svelte/store';
import { setPageTranscription, setIsTranscribing } from './transcription.js';
import { hasMyScriptCredentials, getMyScriptCredentials } from './settings.js';
import { canvasOrientations } from './canvas-orientations.js';
import { contextInkPageKeys } from './context-ink.js';
import { log, setActiveTab, revealLeftPanel } from './ui.js';
import { viewerMode } from './viewer.js';
import { pageNameNow } from './book-aliases.js';
import { transcribeStrokes } from '$lib/myscript-api.js';
import { myscriptFailureKind, describeMyScriptFailure, stopsBatch, batchStopText } from '$lib/myscript-errors.js';
import { setMyScriptFailure, clearMyScriptFailure, noteMyScriptRequest } from './myscript-status.js';
import { rotationFor, rotateCanvasStrokes } from '$lib/page-orientation.js';
import { groupStrokesForTranscription, countPartlyLoadedPages, pageStrokesToSend } from '$lib/canvas-save-plan.js';
import { strokes as canvasStrokes } from './strokes.js';
import { deletedIndices } from './pending-changes.js';
import { plural } from '$lib/plural.js';
import { debug } from '$lib/debug.js';

const IDLE = Object.freeze({
  active: false,
  currentPage: 0,
  totalPages: 0,
  currentBook: 0,
  currentPageNum: 0,
  successCount: 0,
  errorCount: 0,
  elapsedSeconds: 0
});

/** The running transcription, for the progress popup. */
export const transcriptionProgress = writable({ ...IDLE });

/**
 * Transcribe `strokesToSend`. Pages whose strokes are all linked already are
 * skipped; a page that fails is logged and the rest carry on.
 *
 * @param {Array} strokesToSend  the selected strokes, else every canvas stroke
 * @param {{ selection?: boolean, keepTab?: boolean }} [opts]  selection: they are one (log wording);
 *   keepTab: leave the left panel on its tab (the Timeline's live window shows the result itself)
 * @returns {Promise<{ done: number, failed: number, message: string|null }>}  pages; message: the last
 *   failure, in plain words. Both 0 when nothing was sent
 */
export async function transcribeCanvas(strokesToSend, { selection = false, keepTab = false } = {}) {
  const outcome = { done: 0, failed: 0, message: null };
  if (!get(hasMyScriptCredentials)) {
    log('Add MyScript credentials in Settings to transcribe', 'warning');
    return outcome;
  }
  if (!strokesToSend || strokesToSend.length === 0) {
    log('No strokes available for transcription', 'warning');
    return outcome;
  }

  // A date-range load puts only part of a page on the canvas, and MyScript only
  // ever sees what is loaded: a real transcript of a partial page, merged into
  // the stored one. Worth saying out loud rather than discovering later.
  const partial = countPartlyLoadedPages(strokesToSend, get(contextInkPageKeys));
  if (partial > 0) {
    log(
      `${partial} ${plural(partial, 'page is', 'pages are')} only partly loaded (date range) — `
      + 'transcription will cover the loaded strokes only',
      'warning'
    );
  }

  const pages = [...groupStrokesForTranscription(strokesToSend).entries()]
    .filter(([, p]) => p.untranscribedStrokes.length > 0);
  const totalPages = pages.length;
  if (totalPages === 0) {
    log(`All ${selection ? 'selected ' : ''}strokes have already been transcribed`, 'info');
    return outcome;
  }

  setIsTranscribing(true);
  const totalUntranscribed = pages.reduce((sum, [, p]) => sum + p.untranscribedStrokes.length, 0);
  log(`Transcribing ${totalUntranscribed} untranscribed ${selection ? 'selected ' : ''}${plural(totalUntranscribed, 'stroke')} from ${totalPages} ${plural(totalPages, 'page')}…`, 'info');

  const startTime = Date.now();
  transcriptionProgress.set({ ...IDLE, active: true, totalPages });
  const tick = setInterval(() => {
    transcriptionProgress.update((p) => ({ ...p, elapsedSeconds: Math.floor((Date.now() - startTime) / 1000) }));
  }, 1000);

  try {
    const { appKey, hmacKey } = getMyScriptCredentials();
    let successCount = 0;
    let errorCount = 0;
    let stopped = null;

    for (const [index, [pageKey, pageData]] of pages.entries()) {
      const { book, page } = pageData.pageInfo;
      transcriptionProgress.update((p) => ({ ...p, currentPage: index + 1, currentBook: book, currentPageNum: page }));

      try {
        log(`Transcribing ${pageData.untranscribedStrokes.length} new ${plural(pageData.untranscribedStrokes.length, 'stroke')} on ${pageNameNow(book, page)}…`, 'info');

        // A page written with the notebook sideways is sent turned upright
        // (copies; the canvas keeps raw Ncode), or MyScript reads it as
        // vertical scribble. Its yBounds then come back in that upright frame,
        // so the turned copies are also what the batch origin is measured on,
        // and the rotation rides on the transcription for the save-time
        // stroke match (save-page.js strokesInTranscriptionFrame).
        const rotation = rotationFor(get(canvasOrientations), book, page);
        const sentStrokes = rotateCanvasStrokes(pageData.untranscribedStrokes, rotation);

        noteMyScriptRequest();
        const result = await transcribeStrokes(sentStrokes, appKey, hmacKey);
        clearMyScriptFailure();

        // The strokes actually sent are passed so only they get linked on save.
        setPageTranscription(
          pageKey,
          rotation ? { ...result, rotation } : result,
          pageData.pageInfo,
          pageData.allStrokes.length,
          sentStrokes
        );

        const lineCount = result.lines?.length || 0;
        log(`✓ ${pageNameNow(book, page)}: ${result.text?.length || 0} characters, ${lineCount} ${plural(lineCount, 'line')}`, 'success');
        successCount++;
        outcome.done++;
        transcriptionProgress.update((p) => ({ ...p, successCount }));
      } catch (error) {
        // Plain words in the log, the raw body only in the debug trace (V4-10).
        const message = describeMyScriptFailure(error);
        log(`✗ Failed to transcribe ${pageNameNow(book, page)}: ${message}`, 'error');
        if (error && error.body) debug('[transcribe] MyScript said', error.status, error.body);
        errorCount++;
        outcome.failed++;
        outcome.message = message;
        transcriptionProgress.update((p) => ({ ...p, errorCount }));
        // Bad keys, the limit or no connection fail every later page too: stop and say so.
        const kind = myscriptFailureKind(error);
        if (stopsBatch(kind)) {
          stopped = { kind, message, where: 'Transcribe', done: successCount, left: totalPages - index - 1 };
          break;
        }
      }
    }

    // The Editor's panel starts closed, so a result opens it; elsewhere (you moved on meanwhile) only the tab changes.
    if (!keepTab) (successCount > 0 && get(viewerMode) === 'editor' ? revealLeftPanel : setActiveTab)('transcription');
    if (successCount > 0) log(`Transcription complete: ${successCount}/${totalPages} ${plural(totalPages, 'page')} successful`, 'success');
    if (errorCount > 0) log(`${errorCount} ${plural(errorCount, 'page')} failed to transcribe`, 'error');
    if (stopped) {
      setMyScriptFailure(stopped);
      log(`Transcribe stopped: ${stopped.message} ${batchStopText(stopped.done, stopped.left)}`, 'error');
    } else if (errorCount > 0) {
      setMyScriptFailure({ kind: 'other', message: `${errorCount} of ${totalPages} ${plural(totalPages, 'page')} failed to transcribe (see the Activity Log).`, where: 'Transcribe', done: successCount, left: 0 });
    }
  } catch (error) {
    log(`Transcription failed: ${error.message}`, 'error');
    outcome.message = error.message;
  } finally {
    clearInterval(tick);
    transcriptionProgress.set({ ...IDLE });
    setIsTranscribing(false);
  }
  return outcome;
}

/**
 * Transcribe one page's canvas ink (TR-14: the Transcripts tab's re-transcribe row, "Transcribe this
 * page"). The same run as the header's Transcribe, limited to that page; the result waits for review
 * and Save like any other.
 */
export async function transcribeCanvasPage(book, page) {
  return transcribeCanvas(pageStrokesToSend(get(canvasStrokes), get(deletedIndices), book, page));
}

