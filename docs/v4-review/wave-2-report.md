# Wave 2 report: One vocabulary (V4-13), v3.32.0

Branch `claude/modest-taussig-36db80`, fast-forwarded onto Wave 1 (`claude/v4-wave-1-28933d`, 3.31.0), then the
v3.32.0 commits. Labels only: no id, stored value, store, localStorage key, file name or sidecar schema changed, and no
control moved. `npm test` on the final tree: 120 files / 2,506 tests, all passing. Not
run in the app (no Electron from this session); see the manual check list.

## The shared pieces

- `utils/formatting.js`: `notebookName(book, aliases, { volume })` and `volumeLabel(book)` (new), `pageLabel()` now
  built on `notebookName()`. `setKnownVolumes()` records which NCode books have a Vol 2, fed from `knownBookIds` in
  `stores/book-aliases.js`, which also hands `bookAliases` a fresh copy when that set changes so labels redraw.
  `formatBookName()` is untouched (the MCP uses it).
- `stores/book-aliases.js`: `pageNameNow()` / `notebookNameNow()` for stores, logs and toasts.
- Test: `src/lib/__tests__/notebook-names.test.js` (Vol 1 rule, own volume names, raw key, `formatBookName` unchanged).

## Per row

| # | Concept → v4 term | Status | Where (main files) |
|---|---|---|---|
| 1 | Page name → "JPI Dotted · P42", raw key in tooltips | Done | PageSpreadView, ReaderSpread, PageHeader (tooltip "name (key)"), OrientationControl, TranscriptPane, PageCard, BookAccordion, PageSelector, PointEditPanel, RetimeDialog, CanvasPageTags, CanvasSearch, SaveChangeRow, ExportSvgDialog, DuplicateStrokesDialog, CreatePageDialog, TaskRow, MentionedPages, TagBlocksList, TagSketches, PageTile, TagSuggestionQueue, task toast (`taskChangeLabel` takes a name), TranscriptionView, RelinkDialog, RelinkOldDialog, MakeSketchDialog, ConvertTaskBoxesDialog, RetranscribePages, SearchResultCard, SavedTranscriptEditor, HistoryButtons (`lib/view-history.js`), Print list / picker / `stores/print.js`, SearchResults, CaptureProgress, DatesTab, FeedDay, FeedCard; logs in stores canvas, canvas-save, canvas-transcribe, duplicate-strokes, relink, sketch-lines, tasks, mcp-edits (app side), transcript-reset, load-page, load-range |
| 2 | Notebook | Done | SpreadToolbar order, BookViewer / ReaderSpread "End of notebook", CanvasControls order, StrokeList, BookFilterMenu, BooksTab, CaptureProgress, pen dialogs and pen-sdk logs, volumes log |
| 3 | Vol N (Vol 1 when a Vol 2 exists) | Done | formatter; NotebookCard / NotebookPages chips (`volumeLabel`); BooksTab ("New Vol N", "Vol 1" tag), BookTypeField "(from Vol 1)", Editor volume select and logs |
| 4 | Open in Editor / Load … into Editor / Load all… | Done | PageHeader ✎, PageCard, SearchResultCard, TranscriptLines tooltip, TranscriptStrokePreview, BookAccordion "Load all…", EditorEmptyState "Open pages in Editor…" |
| 5 | Remove from canvas / Close all pages / Show | Done | PageSelector (✕, "Show:"), ActionBar Clear → Close all pages (label, aria, confirm, log), PageCard "remove it from the canvas to open it again" |
| 6 | Import from pen | Done | PenChip, CaptureProgress, pen-sdk logs (Wave 1 did the dialogs) |
| 7 | Re-transcribe… | Done | PageCard, TranscriptionView icon, RetranscribePages, `resetRefusalText`, `relinkRefusal`, `sketchRefusal`; "block associations" gone |
| 8 | Edit… / "Edit transcript"; Save writes, Apply stages | Done | TranscriptionView "Edit…", RetranscribePages, PageCard "Edit…"; `confirmLabel` prop on TranscriptionEditorModal / TranscriptEditorFooter (default Apply, SavedTranscriptEditor passes Save). Library inline Edit stays "Edit" |
| 9 | Not text / Transcribe again; Mark as Not text / Clear Not text | Done | DeletedInkChoice, RelinkDialog checkbox, RelinkRows "Leave unlinked" → Transcribe again (value `LEFTOVER_LEAVE` unchanged), SelectionTranscriptMenu |
| 10 | Sketch words | Done | StrokeCanvas "Make sketch…", SketchMarkLayer (Remove N, Leave in #N / Take into sketch), MakeSketchDialog (Take into sketch; "a sketch line labelled “X”" instead of `[sketch] X`), SearchResultCard ("Sketch: X"), delete-lines "Remove the sketch", sketch-lines log |
| 11 | Pressure ink checkbox + Pressure ink style… | Done | SketchActions (one checkbox, indeterminate when mixed, same mark / unmark calls), SketchStylePopover button, status line, PageSelector, SaveChangeRow ("Pressure ink / Not text": that bucket counts both), SketchStyleSettings |
| 12 | Copies | Done | StrokeCanvas (Save copies as page…, Discard copies, "Deleted n copies"), RetimeDialog, Duplicate tooltip |
| 13 | Undo delete | Done | ActionBar label, tooltip, log |
| 14 | Ink + text · Ink · Text | Done | ViewMenu (default first, stored values unchanged), PrintOptions (ids `both / strokes / transcript` unchanged; it still opens on Ink, now second), Editor "Text" / "Ink" toggle |
| 15 | Task chips | Already done in Wave 1 | — |
| 16 | Mark TODO | Done | `lib/tasks.js` `taskMenuChoices`, TaskBox |
| 17 | Line actions (aria) | Done | TaskMenu |
| 18 | Where on this page / whole page (name not written) / Not Tom's block | Done | ScopeToggles, TagBlocksList, TranscriptLines |
| 19 | Send to LogSeq (D1) | Done | PageCard, StrokeCanvas, SettingsDropdown section "LogSeq export" (status: folder name or "not set"), GraphFolderSettings, `publish-graph.js` error, App log |
| 20 | Keep editing / Discard edits | Already done in Wave 1 | Nothing native left with the old wording |
| 21 | Select all · Select none / Select pages | Done | StrokeCanvas header, SaveConfirmDialog, PointEditPanel, PageGrid ("Select pages" / "Done"); pen dialogs were done in Wave 1. No "Select none" added to BulkTagBar (would be a new control) |
| 22 | Recently opened / Last written | Done | LibraryHome row; `lib/library-home.js` and `lib/tags.js` sort labels (UI constants only, not read by the MCP); ARCHITECTURE |
| 23 | Days panel | Done | BookFilterMenu help (already), DatesTab "the Timeline" |
| 24 | Rescan data folder | Done | SavedPagesHeader, SavedPagesTab |
| 25 | Transcribe N strokes / Transcribe selection (N); disabled Transcribe | Done | ActionBar (see behaviour note) |

**Dialog style**: sentence case and no emoji titles (Save changes, Edit points, Activity log, Connect smartpen, Manage
pen memory's states, Delete from the pen permanently?), "..." → "…" (also the canvas text truncation), ✕ with aria
"Close" (TagDetails, ExportSvgDialog, BluetoothDevicePicker, TimelineFilterChips, SaveConfirmDialog, PointEditPanel),
`--destructive` on PenMemory, ConfirmHost, DeleteLinesPrompt, RemoveSketchPrompt, TagManager Delete,
DuplicateStrokesDialog's Clean up.

**TR-13**: Review card chars / "indented" / commands stats and the "Detected Commands" section removed;
`myscript-api.js` still fills `commands` (LogSeq-era `[word]` detection nothing acts on; data untouched). "block
associations" gone.

**Docs**: CHANGELOG v3.32.0 entry; CLAUDE.MD (quoted labels in the Not text, sketch and re-transcribe invariants, a
"One vocabulary" convention line); ARCHITECTURE (component tree labels, the TagPages sort now "Page order / Last
written" rather than "Notebook / Last edited"); TESTING (manual steps quoting old labels).

## Kept on purpose

- Internal keys (`B{book}/P{page}` maps, canvasPageKeys, page-cache keys, file names, SVG export file names).
- Everything the MCP returns to Claude: `lib/mcp-edits.js` text, the non-announce strings in `stores/mcp-edits.js`,
  `lib/viewer/save-transcript.js`'s not-found error (reaches the MCP), and **`stores/page-guards.js`'s refusal label**,
  which feeds both `editRefusal` (MCP) and the UI refusals (Relink, sketches): those UI refusals still name the page
  "B388/P12". Splitting it needs a second label field (small, but a guard change; left for Wave 3).
- The Editor's drawn page labels: "B388 · Vol 2 · P12" without notebook names, since `canvas-renderer.js` has no
  aliases. Giving it names means a setter called from StrokeCanvas through a method; Wave 3 territory.
- Clipboard markdown heading "Name (B388)" (pasted data).
- "P42" alone where the notebook is the context (Pages tab cards, Contents, tiles, tag strip beside an open page).
- "Retry" in the Timeline / Days panel (they re-read the capture-date index or a day's pages, not a data-folder scan).
- "capturing" chip in Settings → Notebooks (no row names a replacement; it got a tooltip).
- "Duplicate" (Ctrl D) as the verb; "Stop marking" in Mark sketch; "Relink…" / "Relink again…".
- "Load all…" keeps the spec's ellipsis although it opens no dialog itself.
- Code comments and test descriptions that name old labels ("Edit Transcription dialog", "Leave out"): not user-visible.

## Behaviour notes (small, deliberate)

- Transcribe is now also disabled when the selection has nothing untranscribed (it used to click through to an
  "already transcribed" log line).
- Task search matches "P142" as well as "p.142", because rows now show "· P142".
- Print's Ink / Text choice row now lists Ink + text first; the default stays Ink.

## Review fixes (parent review of 7e60321)

1. **Page drag / resize could stick to the mouse.** StrokeCanvas logged `pageNameNow(...pageIdFromCanvasKey(key).split('/'))`
   before `endPageResize()` / `endPageDrag()`; a key that didn't parse threw there. Now `canvasKeyName(key)` falls back
   to the raw key.
2. **Stale "Vol 1" labels.** Helpers that read `$bookAliases` inside an arrow function called from markup didn't
   re-run when the names bump (Svelte tracks the function, not what it reads). Now `$:` functions, re-made on every
   bump: RelinkOldDialog `name`, PrintPageList `name`, PrintPagePicker `selName`, SearchResults / PageGrid /
   TagSuggestionQueue `nameOf`, LibraryHome `aliasFor`, DatesTab `chipLabel`, HistoryButtons `name`,
   RetranscribePages `label`, TranscriptionView `pageLabel`; BooksTab `idName` (ids only, re-made on the bump);
   BookTypeField's aria-label reads `$bookAliases`. Starting a Vol 2 mid-session now relabels lists already on screen.
3. **RetimeDialog** parses its page keys with a regex built from `BOOK_KEY_FRAGMENT` (was `/^B(.+)\/P(.+)$/`).
4. **Dead CSS** removed: MakeSketchDialog `.msk-where code` (the `[sketch]` code element is gone), SavedPagesTab
   `.connecting`, `.connecting .spinner` and its `pulse` keyframes. All touched components compile without warnings.

The canvas renderer's labels stay as noted, for Wave 3.

## Manual check list (real app; a copy of the data folder for anything that writes)

1. A notebook with Vol 1 and Vol 2 (e.g. `388` and `388v2`): Library home cards show "Vol 1" and "Vol 2" chips; the
   reader title reads "Name · Vol 1 · P12" with "B388/P12" in its tooltip. A single-volume notebook shows no "Vol".
2. Rename a notebook in Settings → Notebooks: reader title, Timeline cards and task rows follow at once.
3. Library page: ✎ tooltip "Open in Editor"; Pages tab card: Open in Editor, Edit…, Re-transcribe…, Send to LogSeq;
   BookAccordion "Load all…".
4. Editor: page selector ✕ "Remove … from the canvas", "Show:", header "Close all pages" (asks in-app with unsaved
   work), "Undo delete" after a Delete.
5. Transcribe button: nothing selected → "Transcribe N strokes"; select some → "Transcribe selection (N)"; after
   transcribing everything → disabled "Transcribe" with the tooltip.
6. Select strokes: the Pressure ink checkbox ticks (marks), unticks (unmarks), shows a dash with a mixed selection;
   "Pressure ink style…" opens the popover; the save dialog row reads "N Pressure ink / Not text".
7. Selection ⋯: Mark as Not text / Clear Not text. Duplicate (Ctrl D) → "Save copies as page…", "Discard copies".
8. Review card: Edit… opens "Edit transcript · <page>" with **Apply**; the Pages tab's Edit… opens it with **Save**.
   Delete a line: ink choice reads "Not text (never sent to MyScript)" / "Transcribe again". No chars / indented /
   commands stats on the card.
9. Mark sketch → box ink inside a text line: "Leave in #N" / "Take into sketch", "Remove N"; the Make sketch dialog
   says "as a sketch line labelled “…”" (no `[sketch]`).
10. View ▾: Ink + text · Ink · Text; each still switches as before and survives a restart.
11. Line ⋯ on a WAITING / CANCELLED task: "Mark TODO". Tag strip: "Where on this page", "whole page (name not
    written)"; line ⋯ "Not Tom's block".
12. Settings: section "LogSeq export" shows the graph folder's name or "not set". Send to LogSeq with no folder set:
    the message points to "Settings → LogSeq export".
13. Pen chip menu: Import from pen; transfer progress "Importing from pen…".
14. Library home: "Recently opened" row; a notebook's and a tag's sort read "Last written".
15. Pages tab: "Rescan data folder" (spins while scanning).
16. Tasks: typing "P142" finds that page's tasks; a tick's toast reads "Marked DONE · <notebook> · P142".
17. Dialogs: Manage pen memory, Activity log, Connect smartpen, Save changes, Export SVG: sentence-case titles, ✕
    closes, red destructive buttons.
