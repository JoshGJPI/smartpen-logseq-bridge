/**
 * live-transcribe — the live pen window's Transcribe (docs/TIMELINE-LIVE-PEN-SPEC.md, "Transcribe").
 *
 * What is sent is lib/live-ink.js liveTranscribePlan(); the run is the Editor's own, transcribeCanvas(),
 * and its result waits for Save in pageTranscriptions like any other. Kept here is what the window says
 * about it, per page, because the window can be gone before the run ends (the pen disconnects).
 * The Edit transcript dialog opens on the result as it arrives (Josh, 2026-12-15).
 */
import { writable, get } from 'svelte/store';
import { liveTranscribePlan } from '$lib/live-ink.js';
import { transcriptionPageKey } from '$lib/canvas-save-plan.js';
import { rotationFor } from '$lib/page-orientation.js';
import { plural } from '$lib/plural.js';
import { isTypingTarget, modalOpen } from '$lib/left-panel.js';
import { strokes } from './strokes.js';
import { deletedIndices } from './pending-changes.js';
import { pageTranscriptions, isTranscribing } from './transcription.js';
import { transcribeCanvas } from './canvas-transcribe.js';
import { isPageReset } from './transcript-reset.js';
import { pageOrientations } from './orientation.js';
import { pageNameNow } from './book-aliases.js';
import { confirmAction } from './confirm.js';
import { showToast } from './toast.js';
import { requestReview } from './review-request.js';
import { requestCanvasSave } from './save-request.js';
import { liveWindow, liveView } from './live-ink.js';

/**
 * Per live page key: { note, failed, inkCount, leftOut, stats, sentIds }.
 *   note: a refusal or failure to show, else null; inkCount: the page's strokes when it was said
 *   leftOut (start times), stats: the decorative ink its last run left out; sentIds: that run's
 *   transcribedStrokeIds, so a run made in the Editor since isn't described by these
 */
export const liveRuns = writable(new Map());

/** The live page key being transcribed from the window, or null. */
export const liveRunning = writable(null);

const note = (key, run) => liveRuns.update((m) => new Map(m).set(key, { note: null, failed: false, ...run }));

const REFUSALS = {
  nothing: 'Nothing new to transcribe',
  reset: 'This page is waiting to be re-transcribed whole. Transcribe it in the Editor.'
};

/** Transcribe the page the window shows. Resolves when the run ends, wherever the window is by then. */
export async function transcribeLivePage() {
  const { page, sitting } = get(liveWindow);
  if (!page || get(isTranscribing) || get(liveRunning)) return;
  const { key, pageInfo } = page;
  const { book, page: number } = pageInfo;
  const storeKey = transcriptionPageKey(pageInfo);
  const plan = () => liveTranscribePlan({
    strokes: get(strokes), deleted: get(deletedIndices), pageKey: key, starts: sitting.starts,
    waiting: get(pageTranscriptions).get(storeKey) || null, reset: isPageReset(book, number),
    rotation: rotationFor(get(pageOrientations), book, number)
  });

  let p = plan();
  if (p.refusal) {
    note(key, { ...get(liveRuns).get(key), note: REFUSALS[p.refusal], failed: false, inkCount: page.strokes.length });
    return;
  }
  if (p.confirm) {
    const yes = await confirmAction({
      title: 'Replace your edits?',
      message: `You edited ${pageNameNow(book, number)}'s new transcript and haven't saved it. Transcribing again replaces those edits. `
        + 'To keep them, save first: after that only the new ink is sent, and its lines are added.',
      confirmLabel: 'Transcribe again',
      cancelLabel: 'Keep my edits'
    });
    if (!yes || get(isTranscribing)) return;
    p = plan(); // the question may have stood open while the page was saved or written on
    if (p.refusal) {
      note(key, { ...get(liveRuns).get(key), note: REFUSALS[p.refusal], failed: false, inkCount: page.strokes.length });
      return;
    }
  }

  liveRunning.set(key);
  try {
    const outcome = await transcribeCanvas(p.send, { selection: true, keepTab: true });
    const waiting = get(pageTranscriptions).get(storeKey) || null;
    if (outcome.done) {
      note(key, {
        leftOut: new Set(p.leftOut.map((s) => Number(s.startTime))), stats: p.stats,
        sentIds: waiting && waiting.transcribedStrokeIds
      });
    } else {
      // The ink and any earlier result are as they were.
      note(key, { ...get(liveRuns).get(key), note: outcome.message || 'Nothing was transcribed', failed: true });
    }
    const opened = canOpenReview(waiting, outcome);
    if (opened) requestReview(storeKey);
    else if (get(liveView) === 'away') sayElsewhere(pageNameNow(book, number), storeKey, outcome, waiting);
  } finally {
    liveRunning.set(null);
  }
}

/**
 * Open the dialog on the result? Not with no lines to correct, and never over another dialog (its edits
 * would be behind this one) or under someone's typing: then Review… in the window, or the toast, does it.
 */
function canOpenReview(waiting, outcome) {
  if (!outcome.done || !waiting || !waiting.lines || !waiting.lines.length) return false;
  return !modalOpen() && !isTypingTarget(document.activeElement);
}

/** The window went during the run, and the dialog couldn't open on the result. */
function sayElsewhere(name, storeKey, outcome, waiting) {
  if (!outcome.done) {
    showToast({ text: `${name}: ${outcome.message || 'nothing was transcribed'}`, kind: 'error' });
    return;
  }
  const n = waiting && waiting.lines ? waiting.lines.length : 0;
  showToast({
    text: `${name}: ${n} ${plural(n, 'line')} transcribed, not saved`,
    kind: 'success',
    actions: [
      { label: 'Review…', run: () => requestReview(storeKey) },
      { label: 'Save…', run: requestCanvasSave }
    ],
    ms: 15000
  });
}
