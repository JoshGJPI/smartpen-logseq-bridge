# v4 cleanup, Wave 1 ("Fix first") — report

Branch `claude/v4-wave-1-28933d`, released as **v3.31.0**. Items V4-01 to V4-12 from
`docs/Archive/2026-12-v4-ui-review/v4-cleanup-proposal.html`. Decisions D1–D5 applied as accepted (D2 page names
"JPI Dotted · P42" with the raw key in tooltips wherever a page name was touched; D4 notebook exclusions kept
and always shown). Nothing here changes the PageDoc format or a sidecar's schema.

Verification: `npm test` — 119 files, 2,496 tests, all passing. `vite build` succeeds. The app was **not** run
(it would share your userData and live data folder), so every UI change needs the manual checks at the end.

## Status per item

| Item | Status | Files | Tests |
|---|---|---|---|
| V4-01 data / graph folder draft | **Done** | `lib/folder-draft.js` (new), `components/settings/FolderPathField.svelte` (new), `DataFolderSettings.svelte`, `GraphFolderSettings.svelte` | `v331-confirm-and-draft.test.js` |
| V4-02 one in-app discard confirm | **Done** | `stores/confirm.js` (new), `dialog/ConfirmHost.svelte` (new, mounted first in `App.svelte`), `lib/navigation.js` (`afterConfirm`), `stores/viewer.js`, `stores/view-history.js`, `lib/viewer/load-into-editor.js`, `viewer/BookViewer.svelte`, `viewer/TranscriptPane.svelte`, `dialog/TranscriptionEditorModal.svelte` (✕ now asks), `dialog/RelinkDialog.svelte`, `dialog/MakeSketchDialog.svelte`, `tags/TagDetails.svelte`, `tags/TagManagerView.svelte`, `header/ActionBar.svelte` (Clear canvas), callers that await a route (`SearchField`, `TagSketches`, `PageSpreadView`, `TimelineFeed`, `stores/tag-scope.js`, `stores/tasks.js`); `lib/relink.js` `decisionsChanged` | `v331-confirm-and-draft.test.js`; existing `navigation`, `view-history`, `viewer-store` tests pass unchanged (sync `confirm` injection kept) |
| V4-03 capture bar / Unsaved button | **Done** | `lib/capture-bar.js` (`unsavedWork`, `unsavedLabel`), `layout/Header.svelte`, `header/ActionBar.svelte` ("Save canvas"), `utils/formatting.js` (`pageLabel`, `pageKeyLabel`: the D2 formatter) | `capture-bar.test.js` (updated + new cases) |
| V4-04 dead Review ticks and Decorative panel | **Done** | removed `strokes/FilteredStrokesPanel.svelte`, `stores/filtered-strokes.js`; `stores/transcription.js`, `stores/index.js`, `stores/ui.js`, `stores/canvas.js`, `stores/canvas-save.js`, `canvas/StrokeCanvas.svelte`, `transcription/TranscriptionView.svelte` | (removal; full suite) |
| V4-05 Save copies as page | **Done** | `lib/create-page.js` (new), `dialog/CreatePageDialog.svelte` (rewritten, 675 → 195 lines), `canvas/StrokeCanvas.svelte` (labels: "copies") | `create-page.test.js` |
| V4-06 suffixed pages | **Done** (Reset bug found and fixed) | `saved-pages/PageCard.svelte`, `dialog/TranscriptEditorHeader.svelte`, `dialog/TranscriptionEditorModal.svelte`, `stores/transcript-reset.js` (`RESET_SUFFIXED`) | `transcript-reset.test.js` (new case) |
| V4-07 pen dialogs | **Partial** (see below) | `lib/pen-memory.js` (new), `dialog/PenMemoryDialog.svelte`, `dialog/BookSelectionDialog.svelte`, `header/PenChip.svelte`, `header/CaptureProgress.svelte`, `lib/pen-sdk.js` (result toast), `stores/toast.js` + `layout/AppToast.svelte` (new, shared) | `pen-memory.test.js` |
| V4-08 tag-scoped Timeline loads | **Done** | `lib/storage/load-range.js` (`splitWindow`, `scope`), `stores/timeline.js` (`timelineLoadScope`), `viewer/TimelineFeed.svelte` (toast) | `load-range-scope.test.js` |
| V4-09 tag toast, undo labels, counts | **Done** | `lib/tag-change.js` (new), `stores/tags.js`, `tags/BulkTagBar.svelte`, `tags/TagSuggestionQueue.svelte` | `tag-change.test.js`; `tags-store.test.js` (three expectations updated to the new rule) |
| V4-10 MyScript errors and stops | **Done** (incl. the optional counter) | `lib/myscript-errors.js` (new), `lib/myscript-api.js`, `stores/myscript-status.js` (new), `stores/canvas-transcribe.js`, `stores/relink.js`, `transcription/MyScriptBanner.svelte` (new; in `TranscriptionView`, `RelinkDialog`, `RelinkOldDialog`), `settings/MyScriptSettings.svelte` | `myscript-errors.test.js`; `relink-store.test.js` (stop on 429) |
| V4-11 Timeline filter chips | **Done** | `lib/timeline-filters.js` (new), `stores/timeline.js` (`timelineFilterChips`, `clearTimelineFilters`, default day), `viewer/TimelineFilterChips.svelte` (new), `viewer/TimelineHead.svelte`, `viewer/FeedEnd.svelte`, `dates/BookFilterMenu.svelte` | `timeline-filters.test.js` |
| V4-12 one Tasks panel | **Done** | `lib/tasks.js` (`tagTaskRows`, `openTasks`, `openTasksTitle`, chip labels; `taskRowsForTag` removed), `tags/TagTasksPanel.svelte`, `tags/TagPages.svelte`, removed `tags/PersonItems.svelte`, `stores/tasks.js`, `tasks/TasksButton.svelte`, `tasks/TasksCard.svelte`, `tasks/TaskStateChips.svelte` | `tasks.test.js` (new cases; the `taskRowsForTag` block removed), `tasks-store.test.js` (badge = TODO + WAITING) |
| Docs | **Done** | `CLAUDE.md` (15-minute window corrected; new invariants and code map), `docs/KNOWN-LIMITATIONS.md`, `docs/ARCHITECTURE.md`, `docs/TESTING.md`, `docs/CHANGELOG.md`, comments in `ActivityLogDialog`, `LeftPanel`, `stores/ui.js`, `ScopeToggles`, `DatesTab`, `BookTypeFilterSelect` | — |

### What is partial or left, and why

- **V4-07, "fully saved".** The pen's page list (`RequestOfflinePageList`) answers with message type 49, which
  `pen-sdk.js` already handles as the transfer's `OFFLINE_DATA_RESPONSE`; requesting it can't be checked without a
  pen and could disturb the transfer path. So "saved" means *the data folder has pages of this NCode book and the
  canvas holds no unsaved new strokes from it*. A notebook with older pages saved and newer ones only on the pen
  reads as saved. Risky notebooks (none in the folder, or unsaved on the canvas) are never ticked by Select all and
  need their own "Delete anyway" tick. The import toast reports strokes received and pages touched, not how many are
  new (the save dedupes; that count needs a disk read per page). The proposal's toast buttons (Show new pages,
  Transcribe new, Save…) are not added; the toast is text only.
- **V4-02 scope.** The in-app confirm covers the discard routes (DISCARD_PROMPT), Clear canvas and the four dialogs
  named. Tag manager's own confirms, the Timeline's large-load confirm, PageSelector's unload confirm and the
  `beforeunload` prompt stay native: they are Wave 3's V4-14 (one dialog shell, `confirmAction`). Library Edit's
  Cancel now asks in-app too (it called `window.confirm`).
- **V4-09.** TaskToast and McpEditToast keep their own components; the new shared toast (`stores/toast.js`,
  `AppToast`) is where Wave 3's V4-15 folds them. The Manage tags bar shows `tagUndo` too, so it also offers the last
  page-tag change.
- **V4-11.** The menu's own "Reset all" footer and the "Only" visibility tweak from TL-03 are not done (the chips'
  Clear filters is the one reset); the help note now says "Days panel".
- **Dead code & stale docs list.** Done: the 15-minute window, KNOWN-LIMITATIONS "range set in two places" and "one tile
  per page filed under its first day", the "Settings → Troubleshooting" comments, ScopeToggles "Person or Project",
  DatesTab "keeps the range fields", the BookTypeFilterSelect tooltip. "No tags on the canvas" is not in
  KNOWN-LIMITATIONS any more (it already says the Editor tags pages); "no tags on Timeline cards" is still true and
  kept. Not done: "TagPages sort names vs CHANGELOG" (wording, Wave 2), "Detected Commands" / chars stats / "block
  associations" on Review cards and greying out Convert task boxes (TR-13 / TR-16, listed for 4.0, not Wave 1).

### Things worth knowing for Wave 2 / 3

- Routes (`navigateTo`, `openPageInLibrary`, `openNotebookInLibrary`, `openLibraryView`, `stepView`, BookViewer's
  `guardNav`) return a Promise while the in-app confirm is asked. Anything new that reads their result must `await`
  it. `confirmAction()` is the general form for V4-14.
- `pageLabel(book, pageId, aliases)` / `pageKeyLabel()` in `utils/formatting.js` are the D2 formatter; Wave 2 can
  route every page name through them.
- `showToast({ text, kind, actions, undo, ms })` is the shared toast for V4-15.

## Manual check list (run in the real app, on a copy of the data folder where it says so)

**Settings (V4-01)**
1. Settings → Data folder: type a few characters at the end of the path. The views don't reload, "Not applied yet"
   shows, nothing is written to the half-typed path. Escape puts the live path back.
2. Type a folder that doesn't exist and press Enter: the folder stays as it was, the Activity Log says "not
   accessible (not applied)". Type a real one and press Enter (or Use): the Library reloads from it.
3. Browse… picks a folder and applies it at once. "Verify" (the button when nothing is typed) re-checks the folder.
4. The same for the LogSeq graph folder.

**Discard confirm (V4-02)**
5. Library: Edit a transcript, change a line, then click Timeline. The in-app dialog shows; Enter = Keep editing
   (stays, draft kept); click again → Discard edits → the Timeline opens and the draft is gone.
6. With a draft open: Back (Alt ←), a search result, a notebook card, a tag chip, Load into Editor (pencil) each ask
   the same way and keep the draft on Keep editing.
7. Pages tab → Edit on a page: change something, then press the header ✕, Escape, and click the backdrop: each asks.
   Cancel closes at once. With no change, ✕ closes at once.
8. Relink a page (cached run, or Send): change a choice (tick off a confirm, take a word fix, type a new line). Escape
   / backdrop / ✕ ask "Discard this review?"; with nothing changed they close at once. Cancel never asks.
9. Mark sketch → Make sketch: type a label, then Escape or click the backdrop: asks. Untouched: closes at once.
10. Library → Manage tags → Details on a tag: type in a field, then Escape or ×: asks. Type again, then click
    another row's Details: asks before switching.
11. Editor with unsaved strokes: Clear asks in-app ("Clear canvas" / "Keep").
12. While the confirm is up, Escape answers it (Keep) and the dialog behind stays open.

**Header (V4-03)**
13. Library, edit a transcript with nothing on the canvas and no pen: no capture bar; the header shows
    "● Unsaved: <notebook> · P<n> transcript ›". Go to the Timeline (Discard edits: no; or open another view after
    saving) and click it: the page opens with its draft.
14. Put strokes on the canvas, go to the Library: the bar shows "Save canvas ●" and "Unsaved: canvas ›" opens the Editor.

**Review tab (V4-04)**
15. Transcribe two pages: the Review cards have no ticks and no Select All; the head says "2 transcripts to review";
    Save saves both (the Save dialog still lets you untick).

**Save copies as page (V4-05), on a copy of the data folder**
16. Select strokes, Ctrl D, then "📄 Save copies as page…". Notebook field offers your notebooks (with names); type
    `388v2` (or another volume key) and an existing page: it says "<name> · P12 has N strokes" and offers "at the top
    left" / "below the existing ink" (default below). Save: the copies land below the ink; the page's old strokes are
    untouched.
17. A new page number: "A new page …", saves with the copies at the top left.
18. Type a suffixed page (`12b`): it saves to `P12b.json`. (After the review fixes no copies go back on the canvas for any
    page; the toast's Open page opens it.) Open P12b in the Library: the copies are there.
19. "Discard copies" clears them.

**Suffixed pages (V4-06)**
20. Pages tab on a notebook with P151 and P151b: the cards read P151 and P151b (tooltip `B…/P151b`). Edit on P151b:
    title "Edit transcript · <notebook> · P151b".
21. ↺ Reset on P151b: refused with "letter-suffixed page … Use Relink (keeps the text) or Edit instead"; nothing
    unlinked. Reset on P151 behaves as before.

**Pen (V4-07), with the pen**
22. Pen chip menu: "Import from pen". The import dialog is titled "Import from pen", rows are notebook names with
    "NCode 3017 · N pages in the data folder"; the button says "Import 2 notebooks".
23. When the transfer ends, a toast says how many strokes came in on how many pages.
24. Manage pen memory: names with "NCode …" underneath and "✓ N pages in the data folder", or an amber warning for a
    notebook with none (or with unsaved strokes from it on the canvas). Select all saved skips the amber ones; ticking
    an amber one shows "Delete anyway"; Delete stays disabled until it is ticked. (Don't actually delete unless you mean
    to.)

**Timeline (V4-08, V4-11)**
25. Pick a tag in Filter (a project with a "Tag this block" or a heading). The head shows "Filter (1)" and a chip
    under it. Load sitting into Editor on a card: the Editor gets only the block's strokes live, the rest of the page
    grey; a toast says "Loaded N strokes in the <tag> blocks; the rest … is grey context". Same for Load day / range.
26. Turn on a notebook type and leave out a notebook: chips show for each ("Work", "Not <notebook>"); × removes one;
    Clear filters removes all (type too, which also clears it on the Library home).
27. Restart with a notebook left out: its chip is there at launch. With a type filter on that empties today, the
    Timeline opens on the latest day that has ink under the filter, not on an empty day.
28. A day with no ink under the filter shows "No ink … for this filter" with a Clear filters button.

**Tags (V4-09)**
29. Reader: × a tag chip on a page with "Tag this block" corrections for it: the toast says "Removed <tag> from
    <notebook> · P<n> and its N block corrections" with Undo; Undo (or Ctrl Z, not in a text field) brings the tag
    and the corrections back.
30. Add a tag in the reader / tile popover / canvas popover: a toast with Undo.
31. Grid → Select pages → add a tag that 3 of 5 already have: "Added … to 2 pages · 3 already had it" (bar status and
    toast). Remove a tag: toast with Undo.
32. Suggestions queue: leave a page out, Tag all: the group's left-out page is ticked again ("Tag all 1"); Dismiss
    all shows a toast with Undo.

**MyScript (V4-10)** (needs a way to provoke a failure: e.g. a wrong key in a scratch profile, or no network)
33. Wrong key, Transcribe two pages: stops after the first failure; the Transcripts tab shows the amber banner
    "MyScript rejected the keys…", "Transcribe Stopped at the first page; 1 page not sent." and this month's request
    count. ✕ hides it; a successful request clears it.
34. Offline: the banner says "Offline: MyScript could not be reached…".
35. Relink old transcripts with a wrong key: the run stops at the first page, lists it under "Failed:", says how
    many were not sent, and the banner shows in the dialog. Single-page Relink → Send with a wrong key: the plain
    message and the banner.
36. Settings → Test keys with a wrong key: the Activity Log reads "MyScript test failed: MyScript rejected the keys…".

**Tasks (V4-12)**
37. Header Tasks badge = TODO + WAITING; tooltip "N open: a TODO · b WAITING". The Library home card reads "a TODO ·
    b WAITING · c DONE".
38. Chips read TODO · WAITING · DONE · CANCELLED; after changing them, "Open only" puts back TODO + WAITING.
39. A project page: Tasks lists the tasks in its blocks (also those the Blocks list below shows) plus its hint rows;
    a person page: tasks in their blocks with chips (DONE reachable), Copy agenda, and "WAITING that name <name>"
    below for WAITING tasks on other pages; a topic page: only tasks inside the topic's blocks (or the whole page when
    the topic is named nowhere on it).
40. Ticking a task in the panel still works and offers Undo (TaskToast).

## Review fixes (parent review, 2026-11-25)

1. **Pen ink misfiled after first setup (bug).** `useFolder()` set the folder status after `resetForDataFolder()`,
   which returns early while the folder isn't ready, so a first folder (or one picked after the old went missing)
   never loaded `_volumes.json`, the scan or the timeline, and volume-2 pen ink went to `B388/`. The status is now
   set ready first, then the reset runs. The order, and "the live folder answering again after it wasn't ready also
   reloads", is `lib/folder-draft.js` `folderApplyPlan()` (tested).
2. **Copies duplicated into another volume (bug).** Save copies as page no longer puts the copies on the canvas at
   all: `addOfflineStrokes()` remapped them to the active volume and marked them unsaved. **Chosen: disk only**; a
   toast names the page ("Saved 18 copies to Field notes · P12 below its ink.") with **Open page**. Rejected: putting
   them back without the remap and priming `noteOnDiskStrokeIds`, which needs the page's full stored list (a re-read)
   and would load the whole page onto the canvas.
3. **Keys reached the dialog behind the confirm.** ConfirmHost now takes every key while a question is open (window,
   capture phase, mounted first): Escape keeps, Tab / Shift+Tab cycle its two buttons, Enter / Space press the focused
   button, everything else is swallowed (keyup / keypress too). Rule in `lib/confirm-keys.js` (tested).
4. **Clear canvas and ink arriving during the question.** `confirmWhileUnchanged()` (`stores/confirm.js`, tested)
   asks again ("New ink arrived while you were asking…") when the strokes changed while the confirm was open; a no
   keeps everything.
5. `DataFolderSettings` `basename` splits on `\` again (`/[\\/]/`).
6. Verify (or Enter) on the live folder after it has gone missing sets the status to "Folder: missing" (or error),
   as the old Verify did; a failed draft that isn't the live folder leaves the status alone. Same for the graph folder.
7. A reader page turn kept at the confirm no longer leaves `replaceNextView()` armed: the turn arms it only inside
   the guarded action, after the draft question is settled.

Manual checks to add: (a) fresh profile or a missing folder → pick a good data folder → the Library and Timeline load,
and with volume 2 active, pen ink lands in `B388v2/`; (b) Save copies as page with volume 2 active → nothing new
on the canvas, the toast's Open page shows the copies on the chosen page; (c) open Edit Transcription, make an
edit, press Escape → in the confirm press Tab, Ctrl Z, `[`, Alt ↑: focus stays on the two buttons and the transcript
behind is unchanged; (d) with a pen connected and unsaved ink, Clear → write a stroke before answering → Clear canvas
asks again; (e) unplug / rename the data folder, Verify → "Folder: missing"; (f) Windows paths show only the
folder name in the status line.
