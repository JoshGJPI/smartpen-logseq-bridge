/**
 * When the header's capture buttons (Save, Undo, Delete, Clear, Transcribe)
 * is on screen.
 *
 * Those controls are dead weight while reading, so they stay out of the way
 * unless there is capture work to do. Each condition is a reason the bar has to
 * be reachable:
 *   - Editor is showing: that is where capture and editing happen.
 *   - A pen is connected: ink can arrive at any moment, to be saved and transcribed.
 *   - Canvas strokes are unsaved: Save must be one click away from every view,
 *     not hidden behind a mode switch. A Library transcript draft alone does NOT
 *     show it (v3.31.0, V4-03): the bar's Save saves the canvas, never a draft,
 *     which has its own Save in the transcript pane. The header's "Unsaved"
 *     button (`unsavedWork`) leads to the draft instead.
 *   - A transcription or offline transfer is running: its progress popup hangs
 *     off the bar, so hiding the bar would hide a job still in flight.
 *
 * Only the *rendering* is conditional. ActionBar stays mounted either way, since
 * it owns the save dialog and the in-flight handlers.
 *
 * @param {object} state
 * @param {'editor'|'book'} state.viewerMode
 * @param {boolean} [state.penConnected]
 * @param {boolean} [state.unsavedChanges]
 * @param {boolean} [state.busy] - transcribing or importing from the pen
 * @returns {boolean}
 */
export function shouldShowCaptureBar({
  viewerMode,
  penConnected = false,
  unsavedChanges = false,
  busy = false
}) {
  return viewerMode === 'editor'
    || !!penConnected
    || !!unsavedChanges
    || !!busy;
}

/**
 * What the header's "Unsaved" button leads to (v3.31.0, V4-03), or null when it is hidden.
 * Transcript drafts come first: they are the work a route away would drop.
 * @param {object} state
 * @param {Iterable<string>} [state.dirtyPages] - viewerDirtyPages keys, "<book>:<pageId>"
 * @param {boolean} [state.unsavedChanges] - canvas changes
 * @param {boolean} [state.inEditor] - the canvas is on screen, with its own Save dot, so it isn't listed
 * @returns {null|{ drafts: Array<{book: string, pageId: string}>, canvas: boolean,
 *   target: {kind: 'draft', book: string, pageId: string}|{kind: 'canvas'} }}
 */
export function unsavedWork({ dirtyPages = [], unsavedChanges = false, inEditor = false } = {}) {
  const drafts = [...dirtyPages].map((k) => {
    const i = String(k).indexOf(':');
    return { book: String(k).slice(0, i), pageId: String(k).slice(i + 1) };
  }).filter((d) => d.book && d.pageId);
  const canvas = !!unsavedChanges && !inEditor;
  if (!drafts.length && !canvas) return null;
  return { drafts, canvas, target: drafts.length ? { kind: 'draft', ...drafts[0] } : { kind: 'canvas' } };
}

/**
 * The button's words: "Unsaved: JPI Dotted · P42 transcript", "Unsaved: 2 transcripts + canvas".
 * @param {ReturnType<typeof unsavedWork>} work
 * @param {(book: string, pageId: string) => string} nameOf - a page's display name (D2)
 */
export function unsavedLabel(work, nameOf = (b, p) => `B${b}/P${p}`) {
  if (!work) return '';
  const parts = [];
  if (work.drafts.length === 1) parts.push(`${nameOf(work.drafts[0].book, work.drafts[0].pageId)} transcript`);
  else if (work.drafts.length > 1) parts.push(`${work.drafts.length} transcripts`);
  if (work.canvas) parts.push('canvas');
  return `Unsaved: ${parts.join(' + ')}`;
}
