# v4.0.0: the items Wave 3 deferred past 4.0

Branch `claude/dazzling-spence-37522f`, built on Wave 3 (`claude/kind-golick-bb8304`, `a22ee0b`). The version stays
4.0.0; the CHANGELOG's v4.0.0 entry has a "Deferred items done before release" section. Merging the Library Edit and
Edit dialog engines (D3) stays after 4.0, as Josh decided.

## Status per item

| Item | Status | What / where |
|---|---|---|
| Undo: Duplicate / copies on the stack | **Done** | `stores/editor-edits.js` `duplicateSelection`, `deleteSelectedCopies`; `lib/edit-history.js` `pasted` part (copies found by key, so a moved copy still undoes; a copy that Save copies as page took refuses the entry) |
| Undo: Decorative on the stack | **Done** | `deselectDecorative` records a selection-only entry (`recordSelection`); undo reselects |
| Undo: partial save clears only saved pages | **Done** | `afterCanvasSave(savedKeys)` → `dropEntriesForPages` (a volume move names both pages); copies / selection entries stay |
| Undo: amber dot cleared at the disk state | **Done** (decided safely) | See "The amber dot" below |
| Mark sketch from an Editor Pages card | **Done** | Opens the page in the Library reader with the Mark sketch box up (`PageCard` `markSketchInLibrary`, `showInkAndMark`) |
| LIB-05 Mark sketch in Ink view / one click from Text | **Done** | `ReaderInk` always has the box; Page ⋯ offers Mark sketch in the Ink view; from the Text view Mark sketch and a sketch's Add / Remove strokes… switch to Ink + text and start the box (`stores/sketch-lines.js` `readerModeRequest`, consumed by `BookViewer` through its usual guard) |
| TR-14 Re-transcribe as steps | **Done** | `RetranscribePages`: ① Unlinked ✓ · ② Transcribe this page (`transcribeCanvasPage`, only that page's ink) · ③ Review, then Save; drawings hint; "Fix the links first" removed |
| Per-keystroke undo in a Library Edit field | **No change needed** | The pane leaves Ctrl Z to a focused field (`TranscriptEditPane` stands down on `isTypingTarget`), so the browser's own textarea undo applies. Svelte re-sets the textarea's value to the same string after each input, which Chromium ignores, so the field's undo history should survive; check by hand (list item 9) |
| RelinkDialog onto the Dialog shell | **Done** | busy = sending / saving; dirty = review with changed decisions; Escape / ✕ go through the old `requestClose()` (its discard confirm); the editor hold is released on every close path |
| Bluetooth cancel while connecting | **Done, unverified on a pen** | `lib/pen-sdk.js` `cancelPenConnect()`; picker Cancel reads "Stop connecting" (Escape / ✕ too; the backdrop waits). The abort is in the renderer: the GATT connect is dropped, a connect not yet started never starts, a late success is released. Main has already handed the device to Chromium at that point, so its part is the existing `cancelBluetoothScan` reset; no new main-process code was needed |
| Import toast: N new / M already saved, Show new pages, Transcribe new | **Done, unverified on a pen** | `lib/pen-memory.js` `importTally` (a stroke is saved when `s{startTime}` is stored on its page; one `getPage` per page the run touched; unreadable → the old sentence). Show new pages hides the run's pages with nothing new; Transcribe new sends only the new strokes still on the canvas |
| TL-07 "Load N strokes…" | **Done** | `TimelineHead` button; the "+ N earlier days · Back to" note was already in Wave 3 (`TimelineHeadNotes`) |
| TL-08 loads add without saying | **Done (after, not before)** | One toast after every load: "Added 312 strokes to the Editor. The 1,240 already in the Editor stay. Pages are in date order." with Show only these pages (`lib/timeline-load.js`). Not a question before the load: asking on every load would add a click to the most common action, and the merge can't lose anything. No "Clear canvas first" |
| TL-10 sitting explained, one depth | **Done** | Every card has one header ("Sitting · time · length · strokes", tooltip says what a sitting is) with the sitting's ⋯ (Load, Print); a page's ⋯ only Show the whole page; the rail's time has the same tooltip |
| TL-13 strip gestures / spy line | **Done** | Hint under the strip on first hover per session; spy line blue with ▾ |
| TL-14 Days panel | **Done** | Chips open the page (`openPageInLibrary`); "Filtered: …" line with Clear filters; feed's empty wording; tooltip and stale comment gone |
| Tags / open tasks on Timeline cards | **Done** | `FeedPartMarks` under each page title (up to 3 tags, then "+N" expands to all of them, session-only per card; "☐ N open" from the scan summary; no page read) |
| Save PDF "Saved · Open folder" | **Done** | Toast "Saved PDF of 4 pages · name.pdf" + Open folder → `print:showSavedPdf`, which reveals only the file main just wrote (it takes no path from the renderer). Nothing opened or printed by itself |
| SHELL-15 search facets | **Done** | Clickable facet line (`person:` `topic:` `project:` `type:person` `is:job` `is:proposal` `has:sketch`, the parser's real list); placeholder; sketch rows use `pageLabel()` |
| "Undo 3" for several ticks | **Done** | `stores/tasks.js` `taskUndoBatch`: changes made while the toast is up join a run; the toast reads "… · 3 changes" with Undo 3 (newest first; skips a task changed since or a page with a Library draft). Ctrl Z / Undo still take back only the last |
| ED-10 Ink roles view | **Done, partly** | ◐ Ink roles on the bottom bar (off by default, remembered): Not text dashed grey, sketch-line ink teal, unlinked ("will be sent") orange, linked black; legend beside it. Sketch lines are read once per canvas page while it is on (`stores/ink-roles.js`). Not done: the sketch label at the box corner |
| ED-12 Decorative result toast | **Done** | "Deselected 14 decorative strokes (9 boxes, 5 underlines)" with Undo (the dead panel was already gone in Wave 3) |
| Component splits | **Partly** | See below |
| Legacy `canUndo` / `undoLastDeletion` / `deleteSelectedStrokes` | **Done** | Removed from `pending-changes.js` with their tests |
| D3 merge Library Edit and the Edit dialog | **Skipped** | Josh: after 4.0 |

### Component splits

| Component | Before → after | New pieces |
|---|---|---|
| PointEditPanel | 412 → 288 | `PointEditStrays` |
| CanvasSearch | 388 → 179 | `CanvasSearchResults`, `lib/canvas-search.js` |
| SketchStyleSettings | 382 → 243 | `SketchPreview`, `SketchCalibration` |
| TranscriptEditorLine | 365 → 249 | `TranscriptLineActions` |
| TranscriptStrokePreview | 408 → 217 | `TranscriptPreviewToolbar`, `TranscriptPreviewPaper`, `lib/stroke-preview.js` |
| TranscriptionEditorModal | 523 → 407 (partly) | `TranscriptEditorLines`, `lib/transcript-dialog-ops.js`. The rest is the dialog's state machine; splitting it means moving state ownership |
| TranscriptionView | 594 → 186 | `ReviewPageCard` (321), `ReviewEditorHost` |
| TimelineFeed | 400 → 341 (partly) | `FeedGap`, `lib/viewer/feed-watch.js`, `lib/timeline-span-label.js`. The endless scroll, scroll spy and place restore depend on `$:` order and stay together |
| BookViewer | 352 → ~300 | `lib/viewer/reader-layout.js` |
| PageCard | 395 → 211 | `PageCardButtons`, `PageCardTranscript`, `lib/storage/page-graph-send.js` |
| StrokeCanvas | 1,982 → 1,740 (partly) | `CanvasStatusLine`, `TextPageCopyButtons`, `lib/canvas-view-helpers.js`, `lib/canvas-text-render.js`, `lib/canvas-transcript-copy.js`. The mouse handlers, gesture state, render loop and `$:` repaints stay: they are interleaved by hit priority and reactive order |
| RelinkDialog | 293 → 269 | (onto the shell) |

The subagents' reports say no behaviour changed; every split compiled without Svelte warnings and its tests ran, but
none was clicked through in the app (manual list, last section).

## Behaviour changes

- Ctrl Z after Duplicate takes the copies away and reselects the originals; after deleting copies brings them back;
  after Decorative reselects what it took out. Their toasts have no Save… (a canvas save writes neither).
- A save of some pages keeps undo for the pages it didn't write.
- Undoing (or redoing) back to exactly what was last saved clears the amber dot and says "nothing left unsaved".
- Picker: "Stop connecting" while connecting.
- Import from pen toast: "Imported from pen: 1,204 strokes: 312 new on 4 pages, 892 already saved. …" with Show new
  pages / Transcribe new / Save….
- Save PDF: a toast with Open folder.
- Reader: Mark sketch in the Ink view (Page ⋯); from the Text view it shows the ink and starts the box. Pages card Mark
  sketch opens the reader with the box.
- Transcripts tab: Re-transcribe rows are three steps with Transcribe this page.
- Timeline: load button names its stroke count; a toast after every load; every card has a sitting header; page tags
  and open tasks on cards; strip hint and blue spy line; Days panel chips open pages.
- Search: facet line; "Search notes, tags, dates, notebooks…".
- Tasks: "Undo 3" when several changes land under one toast.
- Editor: ◐ Ink roles toggle.

## The amber dot

The flag is still a latch for everything except the undo stack. When it is cleared (a full save, Close all pages, app
start) the stack records its clean point: the topmost entry that a save writes and how many there are (copies and
selection entries don't count). `storage.js` `markUnsavedChanges()` now counts its calls (`unsavedMarkCount()`). The
stack compares the count before each of its own steps with the count it left: if anything else marked the canvas
unsaved in between (pen ink, a merging load, Transcribe, an import, …), the clean point is forgotten. It is also
forgotten by any save (a full save sets a new one when it clears the flag), "Skip it" on a refused entry, Close all
pages, and the 50-step cap dropping an entry. Only when an undo / redo lands exactly on the clean point, so nothing but
stack steps happened since and they cancel out, is the flag cleared. The one assumption: anything that makes unsaved
state calls `markUnsavedChanges()`, which CLAUDE.md already requires (now said beside the undo invariant).

## Review fixes

1. **High: undo could clear the amber dot over a pending transcription.** The transcription writers never called
   `markUnsavedChanges()`, so delete-mark a stroke → Transcribe → Ctrl Z said "nothing left unsaved", the dot went
   out, the window closed without asking and the MyScript run was lost. Fixed both ways:
   - `atCleanPoint(history, clean, pendingWork)` is always false while a page transcription (`pageTranscriptions`) or
     a re-transcribe reset (`resetPages`) is pending; `step()` passes it.
   - `setPageTranscription()` (every Transcribe, Transcribe this page, Transcribe new) and
     `updatePageTranscriptionLines()` (Edit Transcription on a pending run) call `markUnsavedChanges()`. This also
     closes the older gap where a run on a clean canvas never lit the dot. A save still clears it as before (it
     uses `clearPageTranscription()`, which doesn't mark). Throwing a run away (Review's ✕, or unloading its page)
     goes through `discardPageTranscription()` / `settleUnsavedAfterDiscard()`, which clears the dot only when no
     run, no reset and no stroke change against the disk (`hasPendingChanges`) is left, so the dot isn't stuck.
   - A Reset on its own still doesn't light the dot: until its page is transcribed it changes nothing a save writes
     (a null in-memory link never clears a stored one), and lighting it would leave a dot with nothing to save. The
     undo guard covers it.
2. **Low:** a change `recordEdit()` ran but couldn't record now forgets the clean point (`clean = null`) instead of
   absorbing the mark, so no later undo can clear the dot over it.
3. **Left as is:** a partial save drops a whole entry when any of its pages was written (`dropEntriesForPages`), so
   an entry spanning a saved and an unsaved page (a volume move, a selection over two pages) can no longer be undone
   for the unsaved page either. Safe (nothing is undone wrongly), just less undo.

Tests: `edit-history-store.test.js` (the exact sequence; a reset pending at the clean point; an unrecorded change),
`transcription-unsaved.test.js` (runs and line edits mark; a save-style clear keeps the dot; discard clears it only
when nothing else is left).

## Manual check list (real app; a copy of the data folder for anything that writes)

**Undo stack**
1. Select 3 strokes, Duplicate: toast "Made 3 copies…" (no Save…); move the copies; Ctrl Z: copies gone, the 3
   originals selected; Ctrl Y: copies back and selected.
2. Select copies, Delete: Ctrl Z brings them back. Duplicate, then Save copies as page…, then Ctrl Z: refused toast.
3. Select all, Decorative: toast "Deselected N decorative strokes (…)"; Undo reselects them; no amber dot.
4. On a saved, clean canvas: Pressure ink on 2 strokes (dot on), Ctrl Z: dot off, toast "· nothing left unsaved";
   Ctrl Y: dot on. Then write with the pen (or load a day), Pressure ink, Ctrl Z: the dot stays. Delete-mark a
   stroke, Transcribe, Ctrl Z: the dot stays and closing asks. Transcribe a clean page: the dot lights; ✕ on its
   Review card: the dot goes out.
5. Edit strokes on two pages, Save with only one ticked: Ctrl Z still undoes the edit on the unsaved page; the saved
   page's edit is not offered.

**Pen (unverified on hardware)**
6. Connect, pick the pen, press Stop connecting at once: the picker closes, no error chip, Connect works again
   immediately and the pen isn't left connected (try once with the pen asleep and once awake).
7. Import from pen with pages already saved and one new page: "N new on 1 page, M already saved"; Show new pages hides
   the others (On canvas ticks); Transcribe new sends only the new ink (MyScript count +1 per page).

**Reader and Pages**
8. Ink view: Page ⋯ → Mark sketch: the box starts. Text view: Transcript ⋯ → Mark sketch: switches to Ink + text with the
   box up; a sketch row's Add strokes… does the same. With a Library Edit draft open, the switch asks first.
9. Library Edit: type in a line, Ctrl Z inside the field undoes the typing letter by letter (browser undo); Ctrl Z
   outside a field still steps the pane's history.
10. Editor Pages card ⋯ → Mark sketch: the Library opens on the page with the box up.
11. Transcripts tab after Re-transcribe…: three steps; Transcribe this page sends only that page; Review, Save.

**Dialogs and shell**
12. Relink: Escape / ✕ mid-send do nothing; after changing a decision Escape asks; backdrop never closes the review;
    after closing, `edit_transcript` on that page isn't refused for an open editor.
13. Save PDF: toast with the file name; Open folder shows it in Explorer. (Never from a test process.)
14. Search: facet buttons insert into the field; a sketch result reads "JPI Dotted · P42 · … · #3".
15. Tick 3 tasks on a Person page quickly: toast "… · 3 changes" with Undo 3; it puts all three back; Ctrl Z only the
    last.
16. Editor ◐ Ink roles: Not text dashed grey, sketch ink teal, unlinked orange, the rest black; legend shown; Transcribe
    then save a page and its ink turns black; toggle survives a restart.

**Timeline**
17. Load button reads "Load 4,210 strokes into Editor". Load a sitting onto a canvas with other pages: toast says what
    was added and what stayed; Show only these pages hides the rest.
18. Every card has the "Sitting · …" header with ⋯ (Load, Print); a page's ⋯ only Show the whole page; hover the time
    for the explainer. Tagged pages show chips, pages with open tasks "☐ N open".
19. Strip: first hover shows the gesture hint; the day line is blue with ▾; dragging still works through it.
20. Days panel: chips open the page in the Library; with a filter on, the "Filtered:" line and Clear filters.

**Splits (no change expected)**
21. Point edit panel strays list; canvas search (type, arrows, Enter, Escape); Pressure ink style preview and
    calibration; Edit transcript dialog (merge / split / indent buttons on hover, preview zoom); Transcripts tab review
    cards and Edit…; Timeline scroll / endless load / Back to place; Library reader keys G + − 0 E ←/→; Pages card
    buttons and Send to LogSeq; the Editor: text view Copy buttons and Copy all, the header count line, page drag and SE-corner resize (Shift, clamp, Escape), hover cursors (Ctrl / Shift suppress), dragging and box-selecting copies, point-edit box select.

## Left after 4.0

- D3: one engine for Library Edit and the Edit dialog.
- Components still over ~300 lines: StrokeCanvas, TranscriptionEditorModal (~410), TimelineFeed (~340),
  ReviewPageCard (~320).
- ED-10: sketch labels at the box corner in the Ink roles view.
- TL-08: an ask-before-load with "Clear canvas first" if the toast proves not enough.
- Redo of Duplicate restores the copies at their first position, not where they were moved.
- Hardware checks: Stop connecting, the import tally, pen page lists.
- Commit note: three of TimelineFeed's split files landed in the TR-14 commit (`0dec125`) because a subagent was
  writing them when it was made; the split's own commit completes it.
