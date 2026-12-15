/**
 * review-request.js: open the Edit transcript dialog on a page's waiting transcription from outside the
 * Transcripts tab (the Timeline's live pen window and its toast, docs/TIMELINE-LIVE-PEN-SPEC.md).
 *
 * transcription/ReviewRequestHost.svelte, mounted once in App, answers with the same ReviewEditorHost the
 * Transcripts tab uses, so the dialog and its edits outlast whatever asked for it.
 */
import { writable } from 'svelte/store';

/** { pageKey, n }: the transcription store's page key; n counts requests, 0 = none yet. */
export const reviewRequest = writable({ pageKey: null, n: 0 });

export function requestReview(pageKey) {
  reviewRequest.update((r) => ({ pageKey, n: r.n + 1 }));
}
