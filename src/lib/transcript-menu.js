/**
 * transcript-menu — the one Transcript ⋯ menu and the one Page ⋯ menu
 * (v4.0.0, V4-17). Pure: which items a page offers, each with a "when to use"
 * line and, when it can't be used now, the reason. The reader (TranscriptPane,
 * PageHeader) and the Editor's Pages-tab cards (PageCard) draw the same list;
 * each host only wires the ids to its own actions.
 *
 * Transcript ⋯, in this order:
 *   edit          Edit lines…       merge, split, delete, move
 *   relink        Relink…           keep the text, find each line's ink
 *   retranscribe  Re-transcribe…    read the ink again, replace the text (Undo until saved)
 *   sketch        Mark sketch       a drawing becomes a sketch line
 *   copy          Copy as markdown  the whole transcript, for LogSeq
 *
 * Page ⋯: Open in Editor · Print this page… · Add to (Remove from) print list ·
 * Open print list (N)… · Relink again… (only on a page already linked).
 */

export const TRANSCRIPT_ITEMS = ['edit', 'relink', 'retranscribe', 'sketch', 'copy'];

const LABELS = {
  edit: 'Edit lines…',
  relink: 'Relink…',
  retranscribe: 'Re-transcribe…',
  sketch: 'Mark sketch',
  copy: 'Copy as markdown'
};

const HINTS = {
  edit: 'Merge, split, delete, move',
  relink: 'Keep the text, find each line’s ink',
  retranscribe: 'Read the ink again, replace the text',
  sketch: 'A drawing becomes a sketch line',
  copy: 'The whole transcript, for LogSeq'
};

/**
 * @param {object} ctx
 * @param {boolean} ctx.hasLines   the transcript has a line with text (or a sketch)
 * @param {boolean} ctx.hasInk     the page has saved strokes
 * @param {boolean|null} [ctx.trusted]  lines linked to ink (isTrustworthyTranscript); null = unknown
 * @param {boolean} [ctx.suffixed]  a letter-suffixed page (P151b): the Editor can't re-transcribe it
 * @param {boolean} [ctx.myscript]  MyScript keys are set (Re-transcribe needs them to finish)
 * @param {boolean} [ctx.editEmpty] Edit lines… may start a transcript on an empty page (the reader)
 * @param {string}  [ctx.sketchOff] why Mark sketch can't start here ('' = it can)
 * @param {string}  [ctx.lock]      why the page's writes wait now (an open editor, a draft); Copy is never locked
 * @returns {Array<{ id: string, label: string, hint: string, disabled: boolean, reason: string }>}
 */
export function transcriptMenuItems(ctx = {}) {
  const { hasLines = false, hasInk = false, trusted = null, suffixed = false, myscript = true,
    editEmpty = false, sketchOff = '', lock = '' } = ctx;
  const why = {
    edit: !hasLines && !editEmpty ? 'No transcript yet: transcribe the page first' : '',
    relink: !hasLines ? 'No transcript lines to relink'
      : !hasInk ? 'No ink on this page'
        : trusted === true ? 'Already linked to its ink (Page ⋯ → Relink again…)' : '',
    retranscribe: !hasInk ? 'No ink on this page to read'
      : suffixed ? 'A letter-suffixed page can’t be re-transcribed in the Editor: use Relink… or Edit lines…'
        : !myscript ? 'Add MyScript keys in Settings first' : '',
    sketch: !hasInk ? 'No ink on this page' : sketchOff || '',
    copy: !hasLines ? 'Nothing to copy: the transcript is empty' : ''
  };
  return TRANSCRIPT_ITEMS.map((id) => {
    const reason = why[id] || (id !== 'copy' && lock ? lock : '');
    return { id, label: LABELS[id], hint: HINTS[id], disabled: !!reason, reason };
  });
}

/**
 * @param {object} ctx
 * @param {boolean} [ctx.listed]       the page is on the print list
 * @param {number}  [ctx.printCount]   pages on the print list
 * @param {boolean} [ctx.relinkAgain]  the page is linked and has lines and ink
 * @param {boolean} [ctx.print]        printing is offered (a page reference exists)
 * @returns {Array<{ id: string, label: string, hint?: string }>}
 */
export function pageMenuItems(ctx = {}) {
  const { listed = false, printCount = 0, relinkAgain = false, print = true, sketch = false } = ctx;
  const out = [{ id: 'editor', label: 'Open in Editor', hint: 'Its ink on the canvas, to select, transcribe or fix' }];
  // The Ink view has no Transcript ⋯, so Mark sketch is offered here (LIB-05).
  if (sketch) out.push({ id: 'sketch', label: 'Mark sketch', hint: 'Draw a box around a drawing; it becomes a sketch line' });
  if (print) {
    out.push({ id: 'print', label: 'Print this page…' });
    out.push(listed ? { id: 'unlist', label: 'Remove from print list' } : { id: 'list', label: 'Add to print list' });
    if (printCount > 0) out.push({ id: 'printList', label: `Open print list (${printCount})…` });
  }
  if (relinkAgain) out.push({ id: 'relinkAgain', label: 'Relink again…', hint: 'Find each line’s ink again; lines and tasks are kept' });
  return out;
}

/**
 * Menu items for OverflowMenu from a list above and the host's actions
 * (`{ [id]: () => void }`). A disabled item shows its reason as its hint, so
 * the reason is read without hovering. Ids the host has no action for are
 * left out.
 */
export function toOverflowItems(items, actions) {
  return (items || []).filter((it) => typeof (actions || {})[it.id] === 'function').map((it) => ({
    label: it.label,
    hint: it.disabled ? it.reason : it.hint || '',
    title: it.disabled ? it.reason : null,
    disabled: !!it.disabled,
    onSelect: () => actions[it.id]()
  }));
}
