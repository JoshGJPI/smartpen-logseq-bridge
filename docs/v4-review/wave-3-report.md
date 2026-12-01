# v4 cleanup, Wave 3 ("Structure") — report, v4.0.0

Branch `claude/kind-golick-bb8304`, fast-forwarded onto Wave 2 (`claude/modest-taussig-36db80`, 3.32.0, which sits on
Wave 1), then the v4.0.0 commits. Items V4-14 to V4-28 of `docs/v4-review/v4-cleanup-proposal.html` (main checkout),
with D1–D5 as accepted, plus the leftovers Waves 1 and 2 deferred and one bug Josh found during the wave. Nothing here
changes the PageDoc format, the save path, a sidecar's schema, or any text the MCP returns to Claude.

The work was split into five areas with disjoint files (dialogs & pen, shell, Editor, Library & transcription,
Timeline & tags), each done by a subagent and committed by area; the parent did the shared dialog shell first and the
cross-area wiring last.

Verification: `npm test` — **143 files, 2,706 tests, all passing**. `npm run build` succeeds. Every changed Svelte
file compiles without warnings. The app was **not** run (it would share Josh's userData and live data folder), and no
pen was used, so every UI change needs the manual checks at the end.

## Status per item

| Item | Status | Main files | Tests |
|---|---|---|---|
| V4-14 one dialog shell, one confirm | **Done** | new `dialog/Dialog.svelte`, `dialog/SelectAllBar.svelte`, `lib/dialog-shell.js`; on the shell: PenMemoryDialog (756 → 199), BookSelectionDialog, BluetoothDevicePicker, ActivityLogDialog, ExportSvgDialog, DuplicateStrokesDialog, ConvertTaskBoxesDialog, CreatePageDialog, SaveConfirmDialog (577 → 179), SettingsModal, ShortcutsSheet; new `pen/PenBookRow`; native confirms gone from TagManager (4), TimelineFeed, PageSelector, BooksTab; SavedTranscriptEditor's 5 alerts gone | `dialog-shell`, `activity-log-view`, `svg-export` |
| V4-15 feedback where it happened | **Done** | `stores/toast.js` + `AppToast` the only toast (TaskToast, McpEditToast deleted; `stores/tasks.js`, `stores/mcp-edits.js`); inline results (`lib/settings-results.js`, MyScriptSettings, Data / Graph folder); pen chip reason (`header/PenConnect`, `lib/pen-connect.js`); ⚙ red dot + 300-entry log (`lib/activity-log.js`, `stores/ui.js`); Edit dialog keeps open with an inline error (`closeOnSave` / `error` on TranscriptionEditorModal, TranscriptEditorFooter; SavedTranscriptEditor; Library Edit) | `activity-log`, `settings-sections`, `pen-connect`, `tasks-store`, `mcp-edits-store` |
| V4-16 Settings modal (D5) | **Done** | `settings/SettingsModal`, `PenSettings`, `ClaudeSettings`, `ActivityLogSection`, `header/SettingsButton`, `books/BookCard`, `lib/settings-sections.js`; SettingsDropdown deleted | `settings-sections` |
| V4-17 one Transcript ⋯ / Page ⋯ (D3) | **Done**, one part partial | `lib/transcript-menu.js`, `lib/viewer/retranscribe.js`, `viewer/TranscriptEditPane` (Library Edit: dialog keys, Undo / Redo, Split), PageHeader, TranscriptPane, PageCard, TranscriptionView, RetranscribePages, `tasks/TaskGlyph` | `transcript-menu`, `retranscribe`, `transcript-draft` |
| V4-18 Editor toolbars | **Done** | `canvas/EditorToolbar`, `SelectionMenu`, `EditorViewBar`, `ExportMenu`, PageSelector (Pages ▾), ActionBar, `lib/selection-actions.js`; StrokeCanvas 2,794 → 2,007 | `selection-actions` |
| V4-19 one undo stack, keys | **Done** | `lib/edit-history.js`, `stores/edit-history.js`, `stores/editor-edits.js`, `lib/editor-keys.js`, `stores/point-edit.js`, RetimeDialog, `stores/save-request.js` (Ctrl S) | `edit-history`, `edit-history-store`, `editor-keys`, `point-edit` |
| V4-20 save dialog as a sentence | **Done** | SaveConfirmDialog, SaveChangeRow, `lib/save-summary.js`, `stores/pending-changes.js` + `lib/storage/page-changes.js` (Pressure ink / Not text sub-lists, both changed) | `save-summary`, `page-changes`, `pending-changes`, `canvas-save-plan` |
| V4-21 one set of status marks | **Done** | `lib/library-contents.js` (`pageStatusMark`, `toRelinkCount`), `lib/tasks.js` (`taskGlyph`, `taskBoxLabel`), TaskGlyph, TaskBox (a button, TT-17), PageTile, NotebookCard, NotebookPages, LibraryContents, TranscriptLines (relink note on top), RelinkOldDialog `book` scope, PageGrid Select wording | `library-contents`, `tasks` |
| V4-22 Strokes tab → On canvas | **Done** | `strokes/StrokeList`, `StrokePageCard`, `stores/canvas-pages.js` + `lib/canvas-pages.js`, LeftPanel label, `stores/canvas.js` `confirmAndUnloadPage` (counts moves and retimes); StrokeItem / StrokeBookAccordion deleted | `canvas-pages` |
| V4-23 header grouping, headings, Print | **Done** | Header, `layout/DestinationSwitch`, TasksButton, LeftPanel + `PanelCollapseButton`, `lib/left-panel.js` `panelUsesHeading`, PrintListButton, PrintPagePicker ("+ Add selection") | `left-panel`, `print-selection` |
| V4-24 shortcuts sheet and keys | **Done** | `lib/shortcuts.js`, `layout/ShortcutsSheet`, App (`?`, Ctrl 1/2/3); reader G / + − 0 / E (`lib/viewer/page-reader.js` `readerKey`, BookViewer, SpreadToolbar); Editor keys (V4-19) | `shortcuts`, `page-reader`, `editor-keys` |
| V4-25 Timeline keeps your place | **Done**, two extras left | `lib/timeline-place.js`, `stores/timeline.js` (`openTimelineAt`, `restoreTimelinePlace`, show-once), `stores/view-history.js`, `stores/timeline-actions.js`, FeedStatus, TimelineHeadNotes, ScopeNote, FeedCard, PageSpreadView / PageInk (Library caller) | `timeline-place`, `view-history` |
| V4-26 tag pages lead with Tasks and Blocks | **Done** | TagPages, `tags/FoldHeading`, TagSketches, MentionedPages, `lib/tag-page-groups.js`, `stores/tags.js` | `tag-page-groups` |
| V4-27 line ⋯ grouped Task / Tags | **Done** | OverflowMenu (headings, separators, hints), `lib/menu-keys.js` `menuSections`, TaskMenu | `menu-keys` |
| V4-28 Relink review | **Done** | RelinkCounts, RelinkLeftoverChoice, RelinkAddTo, RelinkMatchCell, RelinkIntro, RelinkDialog (313 → 292), RelinkRows (229 → 167), `lib/relink.js`, `lib/relink-plan.js` | `relink-review`, `relink` |
| **Extra: ⋯ menu cut off at the window bottom** (Josh) | **Done** | `lib/menu-placement.js` (below if it fits, else the side with more room, always clamped with `max-height` and scrolling), OverflowMenu (measures after open; re-places on resize; a scroll inside the menu keeps it open) | `menu-placement` |

### Leftovers from Waves 1 and 2

| Leftover | Status |
|---|---|
| Native confirms in TagManager, Timeline large load, PageSelector unload | **Done** (`confirmAction`, tag labels, unload counts moves and retimes) |
| TL-03 "Reset all" in the Timeline filter menu (+ "Only" always visible, faint) | **Done** |
| V4-07 pen memory "saved" from the pen's own page list | **Done, unverified on a pen.** Reading `web_pen_sdk` showed type 49 is `OFFLINE_DATA_PAGE_LIST` (Wave 1 had it as the transfer's response). Requested only from Manage pen memory, protocol 2 only, never during a transfer / delete, one notebook at a time, 4 s timeout, folder rule as fallback (`requestPenPageLists`, `comparePenPages`; `pen-page-list.test.js` mocks the SDK) |
| V4-07 import toast actions | **Done**: Save… (opens the Editor's save dialog through `requestCanvasSave()`, which ActionBar answers) and Show in Editor. "Show in Timeline" deliberately not added: imported ink is unsaved and the Timeline reads the disk |
| `stores/page-guards.js` label split | **Done**: `name` for UI refusals (Relink, sketches); `label` and the MCP's `editRefusal` text unchanged byte for byte (`page-guards.test.js`) |
| Editor's drawn page labels with notebook names | **Done**: `canvas-renderer.js` `setPageNames()`, called from StrokeCanvas on every `$bookAliases` change |
| TR-13 | Already done in Wave 2 |
| TR-16 grey out Convert task boxes | **Done** (`taskBoxConvertState` over scan records' `transcriptionText`; enabled until the first scan finishes) |

### Polish done along the way

TR-06 / TR-07 (the sketch removal prompt describes the outcome; DeletedInkChoice takes a noun), TR-15 (Make sketch
"Goes under #7 "Footing F3""), TT-17 (TaskBox announced state first), TT-09 ("Clear", "Match Any / All", searches match
key, label and alias), TL-11 (year on old day headings), TL-12 (range presets show dates; To has a max), TL-15
(Refresh dates; Choose folder… on the no-folder message), TL-16 (Newest / Oldest in the Timeline head).

### Found and fixed on the way

- **Deletion marks pointing at another stroke (data loss).** `mergeCanvasStrokes` re-sorts `strokes` on every page
  load, but `deletedIndices` and `selectedIndices` are positions, so a mark made before loading another page could
  move to a different stroke and delete it at the next save. They now follow their strokes by identity
  (`lib/index-remap.js`, tested). Point-edit keys are not remapped yet (low risk, listed below).
- Closing Manage pen memory while it was still loading could later pop up Import from pen (a late note list).

## Behaviour changes a user will notice

- **Settings** is a big window with a section list (Pen … Activity log); it reopens on the last section; Escape
  closes; a click outside doesn't close it while a folder is half-typed. Claude and Display have their own sections.
  Starting a volume is a "Start Vol N…" button that asks.
- **Header**: no app title; ‹ › and Library · Timeline · Editor · Tasks at the left, search in the middle, Unsaved /
  Save / Print / pen / ⚙ at the right. Ctrl 1/2/3 switch destinations; `?` shows every shortcut.
- **One toast** for everything, bottom centre, with Undo (Ctrl Z) or an action; failed task ticks offer Retry;
  Claude's edits offer Open.
- **Errors show where they happened**: Test keys and Verify answer under the button; the pen chip says why a connect
  failed; a failed transcript save keeps the editor open with a red line; a red dot on ⚙ marks new errors.
- **Library reader**: one Page ⋯ (Open in Editor, Print…, print list, Relink again…) and Edit + Transcript ⋯ with
  hints; Re-transcribe is offered from the reader too and always comes with Undo. Library Edit: Enter mid-line
  splits, Split / ↶ / ↷ buttons, the dialog's keys, task glyphs. G / + − 0 / E in the reader.
- **Marks**: ✓ transcribed, ↻ to relink, "#" badge for a suggestion, one task glyph set everywhere, "↻ N to relink ·
  Relink all…" on notebooks and in Contents.
- **Line ⋯** shows TASK and TAGS groups, and opens upward near the window bottom.
- **Editor**: selection actions on the top row (right-click shows the full list), view controls at the bottom, Close
  all pages in Pages ▾; ↶ Undo <what> / ↷ Redo cover every save-later edit; Ctrl S, Ctrl Z / Y, Backspace, Escape;
  Ctrl+click toggles a stroke; each edit shows a toast with Undo / Save…; actions marked ⤓ save at once.
- **Save dialog**: one sentence, plain rows, red rewrite warning, "Save N pages".
- **On canvas** tab replaces Strokes: one row per page, strokes on expand.
- **Print** no longer adds the Editor selection; the picker offers "+ Add selection (N strokes, M pages)".
- **Timeline**: Back returns to your day and outlines the card; a Library ink click lands on its sitting; "Show it this
  time" for a filtered-out page; "Grown by scrolling from … · Back to …"; No ink yet / Choose folder… states; Reset all
  in Filter; summary "only the blocks under …"; Not narrowed lines with Relink….
- **Tag pages** open on Tasks | Blocks; Sketches, Mentioned and Pages fold (remembered per tag type).
- **Relink review**: chips, a segmented leftover control with a searchable Add to…, Link / Don't link on matched rows,
  one sketch label field, Save with a summary.
- **Manage pen memory** shows per-notebook page status from the pen; the confirm is in-app and the result a toast.
- **Refusals** (Relink, sketches) name the page "JPI Dotted · P12".

## Deferred past 4.0

- Editor undo: Duplicate / copies and Decorative aren't on the stack; a partial save clears the whole stack; the amber
  unsaved dot stays after undoing back to the disk state; point-edit keys aren't remapped on a page load.
- Mark sketch from an Editor Pages card (disabled with a reason); LIB-05; TR-14; merging Library Edit and the dialog
  (D3); per-keystroke undo inside a Library Edit field.
- RelinkDialog onto the Dialog shell.
- Bluetooth picker cancel while connecting (needs a main-process abort); "N new / M already saved" and "Show new pages"
  / "Transcribe new" in the import toast.
- Timeline: "Load N strokes…" on the load button (TL-07), TL-08, TL-10, TL-13, TL-14; tags / open tasks on Timeline cards.
- Shell: Save PDF "Saved · Open folder"; SHELL-15 search facets; "Undo 3" for several ticks; ED-10 Ink roles view; ED-12
  Decorative result toast.
- Components still over ~300 lines: StrokeCanvas (2,007), TranscriptionView (594), TranscriptionEditorModal (519),
  PointEditPanel, TranscriptStrokePreview, TimelineFeed (400), PageCard (387), CanvasSearch, SketchStyleSettings,
  TranscriptEditorLine, BookViewer (348).
- The legacy deletion-only `canUndo` / `undoLastDeletion` / `deleteSelectedStrokes` in `pending-changes.js` are no
  longer re-exported or used by the UI; delete them (and their tests) in a cleanup.

## Manual check list (real app; a copy of the data folder for anything that writes)

**Dialogs and confirms (V4-14)**
1. Manage pen memory, Import from pen, Connect smartpen, Activity log, Export SVG, Save copies as page, Clean up
   duplicate strokes, Convert task boxes, Save changes: each has a sentence-case title, ✕, Escape closes (not while
   busy), and a backdrop click closes only when nothing is ticked / typed.
2. Manage tags: rename onto an existing tag, Merge, Delete, Bring back: in-app confirms with tag labels.
3. Pages tab Edit on a page with no transcript: Edit lines… is greyed "No transcript yet" (and no alert anywhere).

**Feedback (V4-15)**
4. Tick a task in the Library: "Marked DONE · <Notebook> · P###" with Undo and a Ctrl Z hint; hover keeps it; Ctrl Z
   reverts. With a Library Edit draft on that page, tick it from Tasks: a warning toast with Open page.
5. Claude edit (MCP writes on): "Claude edited <Notebook> · P###: …" with Open.
6. Settings → Handwriting → Test keys: "✓ Keys work (… s)"; a wrong key: "✕ MyScript rejected the keys (401)".
   Data folder → Verify: "✓ <name> answers"; a bad path + Use: "✕ Can't reach …", folder unchanged.
7. Cause an error: red dot on ⚙; open Settings → Activity log: dot clears; "Open full log…" opens over Settings.
8. Pen asleep → Connect → time out: chip "Couldn't connect · pen asleep?" with Try again; cancel the picker: no message.
9. Edit transcript dialog from the Pages tab, with a Library Edit draft open on the same page: Save shows the red
   "Not saved: … unsaved transcript edits in the Library" line and the dialog stays open with the edits; cancel the
   draft, Save again → saved and closed.

**Settings (V4-16)**
10. ⚙ opens on Pen the first time, on the last section afterwards; every section's status line reads sensibly.
11. Type a different data folder path without Enter; click the backdrop: nothing; Escape: asks; switch sections and
    back: the draft is still there.
12. Claude section toggles `allowClaudeEdits` (the MCP endpoint starts / stops as before). Display changes Pressure ink
    style for the Library ink.
13. Notebooks: cards headed by name with B### beside; "Start Vol N…" asks naming `pages/B###vN/`; ✕ on a name asks
    in-app; Escape in the name field cancels only the rename.
14. Maintenance → Activity Log stays inside Settings; Convert task boxes… is greyed "Nothing to convert" when no
    transcript has a box (enabled right after launch until the scan ends).

**Transcript menus and Library Edit (V4-17, D3)**
15. Reader page header: one Page ⋯ (Open in Editor, Print this page…, Add to print list; Relink again… on a linked
    page). Transcript ⋯: five items with grey hints; on a linked page Relink… is greyed with a reason; Copy as markdown copies.
16. Text view: Mark sketch greyed ("Switch the view to Ink + text…"); in Ink + text it starts the box.
17. Re-transcribe… from the reader, a Pages card, the Review card ↺ and the Transcripts tab: the Editor gets the page and
    a toast offers Undo, which restores the links. A suffixed page (P151b): greyed with the reason.
18. Library Edit: Enter mid-line splits; Enter at the end adds a line; Split button; Ctrl ] / Ctrl [ ; Ctrl Shift K
    (asks for a task); Ctrl Z / Y outside a field and ↶ ↷; task glyphs beside task lines; Cancel with changes asks.
19. Force a Library Edit save failure (read-only page file): red line, editor and edits stay.
20. Edit dialog from Review says Apply; from the Pages tab says Save; task lines show the glyph.

**Editor (V4-18 – V4-20, V4-22)**
21. Select strokes on one of two pages; right-click and More ▾: the same nine actions; top row order Delete, Set time…,
    Volume, Make sketch… ⤓, Edit points, Decorative, More ▾ | 🏷, rotate, Export ▾. Bottom: zoom, Fit, Reset view,
    Order, Strokes | Text, Pages ▾, Pressure ink style…, Layout ▾.
22. Set time on 5 strokes: toast "… · not saved" with Undo / Save…; the button reads "Undo set time for 5 strokes";
    Ctrl Z restores, Ctrl Y redoes.
23. Mark Not text then Ctrl Z: line links back, nothing listed in the save dialog. Move strokes to Vol 2 then Undo:
    back in Vol 1, no move source in the save dialog. Snap a point then Ctrl Z: back, no "points edited" row.
24. **Data-safety check**: delete-mark 3 strokes, then load another day from the Timeline (re-sorts the canvas). The
    save dialog says exactly "3 deleted" and they are the strokes you marked (check by time in On canvas). Undo clears.
25. Edit, Save, Ctrl Z: nothing happens. Ctrl S opens the save dialog; in the canvas search box Ctrl S / Backspace /
    Ctrl Z don't touch the canvas. With a tag toast's Undo showing, Ctrl Z undoes only the tag change.
26. Save dialog: one sentence of non-zero kinds, rows in the same words, red warning after a point edit, "Tags,
    rotation and sketches were saved when made.", button "Save N pages".
27. On canvas tab: ticks hide / show pages (and in Pages ▾); ✕ on a page with unsaved work asks in-app naming moves and
    retimes; opening a row lists strokes with time / points / flags; clicking one selects it.
28. Pages ▾ → Close all pages asks with unsaved work, clears at once without. Rename a notebook: canvas page labels follow.

**Status marks, line menu, Relink (V4-21, V4-27, V4-28, extra)**
29. Contents and tiles: ✓ / ↻ / nothing; a "#" badge for a suggestion; notebook cards "↻ N to relink · Relink all…"
    opens Relink scoped to that notebook; clicking the card body still opens the notebook.
30. Task glyphs match in the reader, Tasks view, chips and both editors (▢, ■✓, ▢◷, ▢⊘); TaskBox's tooltip / screen
    reader text starts with the state.
31. A line's ⋯: TASK heading, items, a rule, TAGS heading; ↑ ↓ skip headings and the rule.
32. **⋯ on the last task line of a long transcript: the whole menu shows** (it opens upward). In a short window it
    scrolls inside instead of being cut off; scrolling inside it doesn't close it; scrolling the page does.
33. Relink review: chips (hover lights that ink); Don't link on a matched row (count drops, after Save that line has no
    ink); leftover Add to ▾ search by "#7" or a word, suggestion first; two rows marked Sketch with a typed label → one
    sketch line with it; "+ New line" edits text and the summary says "1 new line"; every row Don't link → Save disabled.
34. Trigger a Relink refusal with a Library draft open: it names "JPI Dotted · P12"; Claude's `edit_transcript` refusal
    still says "B…/P… has unsaved transcript edits…".

**Header, panels, keys (V4-23, V4-24)**
35. Header at 1200 and 1920 px: nothing overlaps with the capture bar showing; Tasks lights in the switch.
36. Library left panel shows CONTENTS / TASK GROUPS / TAGS headings; Timeline DAYS; the Editor keeps its tabs
    (On canvas · Transcripts · Pages).
37. Editor selection → Print…: the list is unchanged; "+ Add selection (N strokes, M pages)" adds them. Don't print.
38. `?` opens the sheet (not in a field, not under a dialog); Ctrl 1/2/3 switch; Ctrl 1 with a Library draft asks.
    Reader: G focuses Go to page, + − 0 zoom / fit, E edits the left page (switching from Ink to Ink + text first).

**Timeline and tags (V4-25, V4-26, TL-03)**
39. Scroll back a week, Open page on a card, Back: the same day, the card outlined and centred. The Timeline tab
    instead: the same day, no outline.
40. Pick 3 Nov, scroll older: "Grown by scrolling from 3 Nov · Back to 3 Nov"; Back to 3 Nov resets.
41. In the Library hover ink → Timeline: lands on the sitting, outlined. With its notebook excluded: "… is hidden by
    your filter · Show it this time" shows it until any filter changes. Back restores the earlier range.
42. An empty data folder: "No ink yet" with Connect pen (Import disabled until connected). No folder set: "Choose
    folder…" opens Settings at Data folder.
43. Tag filter on a project: summary ends "· only the blocks under P…"; an untrusted page shows "Not narrowed … [Relink…]".
44. Filter menu: Only faint on every row; Reset all clears type, notebooks and tags; tag column reset reads "Clear".
45. A range over 12,000 strokes → Load range: in-app confirm.
46. A Person tag: Tasks | Blocks, then Sketches, Mentioned, Pages; fold Pages, open another person: folded; a project:
    open. A day from last year shows its year; range presets show their dates.

**Pen (V4-07), with the pen; don't delete unless you mean to**
47. Manage pen memory: names, "NCode …", then per-notebook "✓ All N pages on the pen are in the data folder" or the
    amber "N of M … aren't in the data folder (P…)"; Delete disabled while "Checking the pen's pages…"; Select all skips
    amber ones.
48. Close Manage pen memory while it is still loading: no Import from pen pops up later.
49. Import from pen: "Import 2 notebooks"; afterwards the toast offers Save… (opens the Editor's save dialog).

## Review fixes (parent review of 50611db)

The parent review (three independent reviewers) found nothing that loses data and no change to writes, sidecars or
IPC. These came out of it; `npm test` afterwards: 143 files, **2,720 tests**, all passing; `npm run build` succeeds.

1. **⋯ menu focus.** OverflowMenu focused its first item while the menu was still `visibility: hidden` (placement
   not applied), so Enter closed the menu instead of picking. It now waits a tick after placing.
2. **Double save from the Pages tab's Edit.** With the dialog kept open on save, a double click wrote twice and the
   second write gave new lines new ids. SavedTranscriptEditor holds `saving` while it writes; the Edit dialog's new
   `busy` prop disables Save and Cancel ("Saving…") and stops Escape / the backdrop until the write settles.
3. **Point-edit keys after a re-sort.** `selectedPoints` keys (`"strokeIdx:pointIdx"`) now follow their strokes when a
   page load re-sorts the canvas, and so does `lastSelectedIndex`: one mapping (`lib/index-remap.js` `positionMover`,
   `remapPointKeys`), applied through `stores/selection.js` `onStrokesReordered` before the stroke selection moves,
   so point-edit's prune never sees new indices beside old keys. CLAUDE.md "Canvas stores" updated.
4. **Toast under dialogs.** AppToast sits at z-index 10090: above every dialog and prompt, below ConfirmHost.
5. **Import from pen backdrop.** A backdrop click no longer cancels while any notebook is ticked (`dirty`).
6. **Backspace in point-edit mode** with no points selected does nothing (it marked whole strokes); Delete there
   still deletes strokes, as before.
7. **Re-transcribe and a pending transcription.** When the page has an unsaved transcription from this session,
   Re-transcribe asks first ("Drop it and re-transcribe" / "Keep it"): Undo can't bring that run back.
8. **Relink Save summary** counts only the word fixes `buildRelinkSpec` writes (linked lines whose text changes), so a
   Don't-link row's fixes no longer count.
9. **Undoing a delete mark** checks that the mark is on the stroke it takes it off (and that a mark it puts back is
   off), instead of taking the first stroke with that key; otherwise it refuses.
10. **A refused undo stops there.** The entry stays on top and the warning toast offers **Skip it**; the next Ctrl Z
    no longer takes back the edit below it.
11. **"Show it this time" under a tag filter.** A page still in the index but with no scoped ink on the clicked day
    now counts as hidden, and showing it puts its whole entry back for that time.
12. **Reader E.** An edit request is good for 3 s and only while its page is shown (a page that failed to load no
    longer leaves it armed), and the reader's keys stand down while a ⋯ menu is open.
13. **CLAUDE.md's "15-minute undo window"** was already replaced in 50611db by the undo stack's real rule (cleared by a
    save that wrote any page and by Close all pages); only the v3.31.0 CHANGELOG entry still quotes the old phrase,
    as history.

Tests added: `index-remap` (positionMover, remapPointKeys), `editor-keys` (Backspace in point mode), `retranscribe`
(asks / doesn't ask), `relink-review` (written fixes only), `edit-history` (mark checks), `edit-history-store`
(refused entry stays, Skip it, no fall-through), `timeline-place` (scoped day hidden, shown whole), `viewer-store`
(edit request freshness and page).

**Note on history:** commit 17a8863 (the shell area) does not build on its own: it deleted nothing that BookViewer
imported, but BookViewer still imported `TaskToast`, whose removal landed in the next commits. Left as it is, as asked;
every later commit builds.

Manual checks to add: (a) ⋯ on any line, press Enter at once: the first item runs; (b) Pages tab → Edit… → Save
double-clicked: one write, the button reads "Saving…"; (c) Edit points on a stroke, select a point, load another day
from the Timeline, Delete: the same point goes; (d) tick a task with Settings open: the toast shows above it;
(e) Import from pen: clicking outside does nothing while a notebook is ticked; (f) point-edit mode, no point selected,
Backspace: nothing is marked; (g) transcribe a page (don't save), then Re-transcribe it: it asks first; (h) Relink:
take a word fix, then Don't link that row: the summary drops the fix; (i) mark strokes deleted, change them so the
undo refuses, Ctrl Z twice: the same refusal twice, Skip it, then the edit below; (j) tag filter on, click Library ink
outside the tag's blocks → Timeline: "Show it this time" appears; (k) open a page's ⋯ in the reader, press E: nothing.
