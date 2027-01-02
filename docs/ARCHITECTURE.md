# Architecture Reference

Component hierarchy, store inventory and library inventory. CLAUDE.md holds the
rules that must not be broken; this file is the map you look things up in.

## Navigation and the Library

(Moved from CLAUDE.md.)

The right pane is one of four destinations, **Library** (`BookViewer`), **Timeline** (`TimelineFeed`),
**Editor** (`StrokeCanvas`) and **Sheets** (`SheetsView`, v5.2.0), a view over `viewerMode` + `bookViewMode` (`lib/navigation.js`). Every route between
them goes through `navigateTo()` / `openPageInLibrary()` (`stores/viewer.js`), the one place the unsaved-transcript
prompt is asked. The app opens on the Timeline, and live pen ink switches to the Editor. The left panel's tabs follow
the destination (`CONTEXT_TABS` in `lib/left-panel.js`: Library → Contents, Timeline → none since v5.0.0, Editor → On canvas ·
Transcripts · Pages; `panelTab` is what shows; `frameFor()` decides whether the panel shows at all, v5.0.0). The Library's one tab follows its view (v3.14.0, `LibraryNav`,
`libraryNavKind()`): Contents, Groups beside Tasks (the Tasks view's groups), Tags beside a tag's page; notebook names and volume
routing are in Settings → Notebooks. With no page open the Library (`LibraryBrowse`) shows notebook cards
(`LibraryHome`), or tag cards when grouped by Tag (`libraryGroupBy`), one notebook's page grid (`NotebookPages`,
`libraryNotebook`), a tag's or the Untagged pages (`TagPages`), or the suggestions queue (`TagSuggestionQueue`); the
last three come from `libraryView` (`openLibraryView()`). Every page grid is `PageGrid` (tag filter, Select + bulk
tagging). The header's global search (`SearchField`, Ctrl K) covers words, dates, notebook names and tags
(`lib/global-search.js`, `lib/search-query.js`, index built once per scan in `stores/library.js`). The reader has a
tag strip beside the pages (`ReaderTagsLayout` / `PageTagsStrip`). The Library reader (package D) shows each page as Strokes, Transcript or
Ink + text (`'inktext'`), with shared zoom and Go to page in the pane toolbar (`SpreadToolbar`), rotation on
each page's corner, and ←/→ page turns (`lib/viewer/page-reader.js` `pageTurnKey`). Tab ids (`'strokes'`, `'transcription'`, `'saved-pages'`, `'books'`, `'dates'`,
`'contents'`) predate the labels, so don't rename them (`stores/canvas-transcribe.js` calls `setActiveTab('transcription')`).
Pages turn through `readingList` (v3.2.0, `lib/viewer/reading-order.js`): a page opened from a tag's pages, Untagged or a
filtered grid carries that grid's pages (`readerSequence`, notebook then page) and the reader starts in **Tag** order
(Book | Tag toggle in `SpreadToolbar`); anything else reads in Book order. The tag manager is a Library view
(`libraryView` `{ kind: 'tags' }`, Manage tags on the home). So is **Tasks** (v3.4.0, `{ kind: 'tasks' }`, from the
Library home's Tasks card or the header's Tasks button with the open count; `components/tasks/`): every line with a
TODO / DONE / WAITING / CANCELLED state from the scan's `tasks` summaries, Open / Waiting / Done / Cancelled / All, grouped by project tag,
date written or notebook; a row's page link opens the reader on that line (`focusReaderLineId`). The reader's
transcript markers tick too, a ⋯ menu beside each task sets / clears WAITING and CANCELLED (v3.5.0), and a toast offers Undo. The open page, reading order and grid filters are
session-only: each launch opens the Library on its home.

### v5.0.0 structure (Field Book, docs/style-refresh/)

The component tree and the v4.0.0 notes below predate these; where they disagree, this section wins. Look and layout
only: the data format, save, transcription, pen and MCP are unchanged.

- **Look**: every color, font, radius and shadow is a token in `src/styles/theme.css` (fonts bundled in `styles/fonts.css`);
  `lib/theme.js` / `stores/theme.js` put one of five background colors on `<html data-theme>` (Settings → Display,
  `settings/ThemePicker`). Shared pieces in `components/ui/`: `TextTabs`, `Segmented`, `TextButton`, `SolidButton`,
  `MarginPage` / `MarginRow` (the red margin line at `--margin-col`, 156 px), `Icon` (inline SVG line icons), `Resizer`
  (a draggable edge; sizes in `stores/panel-widths.js`, limits in `lib/panel-widths.js`). `TagChip` draws a project as its
  number in mono inside an outline (`size="heading"` for group heads), PRELIMINARY dashed. Since v5.1.0
  `projectLabel="name"` puts the project's name in the same outline instead (the number when it has none; its tooltip
  always names both, `lib/project-label.js` `projectChipText()`): only the Timeline passes it.
- **Header**: `DestinationSwitch` is a `TextTabs` (Library · Timeline · Editor · Sheets · Tasks N); an orange edge runs down the
  window's left side. `TasksButton` is gone.
- **Frame**: `lib/left-panel.js` `frameFor()` is the one rule for App and LeftPanel. The Timeline and the Tasks view use
  the full width, no left panel and no PaneToolbar, except the panel shows with Search while it is open. The Days tab
  (`DatesTab`) is gone: the strip and the feed cover its jump list. The Editor's panel is a rail of three icons (On canvas,
  Transcripts, Pages) that never goes away; `stores/left-panel.js` keeps one collapsed flag for the reading views and one
  for the Editor (closed until opened). A finished Transcribe in the Editor opens it on Transcripts.
- **Timeline**: `TimelineHead` has the month / day strip (`ActivityStrip`, 80 px, across the margin line; Month / Year /
  All zoom only), Today above the month, `RangeMenu` (the one date control, `lib/range-picker.js`), the Transcript switch
  (`stores/feed-transcript.js`), Points to today, View ▾ (v5.1.0: Projects, Number | Name, `stores/project-label.js`,
  read by `FeedPartMarks`, `FeedTasks`' rows and `PointedHerePanel`'s chips, which also open the tag's page), Load into
  Editor, then filter chips. `FeedDay` puts the day
  number and sitting times in the margin. `FeedPart` heads each sitting with the notebook and page, project chip and
  people, an "N open" button that opens `FeedTasks` (the page's open tasks, `TaskRow` `entry` form, ticks through
  `changeTask()`; state in `stores/feed-tasks.js`), and `FeedLines` (the sitting's own lines, `lib/viewer/feed-lines.js`)
  beside the ink; widths from `lib/viewer/feed-columns.js`. `PointedHerePanel` is headed "Points to today" and its boxes
  tick.
- **Tasks** (`tasks/TasksView`): `TaskDateStrip` (open tasks by day written, `lib/task-strip.js`; click a day for
  `taskDays`), the controls, the jump row (the old Task groups panel), then groups headed count · number · name ·
  "4 TODO, 1 WAITING" · Open project (`tasks/task-group-label.js`). Rows are ruled lines with the box in the margin, days
  waiting on WAITING (`waitingFor`), the text opening its page; the ⋯ shows on hover and focus. No "overdue".
- **Reader**: `library-nav/PagesPanel` (+ `NotebookSwitcher`, `viewer/GoToPage`) replaces the Contents tree while a
  notebook or page is open (`lib/viewer/pages-panel.js`, records only). `PageHeader` leads with the first line as title,
  then page, day, project, people; Mark sketch moved there; ‹ › moved to the toolbar (`PageTurnButtons` is gone).
  **Focus mode**: `viewer/FocusControl` (in BookViewer; the only opener and closer, so the unsaved question is asked),
  `FocusBar` (48 px: Leave focus, notebook, pages, Pages · Transcript · Details · One page), `FocusPages` (thumbnails by
  twos), `FocusSide` (transcript and details); the pages' headers and transcripts are moved there by `lib/viewer/portal.js`.
  Rules `lib/viewer/focus-mode.js`, state `stores/focus-mode.js` (`focusMode`, `focusParts`, `readerActions`).
- **Editor**: one tool row and one thin view bar (`styles/editor-bars.css`; fold rules still `lib/fold-to-fit.js`, which
  now counts margins and allows negative priorities); Tags and rotate moved to the tool row; Deselect decorative also in
  Select ▾. `lib/canvas-keep-view.js` keeps the same ink in view when the panel opens or closes; `lib/canvas-labels.js`
  sizes the page names on the canvas. The canvas is transparent over the element's `--paper`.
- **Library home**: Recently opened, Tasks (`viewer/LibraryHomeTasks`, three newest open tasks as `TaskRow`s that tick;
  `TasksCard` is gone), then Notebooks | Tags tabs with sort, type, Cards / List, Suggestions and Manage tags on the line
  under them. Notebook cards list project numbers, open tasks, sketches, percent transcribed and to relink
  (`lib/library-facts.js`). Tag pages lead with the number at heading size; Tasks and Blocks side by side when wide.

### v4.0.0 structure (the v4 review's Wave 3)

The component tree below predates some of these; where they disagree, this section wins.

- **Header** (`layout/Header.svelte`): three groups. *Where*: `HistoryButtons` ‹ › and `DestinationSwitch` (Library ·
  Timeline · Editor · Tasks N; Ctrl 1/2/3; Tasks lights on the Tasks view and still runs
  `openLibraryView({ kind: 'tasks' })`). *Find*: `SearchField`. *Do*: Unsaved, `ActionBar` (in the Editor ↶ Undo
  <what> · ↷ Redo · Transcribe · Save), `PrintListButton` ("Print…" / "Print list"; never adds the Editor selection,
  the picker offers "+ Add selection"), `PenChip` (`PenConnect` while disconnected, with the failure reason from
  `lib/pen-connect.js`), `SettingsButton` (⚙ with the amber folder dot and the red unread-errors dot).
- **Settings** is `settings/SettingsModal.svelte` on `Dialog.svelte`: Pen · Notebooks (`books/BookCard`, Start Vol N…
  asks) · Data folder · Handwriting · LogSeq export · Claude (the `allowClaudeEdits` switch) · Display (Pressure ink
  style) · Maintenance (embedded `MaintenanceSettings`) · Activity log (`ActivityLogSection`; 300 entries). Sections
  stay mounted while it's open; a half-typed folder (`FolderPathField` `pending`) makes it `dirty`.
  `openSettings(section)` (stores/ui.js) opens it at a section and remembers it.
- **Left panel**: a destination with one tab shows a heading ("Contents", "Task groups", "Tags", "Days",
  `panelUsesHeading()`); the Editor keeps its tabs, the first labelled **On canvas** (id `strokes`: `StrokeList` /
  `StrokePageCard`, one row per page with a show/hide tick, unsaved badges, tags, Load missing strokes, ✕; strokes on
  expand). Show/hide is `stores/canvas-pages.js` `shownPages`, shared with the bottom bar's Pages ▾.
- **Editor** (one title row since v4.11.0, docs/EDITOR-TOOLBAR-MOCKUPS.html option C): `canvas/EditorSelectMenu`
  (Select ▾: all, none, Close all pages), `CanvasSearch collapsible` (🔍 until used, Ctrl F), the count,
  `canvas/EditorToolbar` (selection actions in a fixed order), then ActionBar's Undo / Redo / Transcribe / Save;
  `canvas/SelectionMenu` (More ▾ and right-click, one list from `lib/selection-actions.js`, Edit points included),
  `canvas/EditorViewBar` (zoom, Fit, Reset view, Order, Strokes | Text, Pressure ink style…, Layout ▾ with Reset view
  and page order too, then Pages ▾ and `canvas/EditorPageTools`: 🏷, rotate, `ExportMenu`). Neither bar wraps: both
  fold to fit with `lib/fold-to-fit.js` (`data-fold="N"`, highest first; Delete, Decorative, More ▾, Transcribe and
  Save carry none, so they never fold; whatever folds is in a menu or keeps its icon and tooltip).
  Keys from `lib/editor-keys.js`; the undo stack is `stores/edit-history.js`. `SaveConfirmDialog` is on the shell
  with `lib/save-summary.js`'s sentence. Canvas page labels get names through `canvas-renderer.js` `setPageNames()`.
- **Library reader**: `PageHeader` has one Page ⋯ (Open in Editor, Print this page…, Add to print list, Relink
  again…); `TranscriptPane` has Edit + Transcript ⋯ (Edit lines…, Relink…, Re-transcribe…, Mark sketch, Copy as
  markdown; `lib/transcript-menu.js`, also on Pages-tab `PageCard`s). Library Edit is `viewer/TranscriptEditPane`
  (the Edit dialog's keys, Undo / Redo, Split). Task glyphs: `tasks/TaskGlyph` (`taskGlyph()`), TaskBox is a button.
  Page marks ✓ / ↻ (`pageStatusMark`), "↻ N to relink · Relink all…" opens `RelinkOldDialog` with a `book` scope.
- **Relink review**: `RelinkCounts` (chips), `RelinkLeftoverChoice` (Later · + New line · Add to #N ▾ · Not text ·
  Sketch) with `RelinkAddTo` (searchable, suggestion first), `RelinkMatchCell` (Link / Don't link), one sketch
  label, Save with `saveSummary()`.
- **Timeline**: `FeedStatus` (no folder / error / loading / No ink yet), `TimelineHeadNotes` (grown by scrolling,
  Show it this time), `ScopeNote` (why a page wasn't narrowed, Relink…); loads in `stores/timeline-actions.js`; the
  place and focus in `lib/timeline-place.js`. Filter menu has Reset all.
- **Tag pages** (`TagPages`): every list follows the notebook type filter (v4.7.1, `inTypeFilter`, "N pages hidden" · Show all); the tag's details with Edit details… (`TagPageDetails`, v4.7.0) and Merge into… in the header (`TagMergeButton`), then Tasks | Blocks side by side, then folding Sketches, Mentioned, Pages
  (`FoldHeading`, `lib/tag-page-groups.js`, per tag type).
- **Dialogs**: `dialog/Dialog.svelte` + `SelectAllBar`; the pen dialogs share `pen/PenBookRow`. `ShortcutsSheet` (`?`)
  lists `lib/shortcuts.js`. The only toast is `AppToast` (`stores/toast.js`): tasks, Claude's edits (Open), tags,
  pen import (Save… / Show in Editor), Editor edits (Undo / Save…), re-transcribe (Undo), Timeline, MyScript.
- Removed in 4.0: `SettingsDropdown`, `McpEditToast`, `TaskToast`, `SelectionTranscriptMenu`, `SketchActions`,
  `StrokeItem`, `StrokeBookAccordion`.

## Component Hierarchy
```
App.svelte (Root)
├── Header (one 44 px row: name, `nav` slot = Library | Timeline | Editor from App, search, Unsaved marker)
│   ├── SearchField (global search, Ctrl K: words, dates, notebooks, tags)
│   │   └── SearchResults (Tags / Pages / Notebooks / Days; Enter opens, Shift+Enter → Editor)
│   ├── ActionBar (capture buttons inline in the header row, compact: Save, Delete, Undo, Clear,
│   │   Transcribe; labels drop to icons on a narrow window; always mounted, `visible` from
│   │   `lib/capture-bar.js`; Save runs in `stores/canvas-save.js`, Transcribe in `stores/canvas-transcribe.js`;
│   │   CaptureProgress draws the transfer / transcription progress popups)
│   ├── PenChip (pen state + battery; Connect; while connected, the dot + name open the pen menu:
│   │   Import from pen (offline import) · Manage pen memory… (PenMemoryDialog) · Disconnect)
│   └── SettingsDropdown (gear, warning dot when the data folder is not ready; folding SettingsSections, v3.14.0:
│       │                 Pen, Notebooks, Data folder, LogSeq export, Handwriting recognition, Maintenance)
│       ├── BooksTab (Settings → Notebooks: per-notebook aliases + volume routing)
│       ├── settings/MaintenanceSettings (the Maintenance section, v3.21.0 split; its buttons set
│       │   `maintenanceTool`, and settings/MaintenanceDialogs, mounted outside the dropdown, opens:)
│       ├── ConvertTaskBoxesDialog (Maintenance → Convert task boxes…: preview, then write; v3.3.0)
│       ├── RelinkOldDialog (Maintenance → Relink old transcripts…: preview, Run, review queue; v3.21.0)
│       ├── DuplicateStrokesDialog (Maintenance → Clean up duplicate strokes…: preview, then write; v3.18.0)
│       └── ActivityLogDialog (Maintenance → 🩺, filter by level + copy)
├── LeftPanel (contextual tabs — see "Left panel tabs" below; folds to a 48 px rail, `stores/left-panel.js`)
│   ├── LibraryContents ("Contents", Library — notebooks and pages from the scan, ● = transcribed)
│   ├── StrokeList ("Strokes", Editor — browse by book/page)
│   ├── TranscriptsPanel ("Transcripts", Editor — review only since v4.1.0)
│   │   └── TranscriptionView (Review — incoming MyScript results; each page card has a
│   │       PageTagsInline row, as does TranscriptionEditorModal's footer, and a Copy button)
│   │       └── ReviewTranscriptLines (the run's lines via TranscriptLines, hover copy of a line +
│   │           children; task boxes read by reviewLinesForCopy, v3.10.0)
│   ├── PanelSearch ("Search", any destination while open, v4.1.0 — every page the header search
│   │                matches, best match first; opens in the reader, or Open in Editor)
│   ├── SavedPagesTab ("Pages", Editor — folder-backed page list: import, export, edit structure;
│   │                 a PageCard on the canvas has a compact PageTagsInline row, v3.19.0)
│   └── (DatesTab, "Days", removed in v5.0.0: the Timeline has no left panel)
└── Canvas Section (destination from `$destination`, in App.svelte)
    ├── PaneToolbar (Library and Timeline only: breadcrumb + ViewMenu "View ▾")
    │   └── SpreadToolbar (open Library page or page grid: Book | Tag order (when there is a sequence) ·
    │                      Go to page · − % + Fit for both pages)
    ├── StrokeCanvas (Editor — live capture/edit)
    │   ├── panel header ("Editor"): Select all · Select none · CanvasSearch · stroke count ·
    │   │                ActionBar's row (Undo delete · Close all pages · Delete · Transcribe · Save, moved here, v3.14.0)
    │   ├── top toolbar: Decorative · Make sketch… (v3.29.0, was Duplicate) · Edit Points · Volume ▾ · Set time… ·
    │   │                ⋯ (SelectionTranscriptMenu, v3.20.0: Mark as Not text / Clear Not text, Relink selection…,
    │   │                Duplicate (v3.29.0, Ctrl+D); also on a right-click on the canvas) ·
    │   │                Text · Copy · rotate · 🏷 Tags (CanvasPageTags: a PageTagsInline row per target page,
│   │                lib/canvas-page-targets.js, v3.19.0) · Layout ▾ (hidden with the bottom bar while the
│   │                canvas is empty)
    │   ├── EditorEmptyState (empty canvas: Load a day from the Timeline · Pick pages… · Connect pen)
    │   ├── bottom bar: zoom · Fit · Reset View · SketchActions (the Pressure ink checkbox · Pressure ink style… (SketchStylePopover), v3.20.0, one checkbox since v3.32.0) ·
    │   │               PageSelector (chip tooltips list the page's tags) · Export ▾
    │   ├── Canvas Renderer (Drawing engine)
    │   └── PointEditPanel (Edit Points mode — stray-point list + delete)
    ├── BookViewer (Library — read/edit saved pages as a book; ←/→ turn pages through `readingList`)
    │   ├── LibraryBrowse (no page open: picks the home, a notebook's grid, a tag's grid, the queue or Manage tags)
    │   │   ├── LibraryHome (Recently opened row, the Tasks card, then notebook cards or, grouped by Tag, tag cards)
    │   │   │   ├── LibraryHomeTasks (v5.0.0, was TasksCard: the four counts, three newest open tasks as TaskRows, All N tasks)
    │   │   │   ├── LibraryHomeHead (summary, Group by Notebook | Tag, sort chips, Suggestions (n), Manage tags, Rescan)
    │   │   │   ├── NotebookCard ×N (fan of 3 recent pages, name, Vol badge, pages, written, transcribed %)
    │   │   │   └── TagCardGrid (Projects / Keywords headings, each collapsible, v3.11.0) → TagCard ×N, or TagPill ×N in Pills (v3.11.0) + dashed Untagged card
    │   │   ├── NotebookPages (a notebook's page grid; `libraryNotebook`; Last written | Page ↑ | Page ↓,
    │   │   │   `notebookPageSort`, sortPageTiles, v3.10.0) → PageGrid
    │   │   ├── TagPages (a tag's pages, or the Untagged pages, across notebooks; `libraryView`; Page order | Last written sort, `tagPageSort`, sortTagPageTiles, v3.11.0; Print…, v3.23.0) → TagPageDetails (v4.7.0: the details read-only, Edit details… opens TagDetails `bare` in place), TagMergeButton (v4.7.0: Merge into…, `mergeTags` with the toast's Undo), PageGrid, TagTasksPanel (v3.12.0; since v3.31.0 one panel for every type: tasks by block scope plus a project's hint rows, `tagTaskRows`, chips and Copy agenda; a Person's WAITING that name them listed apart; PersonItems folded in); TagBlocksList (Person / Project: Blocks, grouped by the sort through lib/tag-block-groups.js, expandable, v4.0.3; v4.10.0: a whole-page entry shows the page's lines, Text | Ink switch, `tagBlocksView`: Ink draws each block with TagBlockInk → the Timeline's FeedPart, pages read near the screen only; groups fold, Collapse all / Expand all); MentionedPages (Person: Mentioned, not tagged)
    │   │   │   PageGrid = TagFilterRow (tags in this grid, Any | All) · Select → BulkTagBar ·
    │   │   │              PageTile ×N (date badge, ✓, tag line, hover "+ tag" popover, amber suggestion dot)
    │   │   ├── TagSuggestionQueue (suggested project numbers by number: Tag all n, Dismiss all, Re-check)
    │   │   ├── TagManagerView (Library › Manage tags, `{kind: 'tags'}`)
    │   │   │   ├── TagManager (Undo bar; tag / type / pages / notebooks, headers sort; chip opens the tag; Details, Rename, Merge into…, Delete; reset dismissals)
    │   │   │   └── TagDetails (v3.22.0: the chosen tag's type (Project fixed; Topic | Person), display name, aliases, company / client, Active, job, note; Save writes `info`)
    │   │   └── TasksView (v3.4.0, Library › Tasks, `{kind: 'tasks'}`: state toggle chips (TaskStateChips, v3.12.0), Group by (v3.23.0: Person too); a project or person heading opens its tag page; follows the notebook type filter with a hidden-count notice and Show all tasks (v4.13.0, `visibleTaskRows`))
    │   │       └── TaskRow ×N (TaskBox · text · under "parent" · page link · date written · project chip · TaskMenu ⋯)
    │   │   (PageThumb: lazy thumbnail via lib/viewer/thumbs.js; also in the fan, Recent row, search)
    │   ├── TaskToast (v3.4.0: "Marked DONE · B3017 p.142  Undo", for the Tasks view and the reader)
    │   └── ReaderSpread (the open page or spread; split out of BookViewer in v3.2.0)
    │       ├── ReaderTagsLayout (wraps the spread; a container query folds the strip into a bar under 900px)
    │       │   └── PageTagsStrip (P12 | P13 · TagInput: chips + type-ahead · Suggested from transcript ✓ ✕)
    │       └── PageSpreadView ×1–2 (one page: header + Strokes | Transcript | Ink + text)
    │       ├── PageHeader (title, strokes, written-on date / day chips, Open in Editor icon; Relink… on a page
    │       │   whose lines can't be linked to ink, v3.21.0 → RelinkDialog, mounted in App, rows in RelinkRows)
    │       ├── PageInk (SVG render, per-page zoom/pan/fit, refit on resize)
    │       │   ├── OrientationControl compact (page corner)
    │       │   ├── SittingInk (highlighted day / line redrawn in ink, inside the SVG)
    │       │   ├── DateMarkLayer (v4.4.0, in PageInk's slot, same transform as the ink: underlines under date
    │       │   │   phrases; hover / focus → DateMarkChip, click / Enter → that day's Timeline; ReaderInk computes them)
    │       │   └── SittingHover (hover hit-test + capture-time label; click → that day's Timeline)
    │       ├── DateMarkChip (v4.4.0, beside PageInk in ReaderInk: the hovered mark's day; "N dates not marked" list)
    │       └── TranscriptPane (inline edit, copy LogSeq markdown)
    │           ├── TranscriptEditToolbar (Library Edit: Add, Delete, Merge, the ticked group's moves, Copy all, Save, Cancel)
    │           ├── TranscriptEditList (Library Edit's rows and keys, the deleted lines' ink choice, the delete prompt, v3.20.0)
    │           └── TranscriptLines (read view, line → ink hover, empty state; task markers are
                                TaskBox glyphs + TaskMenu, v3.4.0)
    ├── SheetsView (Sheets: docs/SHEETS-SPEC.md; all in components/sheets/)
    │   ├── SheetList (cards, New sheet…) + SheetDialog (new, rename)
    │   ├── SheetBar (name, save state, undo, zoom, Freeze, Export…) + SheetExportDialog
    │   ├── SheetStage (pointer and Space: select, drag, resize, pan, zoom) → SheetTools (snaps, Measure, Tidy up), SheetRuler × 2,
    │   │      SheetPaper (paper, SheetGrid, SheetInk: one item's picture, drawn by a worker, ItemTitle), SheetOverlay (selection, handles, guides)
    │   │   └── while hiding strokes: HiddenInk (pink), HideLayer (loop, box, click), HideBar (tools); while measuring: MeasureLayer, MeasureBar
    │   └── SheetProps → SheetSetup (PaperSize: width, height, Swap, common sizes; margin) + SheetFrame (template, its words) + BlockDialog (title block: a sheet or a file) | WordsProps + WordsHand (typed words, their lettering) | ItemProps + ItemScale (title, known length, scale) + ItemArrange + ItemStrokes + ItemLines (place, crop | align, stack | hidden | lines) | ManyProps (several: ItemArrange, ItemLines for all of them); InchField
    │   (left panel tabs while a sheet is open: SheetAddPanel (Pages | Sketches | Text = SheetAddWords → LettersDialog + LetterGrid: My letters…), SheetItemsPanel; AddToSheetDialog is in App, SheetFields shared with SheetDialog)
    └── TimelineFeed (Timeline — the Dates range as a scrolling feed;
        │             grows the range as you scroll off its end)
        ├── TimelineHead (‹ RangeMenu › · summary · Pointed here (v4.8.0 switch) · BookFilterMenu (+ TagFilterColumn; v4.8.1 closed projects hidden unless Show closed) · Load range into Editor)
        │   ├── RangeMenu ("Range ▾": From / To, Latest day · 1 · 7 · 30 days)
        │   └── ActivityStrip (the ink as a zoomable strip; the range as a draggable window)
        │       └── StripScroll (its 6 px scroll bar, shown only while zoomed in)
        ├── FeedDay ×N (one per day with ink; loads its pages when near; ⋯ = Load day)
        │   ├── PointedHere (v4.3.0: "N notes pointed here", lines from other days whose dates name this day; hidden while the panel shows)
        │   ├── PointedHerePanel (v4.8.0: the same rows as cards with their block, a sticky column right of the day headed
        │   │    "References <day>", empty on a day no ref points at;
        │   │    only with the Pointed here switch on and a pane of at least 1000 px)
        │   ├── FeedDayStatus (v4.8.0: reading / error / placeholder, moved out of FeedDay)
        │   └── FeedCard ×N (one sitting — any number of pages; ⋯ = Load sitting)
        │       └── FeedPart ×N (one page's share: Open page + ⋯ (Whole page ⇄ strip))
        │           │   (OverflowMenu is the shared ⋯ list, position: fixed)
        │           └── FeedStrip (v4.5.0: the strips or whole page, a div role="button" that expands; DateMarkLayer
        │                per strip + DateMarkChip: the sitting's date marks, every mark when expanded; FeedDay computes them)
        ├── FeedEmptyDay (v4.10.0: a day without ink kept by emptyDayMarks: pointed at, today, a one-day range's day;
        │    date, "Nothing written", its Pointed here open or the column; reads no page)
        ├── LiveInkWindow (the live pen window: last in today's FeedDay / FeedEmptyDay, or above FeedStatus with no days;
        │    LiveInkSheet = its two canvases, LiveInkResult = what Transcribe made, with Review… and Save…)
        ├── LiveInkPill ("Writing on P42 · Show", over the feed while the window is out of sight)
        ├── FeedGap (a run of other empty days, one line)
        └── FeedEnd (the foot: empty range, Show earlier / later days, "that's everything", Back to top)
```

**Destinations (v3.0 package C).** The right pane is one of three destinations,
**Library** (`BookViewer`), **Timeline** (`TimelineFeed`) and **Editor**
(`StrokeCanvas`), chosen in the header. They are a view over the two store fields
that existed before (`lib/navigation.js`: library = `viewerMode 'book'` +
`bookViewMode 'books'`, timeline = `'book'` + `'timeline'`, editor = `'editor'`,
which leaves `bookViewMode` as it was), exposed as the derived `destination`.
Every route between them goes through **`navigateTo(dest)`** (`stores/viewer.js`),
which asks "Discard transcript edits?" when leaving for anything but the Library
with `viewerDirty` set; opening a particular page goes through
`openPageInLibrary(book, pageId)` (feed **Open page**, search results, the contents
list). Unsaved strokes never prompt. `showEditorForLiveInk()` keeps its own rule.

Over the Library and the Timeline sits **PaneToolbar**: a breadcrumb (Library ›
notebook › P12–P13; "Library" goes back to the notebook cards, the notebook crumb to
that notebook's page grid) and **View ▾**, which
offers only what applies (`lib/pane-toolbar.js` `viewOptionsFor`): Strokes |
Transcript | Ink + text, Spread | Single and **Times** (hover-to-reveal capture time,
`sittingHoverEnabled`) and **Date marks** (v4.4.0, `dateMarksEnabled`, on by default) for an open page showing
ink, **Paper** where any book has paper,
Newest | Oldest in the Timeline (`feedOrder`). Spread/Single and
Strokes/Transcript drive the bound `BookViewer` instance, whose `guardNav()`
asks before dropping edits. The Editor has no pane toolbar. With a page open the
toolbar also holds **SpreadToolbar** (Go to page, shared zoom); the crumb reads
"P26–P27 of 13". Each page's header has the written-on chips (hover = that day's
ink, click = that day in the Timeline) and **Load sitting into Editor** (package D). Hovering ink in Times mode draws the day it was
written in black, the rest grey, with the date and time; clicking opens that day
in the Timeline (`SittingHover` + `SittingInk`, `page-sittings.js`), guarded by
`navigateTo`.

The Timeline's head says the range and its summary once: **Range ▾**
(`lib/timeline-range.js` presets), the activity strip (drag the window to move,
an edge to resize, across the strip to pick; set on release; the wheel zooms around the hovered month and the
thin scroll bar under it pans; the zoom is session-only and follows the range only when the range leaves it), the book filter and
a quiet **Load range into Editor**. Cards show **Open page** and ⋯ (Whole page,
Load sitting into Editor); a day's ⋯ holds Load day into Editor.

The app opens on the **Timeline** (full width since v5.0.0; until then with the **Dates** tab on the left), showing today when today has
ink on disk, else the most recent day with ink (`loadTimeline()` → `defaultTimelineDay()`; re-picked on every refresh
while `timelineRangeIsDefault`, which any range the user sets clears; the head's **Today** button is
`showTimelineToday()`, v3.10.0), rather
than an empty Editor canvas. Live pen ink switches the pane to the Editor
(`pen-sdk.js` → `showEditorForLiveInk()`, once per stroke; on the Timeline, ink dated today shows in the live pen
window instead, `lib/live-ink.js` `liveInkRoute()`) unless the Library has
unsaved transcript edits; then it stays put, logs a warning, and the strokes are
still captured.

**Collapsible left panel (v3.0 package B).** `leftPanelCollapsed` (`stores/left-panel.js`, localStorage, a missing, corrupt or blocked value means expanded; the Editor's own flag since v5.0.0 means closed) folds the panel to a 48 px rail: expand chevron, one icon per tab (click = `revealLeftPanel(tab)`), the Transcripts badge. `App.svelte` adds `panel-collapsed` to `.main-grid` (`48px 1fr`) and handles Ctrl L and the `[` key (`isPanelToggleKey()` in `lib/left-panel.js`). Tab content is *not mounted* while collapsed. Callers that mean "show me the panel" use `revealLeftPanel()` (`ui.js`: `openPanelSearch`, `openTranscriptReview`); passive callers keep `setActiveTab()` so a collapsed panel stays collapsed. `.app` has no max width: every destination fills the window (the Editor kept a 1600 px cap until the v3.0.0 pre-release review).

**Left panel tabs (contextual since v3.0 package C).** The tabs follow the
destination (`lib/left-panel.js` `CONTEXT_TABS`): Library → Contents
(LibraryNav: Contents, Groups or Tags by the Library view, v3.14.0); Timeline →
Days; Editor → Strokes · Transcripts · Pages. Transcripts is the Editor's only
since v3.14.0 and review only since v4.1.0. **Search** (v4.1.0, `'search'`,
`search/PanelSearch.svelte`) joins any destination's tabs while `panelSearch.open`
(`tabsFor(destination, { search })`): opened by the header's "See all N pages" row /
Ctrl Enter (with the header's text), canvas Ctrl+Shift+F and the Transcripts tab's
link (`openPanelSearch()`), closed by its Close (`closePanelSearch()`), so the
Library and the Timeline keep their heading the rest of the time. `panelTab` (`stores/ui.js`, derived) shows `activeTab` when it belongs to
the current set and the set's first tab otherwise, so nothing is rewritten when
you move. Tab *ids* are unchanged from the pre-v2.7 nested version
(`'strokes'`, `'transcription'`, `'saved-pages'`, `'books'`, `'dates'`, plus
`'contents'`); `stores/canvas-transcribe.js` calls `setActiveTab('transcription')` after a
transcription run. `'books'` is in no set: notebook names and volume routing are
in Settings → Notebooks (the same `BooksTab` component). Pages and Dates stay
with the Editor because they load onto the canvas, and the Pages cards carry
Send to LogSeq, Edit… and Re-transcribe….

**Two searches.** `CanvasSearch` (panel header) searches only pages already loaded
and *pans* to one — <kbd>Ctrl+F</kbd>, Editor only. The header's `SearchField` (v3.0
package E) searches every saved page: words, dates, notebook names, tags and facets,
from any destination — <kbd>Ctrl K</kbd> (`isSearchShortcut`: also from a one-line
field since v4.1.0, never from a textarea / contenteditable or with a transcript in
edit mode). Its dropdown lists 30 pages; the panel's Search tab (v4.1.0) runs the same
`runSearch` over the same `stores/search-context.js` with `limits: { pages: Infinity }`
and keeps the list beside the page (it replaced Transcripts → Search, whose matching
was already the same). The index is built once per scan (`stores/library.js`
`globalSearchIndex`).

**Library home (v3.0 package E).** With no page open the Library shows the notebook
cards (`LibraryHome`) or, when `libraryNotebook` is set, that notebook's page grid
(`NotebookPages`). Card numbers come from the scan records and the unfiltered
capture-date index (`notebookCardList`), never from a page read; only on-screen
thumbnails read pages, through `lib/viewer/thumbs.js`, which never touches the
reader's page cache order.

**Page tags (v3.1.0).** Tags are display metadata on pages, in `pages/_tags.json`
(never in a PageDoc), keyed `"<bookKey>/<pageId>"` like `_orientation.json`. Main
applies per-page patches inside one lock (`electron/tags-sidecar.cjs`); every edit is
worked out in `lib/tags.js` and applied optimistically by `stores/tags.js`. The
Library groups by Tag (`libraryGroupBy`), any page grid filters and bulk-tags
(`PageGrid`), and project numbers in stored transcripts are suggested, never applied
without a click (`lib/tag-suggestions.js`: no page reads, the scan records already
carry the text). Tag components live in `components/tags/`.

**Tag types (v3.22.0).** Every tag is a Project (by the number's pattern), a Person or
a Topic, with optional details in the `info` section of the same file, written in the
same patch and lock (`lib/tags.js` owns the record; `stores/tags.js` `tagInfo`).
`TagChip` reads `tagInfo` itself, so every chip shows the label in its type's colour
(teal project, violet person, grey topic). The tag home and the left panel's Tags
list group by type (Projects, People, Topics: `groupByTagType`); the header search
takes tag facets (`person:` `topic:` `project:` `type:` `is:job` / `is:proposal`).

**Block scope and people (v3.23.0).** A tag on a page (Person and Project; Topic too
since v3.26.0) covers the blocks that name it (`lib/tag-scope.js`: roots, blocks by indent, whole page when
named nowhere), with hand corrections in `_tags.json` `blocks` (same patch and lock).
Scope comes from the scan records' transcript text; only pages with corrections are
read, once per write (`stores/tag-scope.js` `scopeLines`). The Person page (TagPages)
shows Open items, Blocks and Mentioned, not tagged; task rows carry `people`; the
reader's line ⋯ menu has Tag this block… / Not Tom's block (TagBlockDialog, in App)
and the tag strip's Where on this page toggles (ScopeToggles) mark covered lines in
TranscriptLines.

**PRELIMINARY (v4.6.0).** A built-in placeholder project tag for notes written before they have a number. Its tag
page shows **To assign** (`tags/PreliminaryAssignList.svelte`) in place of Blocks: each block still in its scope with
a project box (`tags/ProjectPicker.svelte`, a combobox placed by `lib/menu-placement.js`). A pick is one `_tags.json`
patch (`lib/preliminary.js` `assignPlan`) with Undo, and the block leaves the list. TagChip draws it dashed amber,
TagInput offers it as a project, TagNav shows the to-assign count, and Manage tags won't rename or merge it.

**Sketch lines (v3.24.0).** A drawing becomes a transcript line with `kind: "sketch"`, its
label as `text` and its ink linked by `lineId` (`lib/line-kinds.js`; every write through
`lib/viewer/sketch-lines.js` `saveSketchLine`). Made from the Editor's selection ⋯ →
Make sketch… (MakeSketchDialog, in App) or the reader's Mark sketch box (ReaderInk wraps
PageInk with SketchMarkLayer; PageInk draws the box with BoxSelect; v3.29.0: the pick is drawn in colour through
PageInk `marks` and refined by Ctrl / Shift boxes and clicks, `lib/viewer/sketch-pick.js`). The reader shows a SketchRow (crop
thumbnail through `thumbs.js` keyed by page + line id, label, count, block, ⋯ Rename / Add /
Remove strokes / Print this sketch / Remove sketch); Library Edit and the Edit Transcription
dialog show a thumbnail and an editable label. The scan carries `sketches` per page; the
header search's `has:sketch` and label words give a Sketches group first
(`lib/sketch-search.js`, tags from block scope), and tag pages a Sketches strip
(TagSketches). The stroke flag `sketch: true` is labelled **Pressure ink** in the UI.

**Tasks (v3.4.0).** A task is a transcript line with `checked` set; WAITING is the
optional `marker: 'WAITING'` beside `checked: false`, and CANCELLED (v3.5.0) is
`marker: 'CANCELLED'` beside `checked: true`, both set by hand. The scan carries a
small `tasks` summary per record (built in main by `electron/task-summary.cjs`, which
mirrors `lib/tasks.js` `buildTaskSummary()`), so the Tasks view
(`components/tasks/`) never reads a page. A tick writes one line of one PageDoc
through `lib/viewer/task-state.js` `setTaskState()` and refreshes the scan record, the
page cache and the open reader page (`lastTaskWrite`) without a rescan; it is refused
on a page with an unsaved transcript draft. `stores/tasks.js` applies it
optimistically, with Undo and per-task rollback.

**Three resets, deliberately distinct.** `Reset View` (bottom bar) is zoom/pan.
`Layout ▾` (was `Page Resets ▾`) holds `Reset Layout` (dragged page positions) and `Reset Sizes`
(page scaling). The bottom-bar button was labelled just "Reset", which read as if
it covered all three.

## State Management (Svelte Stores)

All state is managed through Svelte stores located in `src/stores/`. Main-process helpers in `electron/` other than `main.cjs` / `preload.cjs` are pure and tested from Vitest (`page-store.cjs`, `*-sidecar.cjs`, `task-summary.cjs`, `pen-match.cjs`, `mcp-endpoint.cjs`, `mcp-edit-log.cjs`; v5.0.0: `profile.cjs`, the `SMARTPEN_PROFILE` name check and folder; `scan-cache.cjs`, the scan's records in `<userData>/scan-cache/`, reused while a file's mtime and size match, stamped by the builders' code). The MCP server's own modules (`mcp/core/`) are listed in [mcp/README.md](../mcp/README.md).

**Core Data:**
- `strokes.js` - All captured strokes from pen; `pages` (derived, `S/O/B/P` → strokes) and `canvasPageKeys` (derived, `Set<"B{book}/P{page}">`) expose what's currently loaded — the Pages tab reads `canvasPageKeys` to disable Import Strokes for pages already on the canvas
- `selection.js` - Selected stroke indices and selection state
- `pasted-strokes.js` - Duplicated/pasted strokes management

**Transcription:**
- `transcription.js` - MyScript transcription results and cache (`pageTranscriptions`, `setPageTranscription()`, `clearPageTranscription()`, `updatePageTranscriptionLines()`; the single-result `lastTranscription` / `hasTranscription` / `setTranscription` are gone)
- Page-level transcription data with hierarchy

**Saved-Pages Index:**
- `saved-pages.js` — holds the scanned list of `pages/B###/P##.json` records the Library, Contents, Pages tab and search read. Store is `savedPages` (renamed from `logseqPages` in v2.3; nothing LogSeq-specific remains). `applyTranscriptToRecord(book, pageId, lines)` reflects a Library transcript save into its record and drops the page's cached doc
- `library.js` (v3.0 package E) — `librarySort` + `setLibrarySort()` (localStorage `smartpen-library-sort`, try/catch), `libraryPageDates` (`pageDates` of the unfiltered index), `notebookCardList`, `notebookNames`, `globalSearchIndex` (built once per `savedPages` change), `searchRecords`, `searchDates` (`pageDates` of `timelineIndexFiltered`), `ensureTimelineLoaded()`; v3.1.0: `libraryGroupBy` / `setLibraryGroupBy()` (`'book' | 'tag'`, localStorage `smartpen-library-group` via safe-storage), `libraryTagSort` / `setLibraryTagSort()` (`smartpen-library-tag-sort`), `tagCardList` (`tagCards` of `tagIndex` + `searchRecords` + dates), `untaggedSummary`; v3.11.0: `libraryTagView` / `setLibraryTagView()` (`'cards' | 'pills'`, `smartpen-library-tag-view`), `collapsedTagGroups` / `toggleTagGroup()` (`smartpen-library-tag-collapsed`, JSON list of `TAG_GROUPS`), `tagPageSort` / `setTagPageSort()` (`'notebook' | 'recent'`, `smartpen-tag-page-sort`)
- `storage.js` — save status, unsaved-changes flag (`unsavedChanges` writable, `markUnsavedChanges()`, cleared on successful save)
- `book-aliases.js` — custom book name mappings (persisted to `<dataRoot>/pages/_aliases.json`)

**Library and Timeline (since v2.1 as Book View):**
- `viewer.js` — reading-pane state:
  - `viewerMode` (`'editor' | 'book'`, starts `'book'`) — which view the right pane shows; `setViewerMode()`
  - `viewerDirty` (derived) + `markViewerDirtyPage()`/`clearViewerDirtyPage()` — per-page unsaved-transcript-edit tracking, kept **separate** from the canvas `unsavedChanges` so saving a transcript never masks unsaved stroke changes (App's `beforeunload` checks both)
  - `viewerSelection` — the open `{book, pageId}`, session-only (v3.2.0): the Library reopens it when you come back from the Timeline or Editor, but each launch starts on the Library home; `setViewerSelection()`/`clearViewerSelection()`
  - `readerSequence` / `readerOrder` (v3.2.0) — the grid a page was opened from (`buildSequence`: page keys, notebook then page, its filter and origin) and Book | Tag; `setReaderSequence(seq)` turns Tag order on (null → Book), `openPageInLibrary` clears it. `gridFilters` / `setGridFilter(key, {chosen, mode})` keep each page grid's tag filter for the session (`nb:<book>`, `tag:<tag>`, `untagged`)
  - `recentViews` + `recordRecentView()` — recently-opened pages for the home's Recently opened row
  - **Library home + search (v3.0 package E), session-only:** `libraryNotebook` (book key of the page grid
    shown when no page is open) + `openNotebookInLibrary(book, {confirm?})` (asks before dropping an open
    page's transcript edits), `transcriptEditing` (a Library transcript is in edit mode; Ctrl K stays out),
    `readerPages` (page ids on screen, for the contents highlight), `readerFocus` + `focusReaderLine()` /
    `clearReaderFocus()` (a search hit's words for the reader's line highlight)
  - **Timeline feed (v2.9):** `bookViewMode` (`'books' | 'timeline'`, session-only, starts
    `'timeline'`) + `setBookViewMode()`, `feedOrder` (`'newest' | 'oldest'`, default newest)
    + `setFeedOrder()` — persisted to localStorage as a per-viewer convenience. `feedVisible` (derived:
    the Timeline destination). `feedDayInView` (scroll-spy — the day key heading the
    feed's viewport) and `feedJumpRequest` + `requestFeedJump(day)` (a counter, like
    `transcriptSearchFocus`, so asking for the same day twice scrolls twice) — both
    session-only; the Dates tab reads the first and writes the second
  - `sittingHoverEnabled` + `toggleSittingHover()` — the Library reader's hover-to-reveal capture
    time, persisted to localStorage (`smartpen-sitting-hover`, default on)

**Sketch Strokes (v2.4; "Pressure ink" in the UI since v3.24.0, the stored flag stays `sketch`):**
- `sketch.js` — the pressure → thickness render profile (`sketchProfile`, `sketchPresetName`, `sketchPresets`, `sketchProfileSummary`, `applySketchPreset()`, `updateSketchProfile()`, `resetSketchProfile()`). Persisted to localStorage: it's a *display* preference, so it restyles every sketch at once and never touches disk. Any manual edit clears the preset name (showing "Brush" as active after its numbers changed would lie).
- `strokes.js` also owns the flag itself — `sketchStrokeCount` (derived), `setStrokesSketch()` / `markStrokesAsSketch()` / `unmarkStrokesAsSketch()`. Flagging marks the session dirty (the flag lives in the PageDoc) and drops the renderer's cached `_sw` width array.

**Volumes (v2.6):**
- `volumes.js` — capture routing for physical notebooks that share an NCode book id. `volumeRegistry` (`{version, active: {ncodeBook: volume}}`, persisted to `<dataRoot>/pages/_volumes.json`), `activeVolumeFor()`, `applyActiveVolume()` (the single pen→app boundary; **idempotent** — a pageInfo that already carries `volume` is returned untouched, so re-adding an imported stroke can't demote it), `loadVolumes()`, `setActiveVolume()`, `volumesForBook()`
- `strokes.js` also owns reassignment — `reassignVolume(indices, volume)` rewrites `pageInfo.book` to the target book key, clears `blockUuid` (the transcript line belongs to the *source* page) and stamps the in-memory `movedFrom` marker; `clearMovedFromMarkers(book, page)` drops it after the source page saves
- `pending-changes.js` — `getMovedAwayStrokeIdsForPage()` and the `moves` category (see below)

**Dates / capture-date loading (v2.8):**
- `timeline.js` — the capture-date index and the selected span. `timelineIndex`
  (raw index), `timelineRange` (`{from, to}` local day keys), `timelineDays`
  (derived, every day with ink), `timelineSummary` (what loading the range would
  bring in), `timelineRangeDays` (the day list with its page chips),
  `timelineRangeExtent`, `loadTimeline()`, `setTimelineRange()`, plus
  `canvasPageOrder` (`'book' | 'date'`) and `setCanvasPageOrder()`.
  The index is histograms, not strokes (~60KB for a 290-page corpus), so unlike
  the page scan there is no reason to keep it off the heap.
  **Book filter (v2.9):** `timelineExcludedBooks` (a `Set` of book keys, stored as
  *exclusions* so a new notebook appears without being ticked; localStorage),
  `setBookIncluded()`/`includeAllBooks()`/`includeOnlyBook()`, `timelineBooks`
  (every book with its in-range strokes — the menu's rows) and
  `timelineIndexFiltered`. **Every derived store above reads the filtered index**,
  and so must any caller passing `index:` to a date load — that is what keeps the
  grid, tallies, feed and Editor loads agreeing. `timelineIndex` stays raw (the
  book list needs every book)
  **Tag filter (v3.25.0):** `timelineTagFilter` (a `Set` of CHOSEN tags; pages with
  any of them stay; session-only, so a remembered filter never hides today's
  untagged ink on launch; cleared by `resetForDataFolder()`),
  `setTagIncluded()`/`includeOnlyTag()`/`clearTagFilter()`, and `timelineTags`
  (the tag column's rows: only tags on pages of the notebooks the book and type
  filters leave in, plus any chosen tag, with pages in range).
  **Filter chips (v3.31.0, V4-11):** `timelineFilterChips` (type, notebooks left
  out, each tag; the button's "Filter (n)"), `removeFilterChip()`,
  `clearTimelineFilters()` (books, type and tags). The default day is picked from
  the index after the book and type filters (`repickDefaultDay`, re-run when the
  types load). `timelineLoadScope()` gives the loads the tag filter's block scope
  (V4-08: only the tags' blocks arrive live, the rest is context ink).
  `timelineIndexFiltered` = books, then tags (`pageTags` from `stores/tags.js`), then
  **block scope** (v3.26.0): an async derived store that reads each tagged page once
  (`getPage`, 4 at a time), keeps its scoped day histogram in a cache keyed by page
  (signature: `mtimeMs`, `size`, chosen tags, their info, the page's corrections) and
  leaves pages out until read; `timelineScoping` counts pages still being read,
  `clearScopeCache()` on a data-folder change
- `context-ink.js` — `contextInk`: strokes the canvas DRAWS but does not own.
  A date load puts only in-range strokes in `strokes`; the rest of each touched
  page lands here and renders halftoned. Kept out of `strokes` deliberately, so
  the index-keyed stores (`selectedIndices`, `deletedIndices`, point-edit keys)
  cannot be thrown off by it and it can never be selected, saved, exported or
  transcribed. It IS counted in the renderer's page-bounds pass, so a partially
  loaded page keeps its real size. `addContextInk()` (merges by id, drops
  anything already live), `pruneContextInk()`, `removeContextInkForPage()`,
  `clearContextInk()`

**Field Book (v5.0.0):**
- `theme.js` — `theme` (the background color id, localStorage `smartpen-theme`, `parseTheme`: nothing saved = Oat), `setTheme()`; applies `data-theme` on subscribe. Imported by main-svelte.js before the app draws
- `panel-widths.js` — `panelWidths` (dragged sizes by `PANEL_LIMITS` id, localStorage `smartpen-panel-widths`), `setPanelWidth(id, value, max)`, `resetPanelWidth(id)`; written by `ui/Resizer.svelte`
- `feed-sizes.js` — `feedSizes` (the Timeline's page and right-column sizes now, usual, and their limits; noted by TimelineFeed), `setFeedSize(size, percent)`: View ▾'s two sliders over `panelWidths`
- `focus-mode.js` — `focusMode` (session-only, set by FocusControl only), `focusParts` (`{pages, text, details, single}`, localStorage `smartpen-focus-parts`), `setFocusPart()`, `readerActions` (what the mounted BookViewer offers the toolbar and pages panel: `goToPage`, `openFocus`)
- `feed-transcript.js` — `feedTranscriptOn` / `toggleFeedTranscript()` (the Timeline's Transcript switch, localStorage `smartpen-timeline-transcript`, off at first)
- `project-label.js` — `timelineProjectLabel` / `setTimelineProjectLabel(mode)` (v5.1.0: the Timeline's project chips by `number` or `name`, View ▾ → Projects, localStorage `smartpen-timeline-project-label`, Number at first)
- `feed-tasks.js` — `pageTaskRows` (derived: every scanned page's task rows, `taskRowsByPage`), `openTaskLists` (entry key → row keys seen open; session-only, outlives the card), `toggleTaskList()`, `noteTaskList()` (sets the store only when a row was added: two open lists froze the app before), `clearTaskLists()` (data-folder change)
- `tasks.js` additions — `taskRows` passes through `withWrittenDays` (a task's own day from the capture-date index), `taskDays` (the strip's picked days, session-only), `foundTaskRows` (states + find box, any day: what the strip counts); `taskGroupBy` takes `'none'` (One list), `taskSort` `'oldest'`
- `left-panel.js` — `leftPanelCollapsed` is now derived: the reading views' flag or the Editor's (`smartpen-left-panel-editor-collapsed`, closed unless opened), by `viewerMode`

**Left panel collapse (v3.0 package B):**
- `left-panel.js` — `leftPanelCollapsed`, `setLeftPanelCollapsed()`, `toggleLeftPanel()`, `expandLeftPanel()`, `collapseLeftPanel()`. localStorage key `smartpen-left-panel-collapsed`; every access in try/catch. `revealLeftPanel(tabId?)` and the `openTranscript*` helpers live in `ui.js`, built on `expandLeftPanel()`. Since package C also `contentsOpenBooks` / `setContentsBookOpen()` (notebooks open in the Library contents list; session only, since tab content is unmounted when collapsed or switched away)
- `ui.js` — `panelTab` (package C): derived from `destination` + `activeTab` via `resolvePanelTab()`; what the left panel actually shows

**Navigation spine (v3.0 package C), in `viewer.js`:**
- `destination` (derived: `'library' | 'timeline' | 'editor'` from `viewerMode` + `bookViewMode`), `navigateTo(dest, {confirm?})` → `'same' | 'cancelled' | 'navigated' | 'invalid'` (the one place the discard prompt is asked when changing destination), `openPageInLibrary(book, pageId, {confirm?})` → `'cancelled' | 'opened'` (also asks when replacing a page with unsaved edits). No persisted keys; `viewerMode` and `bookViewMode` were never persisted

**Page orientation (v2.10):**
- `orientation.js` — `pageOrientations` (`{ "<bookKey>/<pageId>": 90|180|270 }`, portrait by absence), `loadOrientations()` (called by `scanLocalPages()`; missing folder, missing or corrupt sidecar → every page portrait), `setPageRotation(book, pageId, rotation)` (optimistic, written at once to `<dataRoot>/pages/_orientation.json`; a failed write undoes only its own page). Display-only: never touches a PageDoc and never marks unsaved changes. UI: `components/viewer/OrientationControl.svelte` (↺ / picker / ↻) on each Library page's corner (`compact`) and in the Editor canvas toolbar

**Retimed strokes (v3.6.0):**
- `retimed.js` — `retimedPages` (the `pages` of `pages/_retimed.json`: `{ "<ncodeBook>/<page>": { "s<penId>": "s<idNow>" } }`), `loadRetimed()` (called by `scanLocalPages()` after tags; missing / corrupt → nothing, corrupt logged), `clearRetimed()` (data-folder change), `recordRetimesFor(strokes)` (the Editor save, before the page write; throws so the page is held back). `pen-sdk.js` drops listed pen strokes on offline import. `strokes.js` gains `retimeStrokes(indices, deltaMs)` and `clearRetimedMarkers(book, page)`; `pending-changes.js` gains a `retimes` bucket and `getRetimedAwayStrokeIdsForPage()`, and its deletion / move-away ids read `strokeDiskId()`

**Page tags (v3.1.0):**
- `tags.js` — `pageTags` (`{ "<bookKey>/<pageId>": ["P2026-141", "beam"] }`, untagged by absence), `dismissedTags` (suggestions turned down, per page), `tagIndex` (tag → keys), `tagStatsList` (tag, pages, notebooks: the manager and type-ahead), `loadTags()` (called by `scanLocalPages()` with the orientations; waits for writes in flight; missing / corrupt sidecar → no tags, corrupt and newer-version files logged), `clearTags()` (data-folder change), `setPageTagList()`, `addTagToPages()` / `removeTagFromPages()` (bulk, one write), `renameTag()` / `mergeTags()` / `deleteTag()`, `dismissSuggestion()`, `resetDismissed()`, `carryTagsForMoves()` (volume moves), `tagsFor()`; v3.22.0: `tagInfo` (types and details, `{ tag: record }`), `setTagInfo(tag, record)` (Details), `setTagType(tag, 'person'|'topic', label)` (a project is refused); `setPageTagList()` / `addTagToPages()` take `{ typeAs }` so Add as Person writes the page and the person in one patch; rename / merge / delete carry `info` in the same patch and Undo restores it. Every edit is optimistic and sent to main as a per-page patch; a failed write rolls back only the pages it changed, only if nothing changed them since, with an Activity Log error. Never a PageDoc, never `markUnsavedChanges()`, no `refreshAfterSave()`
- `tag-suggestions.js` — `suggestionsFound` (key → numbers in its stored transcript, the pass's output), `pendingSuggestions` (derived: found − tags − dismissals, so a ✓ / ✕ anywhere updates every view), `suggestionCount`, `suggestionScan` (`{running, done, total}`), `ensureSuggestionScan({force})` (once per `savedPages` array; not during a scan or offline import), `cancelSuggestionScan()`, `clearSuggestions()`
- `viewer.js` gains `libraryView` (`{kind: 'tag', tag} | {kind: 'untagged'} | {kind: 'suggestions'} | {kind: 'tags'} (v3.2.0) | {kind: 'tasks'} (v3.4.0) | null`), `showLibraryGrid(book)` and `openLibraryView(view, {confirm?})` (asks like `openNotebookInLibrary`)

**Sketch lines (v3.24.0):**
- `sketch-lines.js` — `sketchDialog` (the Make sketch dialog: `{ pages: [{ book, pageId, ids }] }`), `sketchMark` (the reader's box mode: `{ book, pageId, mode: create|add|remove, lineId?, label? }`), `openMakeSketchFromSelection()`, `openMakeSketch()`, `startSketchMark()` / `stopSketchMark()`, `runSketch()` (saveSketchLine, reported to the Activity Log, never throws), `printSketch()` (the sketch row's Print this sketch, through `openPrintDialog` with `print-selection.js` `sketchPrintItem()`), `sketchHover` (the hovered sketch row) and `readerSketches` (per open reader page: stroke counts and Ink + text, set by ReaderInk)
- `page-guards.js` gains `suffixOnCanvas()` (shared by Relink and sketch writes); `textless.js` `syncCanvasAfterPageWrite` takes `sketchIds` (Pressure ink set) and `textlessCleared`

**Tasks (v3.4.0):**
- `date-refs.js` — v4.2.0: `refsByPage` (pageKey → `pageDateRefs()`, every page; anchors from the RAW `timelineIndex` entry, since a tag filter's scoped entry has other days; cached per page by record `lastUpdated` + entry `mtimeMs` / `linked`), `refsByDay` (day → refs, only pages in `timelineIndexFiltered`; for Phase 2), `clearDateRefs()` (data-folder change). No page reads
- `date-marks.js` — v4.4.0 (Timeline too since v4.5.0): `dateMarksEnabled` (View ▾ → Date marks, in the reader and on the Timeline; `smartpen-date-marks` through `lib/safe-storage.js`, on unless `off`), `toggleDateMarks()`, `openDateMarkDay(day)` (`navigateTo('timeline')` → `openTimelineAt({ day })` → the Dates tab; from the Timeline itself `pushCurrentView()` first, so Back returns to the day being read). No page reads
- `planners.js` — `planners` (`{ book key: record }`), `setNotebookPlanner()` (written at once, rolled back on failure), `loadPlanners()` / `clearPlanners()`; main half `electron/planners-sidecar.cjs`, UI `books/PlannerField`
- `planner-days.js` — `plannerShown` / `togglePlannerColumn()` (the Timeline's Planner switch), `hasPlanner`, `plannerDays` (day → the week pages with ink in its column; each page read once per file change; only pages `timelineIndexFiltered` keeps), `listIndex` (the feed's list with only a planner's dotted pages; `plannerInList` lists them all), `plannerOnlyDays`, `plannerColumns` (a day's columns, blank when it has no ink; `lib/planner.js` `blankColumn`). UI `viewer/PlannerDay` in `PointedHerePanel`
- `feed-empty-days.js` — v4.10.0: `feedEmptyDays` (`{ today, marked, ahead }`: which empty days keep a header in the Timeline feed and how far past the range it reaches; `emptyDayMarks` over the range, `timelineDays` and `pointedDaysIn` of `refsByDay` with `pointedHereContext`). No page reads
- `pointed-here.js` — v4.3.0: `pointedHereContext` (scan records by page key, the tag filter, `pageTags`, `tagInfo`, `tagBlocks`, `scopeLines`: what `pointedHereRows()` reads besides the day's refs), `openPointedLine(row)` (`openScopeLine` → `openPageInLibrary`, at the line; no longer wired to a click). No page reads. v4.10.0: `openPointedSitting(row)`, what a row's click does: the Timeline on the row's `writtenDay`, focused on its page's sitting (`lib/pointed-here.js` `writtenStartTime()`, one `getPage()` at the click), a new Back entry when already on the Timeline; no ink that day under the filters (`filteredInkOnDay()` over `timelineIndexFiltered`) = no move, a short toast. v4.8.0: `pointedPanelOn` / `togglePointedPanel()` (the Timeline head's switch, localStorage `smartpen-timeline-pointed-panel`, off at first)
- `preliminary.js` — v4.6.0: `preliminaryEntries` (PRELIMINARY's To assign list, from the scan, the tag index and `scopeLines`; no page reads), `preliminaryToAssign` (its count, the tag nav's badge). `tags.js` gains `assignPreliminary(entry, number)` (reads the page for the root's line id, then one patch through `commit()` with the Undo toast; "The page changed. Try again." when the line moved)
- `tag-ink.js` — v4.10.0: `tagBlocksView` ('text' | 'ink', session only: the tag page's Blocks list as lines or as ink)
- `tag-scope.js` — v3.23.0: `scopeLines` (readable: pageKey → `{ id, text, indentLevel }` lines, read with `getPage()` only for pages with a `blocks` entry, again when the record's `lastUpdated` changes), `scopeTagShown` / `toggleScopeTag()` (the tag whose covered lines the reader marks; session only), `tagBlockDialog` / `openTagBlockDialog()` / `closeTagBlockDialog()` (Tag this block…), `openScopeLine(record, index, text, lineId?)` (a block's link: reads the page for the line id, opens the reader there)
- `tasks.js` — `taskRows` (derived: scan records' `tasks` + `pageTags` + `libraryPageDates` + `taskOverrides` → `buildTaskRows()`; v3.23.0 also `tagInfo`, `tagBlocks`, `scopeLines` for `people`), `taskCountsStore` (`{open, waiting, done, cancelled, all}`; `open` is the TODO count), `openTaskCount` (header badge: TODO + WAITING since v3.31.0, `openTasks()`), `taskStatesShown` / `toggleTaskState()` / `toggleAllTaskStates()` (v3.12.0, the states the chips show in the Tasks view and on a tag page; default TODO + WAITING; session only), `taskGroupBy` / `setTaskGroupBy()` (localStorage `smartpen-tasks-group`), `taskSort` / `setTaskSort()` (v4.1.0, `'written' | 'when'`, localStorage `smartpen-tasks-sort`; `taskRows` also reads `refsByPage` for each row's `when`), `taskOverrides` (taskKey → state set but not yet in the scan), `changeTask(book, pageId, lineId, state, {from, undoable})` (optimistic; refuses on a page with an unsaved draft; writes per page in order; a failed write rolls back only that task, only if nothing changed it since, with an Activity Log error), `toggleTask()` (DONE ↔ TODO, WAITING → DONE, CANCELLED → TODO), `openTaskLine(row)` (a task row's page link, shared by the Tasks view and a tag's task panel), `taskUndo` / `undoTaskChange()` (the last change), `currentTaskState()`, `clearTasks()` (data-folder change)
- `view-history.js` (v3.13.0) — Back / Forward: `viewHistory` (`{entries, index}`), `canGoBack` / `canGoForward`, `backTarget` / `forwardTarget`, `startViewHistory()` (HistoryButtons mounts it: subscribes to `destination`, `libraryNotebook`, `libraryView`, `viewerSelection` and records in a microtask), `goBack()` / `goForward()` / `stepView(dir, {confirm})` (restores those stores plus `readerSequence` / `readerOrder`; asks `DISCARD_PROMPT` off a page with a draft), `replaceNextView()` (a page turn), `pushCurrentView()` (v4.5.0: a copy of the current entry before a jump that stays on the Timeline), `clearViewHistory()` (data-folder change)
- `confirm.js` (v3.31.0) — the one in-app confirm: `confirmDiscard(message)` (Keep editing, the default / Discard edits) and `confirmAction({title, message, confirmLabel, cancelLabel})`, both Promise<boolean>; `ConfirmHost.svelte` (mounted first in App) answers them; with no host, `window.confirm`. Every discard route and Clear canvas use it
- `toast.js` (v3.31.0) — one shared status toast: `showToast({text, kind, actions, undo, ms})`, `dismissToast()`, `undoToast()`; `layout/AppToast.svelte` (pauses on hover; Ctrl Z for its Undo). Fed by page-tag changes (with `tagUndo`), Import from pen, Timeline loads under a tag filter. TaskToast / McpEditToast keep their own for now (V4-15)
- `myscript-status.js` (v3.31.0) — `myscriptFailure` (the last failure that stopped Transcribe or Relink; `transcription/MyScriptBanner.svelte` shows it in the Transcripts tab and both Relink dialogs), `myscriptRequests` (this machine's monthly count, localStorage `myscriptRequestCount`), `noteMyScriptRequest()`
- `transcript-reset.js` (v3.17.0) — re-transcribing a saved page: `resetPageTranscript()` / `undoResetPageTranscript()` (unlinks the loaded strokes in memory and marks the next transcription `replace`; refused on a partly loaded page), `isPageReset()`, `forgetReset()` / `forgetAllResets()`; UI `transcription/RetranscribePages` (✎ Edit beside Re-transcribe, v3.30.0, through `saved-pages/SavedTranscriptEditor`, which the Pages tab's PageCard uses too)
- `canvas-save.js` — the Editor's Save (moved out of ActionBar): `saveCanvasPages(selectedPageKeys)` runs `savePageToFolder()` page by page, settles only the deletion marks of pages that were written, then exits point-edit mode; plan from `lib/canvas-save-plan.js`. After each page, `applySavedDeletedInk()` brings the canvas copies of the deleted lines' ink in line (v3.20.0)
- `textless.js` (v3.20.0) — "Not text" on canvas strokes: `setStrokesTextless(indices, on)` (Mark as Not text / Clear Not text; sets `true` / `false`, drops the line link when leaving out, marks unsaved), `countTextless()`, `applySavedDeletedInk(book, page, result)` (after a save; not an unsaved edit), `clearTextlessMarkers()` (after a save: spends the `textlessFrom` links Leave out keeps for an Include before saving), `syncCanvasAfterPageWrite(book, page, written)` (after Library Edit / the Pages tab write a page also on the canvas). The flag is three-way on the canvas (absent = no say); see CLAUDE.md "Deleted lines and Not text"
- `canvas-transcribe.js` — the Editor's Transcribe: `transcribeCanvas(strokes, {selection, keepTab})` (MyScript per page; returns `{done, failed, message}`) and `transcriptionProgress`; switches the left panel to Transcripts unless `keepTab`
- `sheets.js` — Sheets: `sheetList`, `openSheetId` (the route: setting it loads the sheet), `sheet`, `sheetProblem`, `selectedItems`, `sheetSave`, `editSheet(fn, { merge })` (the one way to change a sheet: undo step + autosave), `replaceSheet()` (Freeze / Unfreeze), `undoSheet()` / `redoSheet()`, `changeSheet(root, id, fn)` (any sheet, open or a file, in turn with its saves), `flushSheets()`, `clearSheets()`
- `sheet-ink.js` — the open sheet's pages, read with `getPage()` and again on `lastPageWrite`; `placedItems` (`{ item, state, ink, geo, box }`, bottom first: the stage, list and properties all read it), `selectedPlaced`, `readSheetPages()`
- `sheet-hide.js` — hiding strokes on one item: `startHiding(id)`, `stopHiding()`, `hidingPlaced` (the item, or null when the mode is off or can't go on), `hideTool` (`hide` | `show` | `only`), `hideBoxing` (a box waits for its other corner), `takeLoop()` (a box too), `takeClick()`, `strokeUnder()`, `hideWritten()`, `showAllStrokes(id)`
- `sheet-move.js` — drags, resizes, arrow runs, a page carried from Add: `startMove(ids)`, `startResize(corner)`, `dragBy()`, `finishDrag()` (the one write), `cancelDrag()`, `nudge()` / `endNudge()`, `startCarry()` / `carriedAt()` / `dropCarried()`; `moving` (how far, with the guides), `selectedMovable`, `snaps` (localStorage `smartpen-sheet-snaps`)
- `sheet-measure.js` — Measure and marking a known length: `startMeasuring()`, `startKnownLength(id)`, `stopMeasuring()`, `takePoint()`, `dropPoints()`, `measuring`, `points`, `setKnownLength(text)` (the one write)
- `sheet-actions.js` — what the Sheets buttons do: make, duplicate, rename, delete, `addToSheet(source)`, remove with Undo, align, space, stack, `tidyUp()`, freeze
- `sheet-add.js` — the Editor's Add to sheet…: `openAddToSheet()`, `addSelectionTo()`
- `sheet-cards.js` — the pictures on the list's cards, one at a time, kept until the sheet, a page or a rotation changes
- `sheet-block.js` — the title block: `takeBlockFile(file)`, `takeBlockSheet(id, name, { keepRoom })`, one undo step each, and why not when refused
- `built-in-letters.js` — the letters built into the app, from the git-ignored `src/assets/letters.local.json` (null without it)
- `letters.js` — one's own letters: `letterSet` (`{ state, set }`, read once for a data folder by `loadLetters()`), `lettersOfPage()`, `saveLetters()`, `openLetters()` (LettersDialog), `newWordsLettering` (for this session)
- `sheet-export.js` — `saveSheetPdf('full' | 'half' | 'letter')`, `saveSheetPicture('png' | 'svg', …)`, `exportProgress`
- `sheet-follow.js` — `noteInkChanges()` before a page save, `followSavedInk()` after it (from `canvas-save.js`): sheet references follow Set time and volume moves
- `live-ink.js` — the live pen window's state: `liveInkDot()` / `noteLiveStroke()` (from `pen-sdk.js`), `onLiveStep()` (dots by plain callback), `liveWindow` (`{shown, phase, today, sitting, page}`), `liveUnsaved`, `livePen`, `livePicked`, `liveView`, `revealLiveWindow()` / `firstSight()` (scrolling the feed to it), `liveToday`
- `live-transcribe.js` — the window's Transcribe: `transcribeLivePage()`, `liveRunning`, `liveRuns` (per page: what its last run left out, or why it didn't run)
- `review-request.js` — `requestReview(pageKey)`: the Edit transcript dialog on a page's waiting run from outside the Transcripts tab; answered by `transcription/ReviewRequestHost` in App
- `editor-actions.js` (v3.14.0) — where ActionBar's capture buttons are drawn (`editorActionsSlot`, `placeIn` action: the Editor pane's title row)
- `viewer.js` gains `viewerDirtyPages` / `isViewerPageDirty(book, pageId)` (the tick guard), `focusReaderLineId(book, pageId, lineId)` (a task's page link: marks that line on any page, lights its ink on trusted pages, and BookViewer moves Strokes to Ink + text), `lastTaskWrite` / `noteTaskWritten()` (the open reader page patches its doc)
- `saved-pages.js` gains `applyTaskStateToRecord(book, pageId, lineId, state, lastUpdated)`; `applyTranscriptToRecord()` also rebuilds `tasks`

**Page backgrounds (spike, released in 2.8.0):**
- `backgrounds.js` — `backgroundsEnabled` (localStorage; the **Paper** toggle), `installedBackgrounds` / `backgroundsAvailable` (gate the toggle), `resolvePageBackground()` (→ `{frame, url}` or null, never throws), `refreshBackgrounds()`. Read-only: the images are put there by `scripts/fetch-neo-backgrounds.mjs`. Used by the Library and the Timeline only — **never the Editor**

**Point Editing (v2.5):**
- `point-edit.js` — the canvas "Edit Points" mode: `pointEditMode`, `selectedPoints` (keys `"{strokeIndex}:{pointIndex}"`), `pointEditStrokes` (derived from the stroke selection, capped at `MAX_POINT_EDIT_STROKES`), `strayPoints`/`strayPointKeys` (advisory detection), `selectPoint()`/`selectPoints()`, `deleteSelectedPoints()`, `deleteStrayPoints()`, `snapSelectedPoints()`, `snapStrayPoints()`, `enterPointEditMode()`/`exitPointEditMode()`. A `selectedIndices` subscription prunes point keys whose stroke leaves the selection and exits the mode when the selection empties
- `strokes.js` owns the mutation — `removeStrokePoints(Map<strokeIndex, Set<pointIndex>>)`, `snapStrokePoints(…)` (moves points onto their nearest kept neighbour; same marker, refuses a stroke with every point picked) and `clearPointEditMarkers(book, page)`. **This is the only code in the app that mutates captured geometry.** It preserves `startTime`/`endTime` (and so the `s{startTime}` id), every surviving point's force, and the sketch flag; it refuses to reduce a stroke below 2 points and reports those in `refused`; it stamps the edited stroke with the in-memory `pointsEdited` marker that gates the save-time rewrite

**UI State:**
- `ui.js` - Active tab, canvas zoom, UI preferences. Also `showActivityLogDialog`,
  `panelSearch` (`{ open, text }`, the Search tab, v4.1.0) and `panelSearchFocus` (a
  counter, not a boolean, so a repeat request re-focuses an already-open search)

**Canvas session (v2.7):**
- `canvas.js` — operations on what is *loaded* rather than what is stored.
  `unloadPageFromCanvas(book, page)` takes one page off the canvas;
  `describePageUnload()` reports what unsaved work that would discard (read from
  `pendingChanges`, so the warning can't disagree with the save dialog).
  Lives here, not in `strokes.js`, because it touches the stores that import
  `strokes.js` — putting it there is an import cycle.
  **Unloading is not an edit** and deliberately does not call
  `markUnsavedChanges()`: under append-only, off the canvas never means deleted
  on disk, so an unloaded page is untouched in its PageDoc.
  Its real job is keeping the **index-keyed** stores honest — `strokes` is an
  array, so removing from the middle shifts every later position:
  `deletedIndices` is shifted (a stale mark would delete the *wrong* stroke at
  next save), `selectedIndices` is shifted, point-edit mode exits (its keys are
  `"strokeIndex:pointIndex"`). `pagePositions`
  / `pageScales` are page-keyed and kept, so re-importing restores placement.
- `page-order.js` - Custom page positioning/layout
- `page-scale.js` - Per-page scaling factors
- `pen.js` - Pen connection state and battery info

**Advanced:**
- `pending-changes.js` - Tracks local changes before save (additions, edits, modifications, moves, retimes, deletions per page)
  - `deletedIndices` — set of stroke indices marked for deletion
  - `pendingChanges` — derived store computing additions/**edits**/**modifications**/deletions per page (pure core `computePendingChangesMap()`, tested). `edits` are strokes already on disk whose *geometry* shrank (points deleted); `modifications` are strokes already on disk whose *sketch flag* was toggled. Both move no stroke count. **Every stroke lands in exactly one bucket:** new-and-anything is an addition (the save writes the whole stroke), and edited-and-reflagged is an edit (the stronger claim; one save carries both)
  - `getDeletedStrokeIdsForPage()` — converts indices to stroke IDs for the save call
  - `adjustDeletionsAfterRemoval(removedIndices)` — re-points the marks when strokes
    leave the store (page unload). Marks on removed strokes are dropped; the undo
    history is cleared rather than shifted. Tested — an unshifted mark silently
    deletes a different stroke from disk, which is the worst failure this store has
  - `onDiskStrokeIds` + `noteOnDiskStrokeIds()` — perf #3: since `savedPages` records no longer carry strokes, the diff uses a small `pageKey → Map<strokeId, {sketch, textless, points}>` map populated ONLY for pages currently on the canvas (primed by `load-page.js` import + `save-page.js` save; lazily backfilled and evicted by a `canvasPageKeys` subscription). Never reads strokes off `savedPages`. Entries are scalar-sized records, never strokes — `points` here is a *count*, not the array; keep any future field just as small. The count is what makes the edit diff **self-clearing**: the post-save refresh brings it in line and the page stops reporting an edit with no flag to reset
- `settings.js` — persisted user settings (MyScript keys, `dataRoot`, `dataFolderReady`, `dataFolderStatusText`; **Send to LogSeq** (Settings → LogSeq export): `graphRoot`, `graphFolderReady`, `graphFolderStatusText` — no publish-on-save flag, removed in v2.3)

## Key Libraries

**Core Logic (`src/lib/`):**
- Deferred items after Wave 3 (v4.0.0): `timeline-load.js` (the Timeline load toast, TL-08), `ink-roles.js` (the Editor's
  Ink roles view, ED-10; store `stores/ink-roles.js` reads each canvas page's sketch lines while it is on),
  `edit-history.js` also `dropEntriesForPages` / `savesNothing` / `cleanPointOf` / `atCleanPoint`, `pen-memory.js`
  `importTally`, `tasks.js` `nextTaskBatch` / `taskBatchText` (Undo N), `canvas-save-plan.js`
  `pageStrokesToSend` (Transcribe this page). Moved out of components: `canvas-search.js`, `stroke-preview.js`,
  `transcript-dialog-ops.js`, `viewer/reader-layout.js`, `timeline-span-label.js`, `viewer/feed-watch.js`.
- Field Book (v5.0.0, pure): `theme.js` (`THEMES` White / Grey / Stone / Oat / Kraft, `DEFAULT_THEME` oat, `parseTheme()`, `applyTheme()`, `CONTEXT_INK` for canvases and SVG strings); `panel-widths.js` (`PANEL_LIMITS` per draggable edge, px or `share` of the area, `clampPanel()`, `readPanelWidths()`); `range-picker.js` (the Timeline's date control: `monthChoices()`, `yearRange()`, stepping and naming a range, cut to the ink's bounds); `task-strip.js` (the Tasks strip: `withWrittenDays()` a task's own day where the index knows it and links are trusted, `waitingFor(row, today)` days waiting from the day written, "N+" when only the page's last day is known, `countByDay()`, `rowsOnDays()`, `TASK_STRIP_MODES`, zoom from `timeline-range.js`); `feed-tasks.js` (`taskRowsByPage()`, `entryTasks()`, `withOpenSeen()` returning the same set when nothing is new, `entryKey()`, `withLiveTasks()`); `library-facts.js` (per notebook its projects, open tasks and sketches, per tag its open tasks, from memory in one pass); `canvas-labels.js` (`labelFontPx()` 11 to 15 px at any zoom, `fitLabel()` the fullest form that fits its sheet); `canvas-keep-view.js` (`viewForWidth({left, right, from, to})` → pan or refit when the Editor's canvas changes width); `viewer/feed-lines.js` (a sitting's lines beside its ink; whole text on an untrusted page), `viewer/feed-columns.js` (the feed's margin / text / ink / Points to widths, `PANEL_MIN_PANE` 1000), `viewer/focus-mode.js` (`FOCUS_PARTS`, `parseFocusParts()`, keys, layout), `viewer/pages-panel.js` (the pages panel's rows from records, `pageTitleFromText()`), `viewer/portal.js` (a Svelte action that moves an element into another and back). `tasks.js` gained `pageProjectFallback` (inside `buildTaskRows`, the project of a task in no project's block), `stateCountText()`, `TASK_GROUPS` `none`, `TASK_SORTS` `oldest`; `recordOpenTasks()` is gone
- `volumes.js` - **Book keys** (pure). `pageInfo.book` is a *string* everywhere in memory: `"388"` = volume 1, `"388v2"` = volume 2 of the same physical NCode book. `makeBookKey`/`parseBookKey` (rejects non-canonical spellings — `"388v1"`, `"0388"` — via a round-trip check, so one spelling per notebook), `compareBookKeys` (NCode book then volume; **required** — naive string sort puts `"388v2"` after `"3880"`), `bookDirName`/`parseBookDirName`, `pageInfoForDisk`/`pageInfoWithBookKey` (the disk↔memory boundary), `BOOK_KEY_FRAGMENT` (**use this to build any regex matching a page key — never hand-write `\d+` for the book**), `volumeSuffix`/`volumeBadge`
- `pen-sdk.js` - NeoSmartpen SDK wrapper and BLE communication
- `sheets/` - Sheets, all pure: `sizes.js` (paper: any `w` × `h` within limits, `COMMON_SIZES`; margin, border and drawing area), `inches.js` (typed lengths), `ink.js` (`prepareInk()`, `visibleStrokes()`, `inkPaths()`: one path per width; the line styles), `layout.js` (an item's box, move, scale, fit, center, `inkTransform()` and its inverse `toInk()`, `itemAt()`), `pick.js` (`strokesInLoop()`, `strokeNear()`, in Ncode units), `hide.js` (the `hidden` / `only` rules, `writtenIds()`), `snap.js` (`prepareSnap()`, `snapMove()`, `snapResize()`, guides), `arrange.js` (`alignPlaces()`, `spreadPlaces()`, `tidyPlaces()`), `ruler.js`, `normalize.js` (the file format), `edits.js` (every change; refuses locked and frozen), `history.js`, `autosave.js`, `html.js` (the print document), `view.js` (zoom, pan, keys), `thumb.js`, `card.js` (a whole sheet, small), `picture.js` (which part of an item's ink to draw for the screen, and where it lies meanwhile), `ink-draw.js` / `ink-painter.js` / `ink-worker.js` (drawing it away from the window; not pure), `curve.js` (smoothing), `source.js` (page / sketch / strokes: `inkOfSource()`, `sourceKey()`), `follow.js` (`inkChanges()`, `followInk()`), `png.js` + `raster.js` (PNG in bands), `tiles.js` (Letter), `frame.js` (caption, border, strip or title block, for screen and files), `title-block.js` (reading, placing and filling an SVG one), `svg-read.js` / `svg-style.js` / `svg-clean.js` (making an SVG safe), `text.js` (widths, `fitText()`), `drawing-scale.js` (standard scales, known length, feet and inches), `titles.js` (under an item), `words.js` (typed words and fields; `wordsSvg()` draws them everywhere), `hand.js` (words in one's own letters, laid out and drawn as strokes), `letters.js` (the letters file, `chooser()`: which copy goes where, `lettersFor()`: a copy for frozen sheets and blocks), `letter-page.js` (`readLetterPage()`: a page of letters split into copies), `block-from-sheet.js` (a sheet as a title block), `measure.js`. `storage/sheet-files.js` is the IPC facade, `electron/sheet-store.cjs` the disk
- `live-ink.js` - the live pen window's rules (pure): dots to drawing steps, the painter, `followView()`, `liveInkRoute()`, the page's frame and turn, `liveSitting()`, `livePhase()`, `livePill()`, `isCoveredByLive()`, `liveTranscribePlan()`; `viewer/live-sheet.js` drives its two canvases
- `canvas-renderer.js` - Canvas drawing engine for stroke visualization
- `myscript-api.js` - MyScript API client for handwriting recognition (proxied via IPC in Electron)
- `stroke-filter.js` - Decorative element detection for Deselect Decorative (pure, per page): underlines (strike-throughs left selected), closed loops round content (date ovals, circled numbers, one-stroke boxes), boxes drawn in 2-4 strokes; task boxes (☐ / ☑) never
- `stroke-storage.js` - Stroke ID generation, format conversion, bounds, dedupe, user JSON/MD exports (the handwriting editor's import formats 1 and 4, [EDITOR-IMPORT-SPEC.md](EDITOR-IMPORT-SPEC.md))
- `point-edit.js` - Point-level stroke editing (pure): `detectStrayPoints()` (`origin` — at/near Ncode (0,0) or non-finite; `jump` — far from both neighbours, relative to the stroke's median spacing **and** past `MIN_JUMP_DISTANCE`, an absolute floor that keeps short flick strokes out of the results), `detectStrayPointsForStrokes()`, `removePointsFromStroke()` (identity- and force-preserving, re-tags `dotType`, drops the `_nb`/`_sw` caches, refuses to go below `MIN_STROKE_POINTS`), `snapPointsToNeighbour()` (moves points to `SNAP_OFFSET` beside the nearest unpicked point by index; keeps count, force, timestamp, `dotType` and times), `pointKey`/`parsePointKey`/`groupPointKeys`, `formatPointCoords`
- `sketch-width.js` - Pressure → line thickness mapping for sketch strokes (pure): profile normalisation/presets, `pressureToUnit`, `smoothSeries` (symmetric, spike attenuation), `limitSlew`, `widthsForPressures`, `widthsForStrokeSeries` (the single "no pressure data → flatWidth" rule), `profileKey` for width-cache tagging
- `capture-bar.js` - `shouldShowCaptureBar()` (pure): Editor, pen connected, canvas strokes unsaved, or a transcription/transfer running (a Library draft alone no longer, v3.31.0); `unsavedWork()` / `unsavedLabel()` (the header's Unsaved button: a draft's page first, else the Editor)
- `folder-draft.js` (v3.31.0) - the data / graph folder box is a draft: `normalizeFolderPath()`, `folderDraftState()`, `verifyFolderDraft(draft, live, isAvailable)` (apply only a folder that answers)
- `create-page.js` (v3.31.0) - Save copies as page: `parsePageTarget()` (book key, page id with suffix), `placeCopies(copies, stored, 'top'|'below')`, `copiesLabel()`
- `pen-memory.js` (v3.31.0) - the pen dialogs: `penBookStatus(note, savedPages, pending)` (data-folder pages of every volume, unsaved canvas additions, `risky`), `penBookName()`, `penBookStatusText()`, `canDeleteFromPen()` (a risky notebook needs Delete anyway), `penImportSummary()` (the import toast)
- `tag-change.js` (v3.31.0) - `tagChangeSummary(prev, next, {prevBlocks, nextBlocks, targeted, tagName, pageName})` (every page-tag change's Undo label; counts only pages that changed; names dropped block corrections), `dismissLabel()`, `keysWithout()`
- `myscript-errors.js` (v3.31.0) - `MyScriptError` (status + plain message; raw body on `.body`), `myscriptFailureKind()`, `stopsBatch()` (401 / 403 / 429 / offline), `myscriptMessage()`, `describeMyScriptFailure()`, `batchStopText()`, `countRequest()` / `requestsThisMonth()` (the local monthly count)
- `timeline-filters.js` (v3.31.0) - `timelineFilterChips()` (type, notebooks left out, each tag), `filterButtonLabel()`
- `plural.js` - `plural(n, one, many?)`, the noun that agrees with a count
- `safe-storage.js` - `readJson(key, fallback, accept?)`, `readString()`, `write()`, `remove()`, `isPlainObject()`: localStorage access that never throws (page-order and page-scale read through it at module load)
- `debug.js` - `debug(...)`: console tracing that prints only in the dev server or with `localStorage['smartpen-debug'] = '1'`
- `left-panel.js` - pure helpers for the collapsible left panel: `parseCollapsed()` / `serializeCollapsed()` (v5.0.0: `EDITOR_PANEL_KEY`, `parseEditorCollapsed()` closed unless `'0'`; `frameFor({destination, view, pageOpen, search, activeTab})` → `{fullWidth, panel, toolbar, tabs, tab}`, full width on the Timeline and Tasks; `isSearchTabKey()`, Ctrl Shift F outside the Editor), `isTypingTarget()` (input, textarea, select, contenteditable), `isPanelToggleKey()` (bare `[` with no Ctrl/Alt/Meta, or Ctrl L / Cmd L without Shift/Alt, v4.11.0; not typing, not IME); since package C the contextual tab sets `CONTEXT_TABS`, `tabsFor()`, `resolvePanelTab()`; `modalOpen()` (an `aria-modal` dialog is up: every window-level shortcut, `[`, Ctrl K, ←/→ and the Editor canvas keys, stands down)
- `navigation.js` - destinations (package C, pure): `DESTINATIONS`, `destinationOf(viewerMode, bookViewMode)`, `modesFor(dest)`, `planNavigation({from, to, viewerDirty})` → `'same' | 'go' | 'confirm'`, `DISCARD_PROMPT`, `afterConfirm(answer, proceed)` (v3.31.0: a route stays synchronous under a boolean confirm and returns a Promise under the in-app one)
- `pane-toolbar.js` - `viewOptionsFor({destination, hasSelection, contentMode, backgroundsAvailable})` (which View ▾ options apply; `dates` beside `times`, v4.4.0; `CONTENT_MODES` = strokes, transcript, inktext), `pageCrumbParts()` (the breadcrumb's names and "1–2 of 48", via `pagePosition`); `pageCrumb()` (one string) is used only by tests
- `timeline-range.js` - Range ▾ presets (`RANGE_PRESETS`, `rangePreset()`, shared with the Dates tab) and activity-strip geometry: `dayOffset()` (calendar days, DST-safe); the strip's view `{ first, start, span }` (`stripExtent()`, `clampView()` (14 days to all the ink), `rebaseView()` (book filter moved the first day), `fitView()`, `keepInView()`, `zoomView()` (anchor stays put), `panView()`, `monthOf()`); `stripLayout()` (calendar columns over the view: days, Monday weeks or months by `columnUnit()`), `stripTicks()` / `tickStep()` / `stripLabels()`; `dayAtFraction()`, `windowFraction()` (both relative to the view), `moveWindow()` (keeps length, stays inside the ink's span), `resizeWindow()` (ends never cross)
- `library-contents.js` - `buildContents(pagesByBook, bookIds, nameOf)`: the Library contents list from scan records only (pages, `transcribed`, `strokeCount`)
- `library-home.js` - the Library home (package E, pure): `pageDates(index)` (first / last day, day count, last time per page; untimed pages absent), `notebookCards(pagesByBook, bookIds, dates, nameOf)` (pages, transcribed %, strokes, first / last written, volume, `fan` = 3 most recently written pages topped up from the book's end), `sortNotebooks(cards, order)`, `SORT_ORDERS`, `parseSortOrder()`, `recentRecords()`, `pageTiles()`, `shortDay()`, `writtenRange()`, `relativeDay()`, `pageKeyOf()`
- `date-refs.js` - **Date marks** (v4.2.0, pure, docs/DATE-REFS-SPEC.md Phase 1): `findDateRefs(text)` (unresolved spans: today / tomorrow, weekdays (abbreviations only capitalised), this / next / last + weekday, weeks, months, in N days / weeks, written dates; fractions, a month alone, "next to", "per week" are text), `resolveDateRef(ref, anchorDay)` → `{ from, to, unit, dir, firm }` (D1 weekday on its own day = that day, D2 next Friday = next week's, D3 past-tense verb → previous, `firm: false`, D4 no year = nearest; a two-digit year near the anchor; a written date over a year away is no mark), `lineAnchors(rows, entry)` (rules 1–3: the line's `lineDays` day on a `linked` page, else the page's only day, else none), `pageDateRefs(record, entry)`, `refsByDayOf(byPage, keep)` (day refs on their day, week refs on seven, never months), `taskWhen(pageRefs, lineIndex)`, `isOverdue()`, `whenLabel()`; reuses `search-query.js` `MONTH_RE` / `DATE_PATTERNS` / `validDay`
- `pointed-here.js` - **"Pointed here"** (v4.3.0, pure, docs/DATE-REFS-SPEC.md Phase 2): `pointedHereRows(refs, day, ctx)` → `{ days, weeks, count }` (refs written on the day left out, never months, one row per line with its phrases, a D3 guess kept as `guess`, nearest first; under a tag filter only lines in the chosen tags' blocks), `scopedLineSet(lines, tags, info, corrections)`, `agoLabel()` ("1 d" / "2 wk" / "3 mo", before / after), `daysBetween()`, `phraseSegments()` (the row's text with its date words marked); v4.8.0 `pageLinesOf()` (the page's lines for scope, with ids when they line up)
- `project-label.js` - **Project number or name** (v5.1.0, pure): `PROJECT_LABELS` (Number, Name), `DEFAULT_PROJECT_LABEL` number, `parseProjectLabel(raw)`, `projectName(tag, info)` (a number's trimmed `info.name`), `projectChipText(tag, info, mode)` → `{ text, named, title }` or null for anything but a project number (PRELIMINARY, people and topics keep their label)
- `pointed-here-panel.js` - **"Pointed here" column** (v4.8.0, pure): `panelGroups(list, ctx)` → `{ groups, count }` (refs before the day, "Sometime this week", "Written later"; each row plus `block` and `tags`), `refBlock(lines, i, { tasks, sketches, max })` (nearest ancestor, the line, its deeper lines, `BLOCK_MAX` 4, `more`), `taskStateByLine(record)` (the `tasks` summary by `lineIndex`), `tagsOnLine()` (the page tags whose block holds the line)
- `search-query.js` - `matchTags(text, tags, info?)` (v3.1.0: a project-number-shaped query matches that tag exactly, normalized; words by substring; v3.22.0: text or one bare word equal to a label or alias finds the tag); `extractFacets()`, `facetTakesTag()`, `facetPages(facets, pageTags, info)` (v3.22.0: `person:` `topic:` `project:` match key / label / alias within the type, `type:`, `is:job` / `is:proposal`; a page must satisfy every facet); `parseSearchQuery(text, {now})` → `{text, tokens, days, facets}` (Oct 14, October 14th, 14 Oct 2025, 2026-10-14, 10/14, 10/14/26 month first, today, yesterday; no year = latest on or before today; invalid dates and a month alone stay words) and `matchNotebooks(text, notebooks)` (every word in the name, or an exact book key)
- `global-search.js` - the header search (pure): `buildSearchIndex(records)`, `searchIndex()` (same matching as `searchPages`, ranked by words matched, whole words, recency), `runSearch(query, ctx)` → `{tags, pages, notebooks, days, order}` (v3.1.0: Tags always just above Pages; v3.22.0: `ctx.pageTags` / `ctx.info`, facets narrow Pages and lead Tags), `flattenResults()`, `bestLine()`, `matchingLineId(lines, tokens)` (the reader's highlight), `snippetHtml()`, `recordsByKey()`, `isSearchShortcut(e, {editing})` (Ctrl K rule)
- `tasks.js` - **Tasks** (v3.4.0, pure): `WAITING`, `CANCELLED` (v3.5.0), `markerOf(line)` / `markerField(line)` (spread into every line copy: `{marker:'WAITING'}` only beside `checked: false`, `{marker:'CANCELLED'}` only beside `checked: true`), `taskStateOf()`, `withTaskState(line, state)`, `stateLabel()`, `isClosedState()` (DONE or CANCELLED), `TASK_DRAFT_LOCK` (the one wording for a task change refused on a page with an unsaved draft), `toggledState()`, `taskMenuChoices()` (the ⋯ menu), `buildTaskSummary(lines)` (the scan summary, mirrored by `electron/task-summary.cjs`; parent = `parentId` line, else nearest shallower line; text clipped), `normalizeTaskSummary()`, `summaryWithState()`, `taskKey()`, `buildTaskRows(records, {tags, dates, overrides, info, blocks, scopeLines, dateRefs})` (v3.23.0: `people`, `heads`; v4.1.0: `when`, the first firm date in the task's own line), `TASK_SORTS` / `compareTaskRowsByWhen()` (v4.1.0), `taskCounts()`, `filterTaskRows()`, `groupTaskRows(rows, 'project'|'person'|'date'|'book')` (newest first; "No project tag" / "No person" / "No date" last; a task under each of its people), `searchTaskRows(rows, q, bookLabel, info)` (v3.23.0: `person:` / `project:` facets), `personOpenItems()`, `tagTaskRows(rows, tag, {records, pageTags, info, blocks, scopeLines})` (v3.31.0: a tag page's one Tasks panel), `openTasks()` / `openTasksTitle()` (open = TODO + WAITING), `agendaMarkdown()`, `compareTaskRows()`; `buildTaskSummary()` adds `heads` (v3.23.0, nearest 3 ancestors by indent)
- `view-history.js` - **Back / Forward** (v3.13.0, pure): `viewKey(entry)` (Editor, Timeline, Library home, notebook, libraryView or page), `recordView(h, entry, {replace, push, max})` (same view refreshes unless `push`; new drops forward; `HISTORY_MAX` 50), `refreshCurrent()`, `canStep()` / `stepTarget()` / `stepped()`, `viewLabel()` (tooltips), `historyGesture(e)` (Alt+← / Alt+→, mouse buttons 3 / 4)
- `print/print-layout.js` - **Print to PDF** (v3.8.0, pure): `PAPER_SIZES`, `LAYOUTS` (auto, 1 portrait, 1 landscape, 2-up), `paperOf()` (a page's frame in inches, turned), `sheetFor()` / `resolveSheet()` (sheet, columns, ink box), `inkScale()` (fit / actual), `autoLayout()`, `normalizePrintOptions()` (`lineWidthMm`, clamped by `clampLineWidthMm()` to `LINE_WIDTH_MM`; an older `lineWeight` read once; `pressureStyle`, one of `PRESSURE_STYLES`).
- `line-styles.js` - the styles Pressure ink prints in, shared by the Print dialog and Sheets (pure): `LINE_STYLES` (Fine, Medium, Brush), `profileForStyle()` (`own` = the app's Pressure ink settings).
- `print/print-list.js` - the print order (pure): `addRefs()`, `removeRefs()`, `moveRef()`, `sortByBook()`, `refKey()`. The session `printList` lives in `stores/print.js` (`addToPrintList`, `openPrintList`; `printRefOf` is gone); UI `dialog/PrintPageList.svelte` (drag / ↑ ↓ / ✕), `dialog/PrintPagePicker.svelte` (notebook accordion) and `header/PrintListButton.svelte`. Output: `printPagesToPdf()` (`print:savePdf`) or `printPagesToPrinter()` (`print:toPrinter`, Windows print dialog).
- `print/print-selection.js` - the Editor's selected strokes in print (pure): `groupSelectionByPage()` (selected canvas strokes by page, notebook then page order, a suffixed page under its integer page, converted with `strokeToStored()`; strokes with no page counted as `skipped`), `selectionItems()` (one print-list item per page, `{ book, pageId, selection: true, key, strokes }`, the key naming the strokes so a selection is added once), `selectionPrintPage()` (the page's full paper frame or the ink box, rotation, label dates, `lines: null`, `inkOnly`). `print-list.js` keeps selection items beside page refs (`isSelectionItem()`, `refKey()` = `sel:<key>`). `stores/print.js` `addSelectionToPrintList()` runs from the header's Print (`PrintListButton`, in the Editor with a selection); `PrintPagePicker.svelte` lists the selection first (`selectionItems` prop from `PrintDialog`); a job loads each item from disk (page ref) or memory (selection). The options form is `dialog/PrintOptions.svelte`.
- `print/print-project.js` - **Project print** (v5.1.0, pure): a project tag page's Print… (`TagPages.svelte`) opens the dialog with `projectItems()` (one `{ book, pageId, project: true, tag }` per page carrying the tag, oldest first by first day written; `print-list.js` `refKey()` = `proj:<tag>:<book>/<page>`). `projectPagePlan()` picks a page's blocks by the one rule (`tag-scope.js` `tagScope` over `scopeLinesOf`, the `_tags.json` hand corrections honoured, as `timeline-tags.js` `blockInk()`) and their ink by `strokesInBlocks()`; no root or no transcript = whole page; untrusted links = the blocks' lines by text but the whole page's ink (as the tag page's Ink view), each with a note (`projectNote()`). `projectPrintPage()` makes a `bands` page (Ink: `cutBands()` cuts each block's strokes, turned upright in the page's frame by `uprightStrokes()`, into a full-width band of its ink height plus `BAND_PAD`; print-html stacks them under the page heading at one job-wide `bandScale()`, life size unless the widest band won't fit, and `sliceFrame()` cuts a band taller than a column; no ruling) or a `textOnly` page (`blocks`: each block's lines, indent relative to its root; `blocksWithSketchInk()` gives a sketch line its linked strokes, upright, drawn in place by `transcriptHtml(lines, ctx)`). Both flow like text (no frame), so Auto picks one column. The dialog's **Project blocks** row (`PrintOptions.svelte`, option `projectContent`: ink / text / pages, remembered in `smartpen-print-options`) picks; 'pages' prints them as whole page refs. `stores/print.js` `loadProjectPage()` reads the page from disk and `tagInfo` / `tagBlocks` at print time.
- `print/print-html.js` - the print document (pure): `printFrame()`, `inkSvg()`, `transcriptHtml()`, `buildPrintHtml()`, `hasPressureInk()` (does the job need the Thick and thin choice). Run by `stores/print.js` (`openPrintDialog`, `printPagesToPdf`); dialog `components/dialog/PrintDialog.svelte`; main `print:savePdf` (`window.printAPI`). `lineWidthFactor()` turns the printed width in mm into the factor on the reader's stroke widths at a page's scale. Preview (v3.9.0): `PrintPreview.svelte` asks `renderPreviewPdf()` (main `print:previewPdf`, the same `renderHtmlToPdf`) and draws sheets with `dialog/pdf-sheets.js` (`openPdf()`, `drawSheet()`, pdf.js loaded lazily); `stores/print.js` keeps pages read while a dialog is open (`loaded`).
- `retime.js` - **Set time…** (v3.6.0, pure): `strokeDiskId()` (the id on disk: `retimedFrom.id` or `s{startTime}`), `isRetimable()` (page + real time, never pasted), `shiftStroke(stroke, Δ)` (start, end, numeric point timestamps; stamps / drops `retimedFrom`), `canvasPageKey()`, `penPageKey()` (`"388/41"`), `planRetime(strokes, indices, newStart)` (earliest, latest, Δ, per-page capture days before / after), `findRetimeCollisions()`, `retimeEntries()` (sidecar entries), `dropRetimedPenStrokes()` (import), `formatShift()`. Dialog: `components/canvas/RetimeDialog.svelte`
- `tags.js` - **Page tags** (v3.1.0, pure): `normalizeTag()` (project numbers → `P####-###` / `####-###`, brackets and spaces dropped, dash types tolerated, letters-for-digits not; keywords lowercase `a-z 0-9 - _`, ≤ 40), `isProjectTag()`, `compareTags()` (projects first), `normalizeTagList()`, `tagKey()` / `parseTagKey()` (the orientation key), `recordTagKey()`, `normalizeTagsFile()`; edits as map → map (`withPageList`, `addTagToKeys`, `removeTagFromKeys`, `renameTagInMap` (onto an existing tag = merge), `deleteTagFromMap`), `diffTagMaps()` (the patch main applies), `rollbackPatch()`, `planTagCarry()` (volume moves); suggestions `findProjectNumbers()`, `suggestProjectNumbers(lines, {exclude})`, `splitSuggestionLine()`; derived `buildTagIndex()`, `recordsForKeys()`, `untaggedRecords()`, `tagCards()`, `untaggedCard()`, `sortTagCards()`, `tagStats()`, `filterByTags()` / `filterChoices()` (Any / All; All offers only tags that still match), `tagOptions()` (type-ahead; v3.22.0 also by label / alias); **v4.6.0 placeholder project**: `PLACEHOLDER_PROJECT` / `PLACEHOLDER_LABEL`, `isPlaceholderProject()`, `isProjectLike()` (number or placeholder), `renameRefused()`, `suggestPlaceholder()` / `suggestPageTags()` (numbers + PRELIMINARY in capitals), `placeholderOption()` (the tag input's "prel" row); **v3.22.0 tag types**: `TAG_TYPES`, `normalizeTagInfo()` / `normalizeInfoMap()` (the `info` record per type), `tagTypeOf()`, `tagLabel()`, `tagNames()`, `tagAnswersTo()`, `projectKind()` (job / proposal), `withTagInfo()`, `withTagType()`, `renameTagInfo()` (merge: target's fields + the source's label, aliases and, for a person, key as aliases), `renameIsMerge()` (target on a page or with info), `withInfoOnlyTags()` (0-page rows for the tag manager), `deleteTagInfo()`, `diffTagInfo()`, `rollbackInfoPatch()`, `groupByTagType()`, `createRows()` (Add as Topic / Person), `TAG_GROUPS` type ids with `parseCollapsedGroups()` mapping the old ids; **v3.23.0 block corrections**: `normalizeBlocksMap()` / `normalizeBlocksPage()` / `normalizeBlockCorrection()`, `blockCorrection()`, `withBlockRoot()` (Tag this block…), `withoutBlockRoot()` (Not this person), `renameTagBlocks()` (merge joins lists), `deleteTagBlocks()`, `dropBlocksForUntagged()` (a tag leaving a page drops its corrections there), `diffTagBlocks()`, `rollbackBlocksPatch()`; `planTagCarry()` carries `blocks`
- `preliminary.js` - **PRELIMINARY, the placeholder project** (v4.6.0, pure; docs/PRELIMINARY-TAG-PLAN.html): `assignPlan(state, entry, number)` (the ONE `_tags.json` patch that moves a block to a number: page tag, `blocks` add for the number unless it already covers the page, `blocks` remove for PRELIMINARY; the page's last block takes the tag off the page and dismisses it there; a whole-page entry; `ASSIGN_CHANGED` when the line is no longer a root), `projectChoices({text, pageTags, stats, info, query})` (the picker: Suggested = tagged on the page, written in the block, `####-###` of a client number written there; Active; All; a typed new number), `clientNumbersIn()`, `blockText()`, `preliminaryEntriesOf()` (To assign: `tagBlockEntries` plus one whole-page entry per untranscribed page)
- `tag-scope.js` - **Block scope** (v3.23.0, pure): `buildTranscriptionText(lines)` (mirrors main's; a line's own leading spaces dropped), `linesFromText(transcriptionText)` (same scope as the lines), `scopeLinesOf(lines)`, `personNames()` (display name, aliases; no name = `nameFromKey()`), `textNamesAny()` (whole word, case-sensitive, possessive), `rootMatcher()`, `topicNames()` / `topicMatcher()` (v3.26.0: a topic's key, label and aliases, any case, hyphen or space, plural), `hasBlockScope()`, `blockEnd()`, `tagScope(lines, tag, {info, correction})` → `{matched, roots, added, removed, blocks, covered, wholePage}`, `pageScopes()`, `coveredLineIds()` (per tag; Phase E's "sketches of a person"), `taskInScope()` / `peopleForTasks()` (by `heads`, or by ids when the lines have them), `blocksOf()` (v4.10.0: a whole-page entry carries every line of the page as `children`), `tagBlockEntries()` (a tag page's Blocks, newest first), `mentionedNotTagged()`, `rootsOnLine()` (the reader's menu)
- `line-kinds.js` - **Sketch lines and other line kinds** (v3.24.0, pure, spec E.2 / E.7): `isKindLine()` / `isSketchLine()`, `sketchLabel()` ("Sketch" when empty), `kindFields()` (carry `kind` and `bounds` onto a copied line, like `markerField()`), `normalizeKindLine()` (never a task, no yBounds), `strokeBox()`, `withKindBounds(lines, strokes)` (a sketch's box from its linked strokes; the save, Library Edit and the Pages tab call it), `kindLineIds()`, `withoutKindIds()`, `lineScanText()` (`[sketch] label`) and `buildSketchSummary()` (the scan's `sketches`; both MIRRORED in `electron/task-summary.cjs`), `normalizeSketchSummary()`, `kindMarkdownText()` (`[sketch: label]`), `placeKindLine()` / `insertKindLine()` (under the nearest text line above the ink, one level deeper, on a trusted page; else at the end), `reinsertKindLines()` (a Reset + replace puts the sketches back by y)
- `sketch-search.js` - **Sketches across the library** (v3.24.0, pure, scan records only): `sketchTagsOf(record, {pageTags, info, blocks, scopeLines})` (Projects and People by block scope, Topics always), `sketchEntries()`, `matchSketches(entries, query)` (`has:sketch` with words matching a label or a tag, facets met by the sketch's own tags; without `has:sketch`, label words only), `sketchesOfTag()` (a tag page's strip)
- `tag-details.js` - the Manage tags Details form (v3.22.0, pure): `detailsDraft(tag, info)`, `detailsRecord(tag, draft)`, `detailsChanged()`; `detailsSummary(tag, info)` (v4.7.0), the read-only rows at the top of a tag's page (TagPageDetails)
- `tag-merge.js` - the tag page's Merge into… (v4.7.0, pure): `mergeTargetGroups(from, tags, info)` (a proposal's Became job first, then grouped by type, by label, never itself or PRELIMINARY), `mergeConfirmText()` (the aliases gained, from `renameTagInfo`), `canMergeFrom()`
- `task-markers.js` - **Task boxes** (v3.3.0, pure, no imports): `parseTaskMarker(text)` → `{ checked, text }` (leading `☐` / `[ ]` / `TODO` → false, `☑` / `☒` / `[x]` / `DONE` → true, marker, a colon and a stray list dash stripped; keywords whole capital words only; bare `✓`, `WAITING`, mid-line glyphs and a marker with nothing after it → `checked: null`, text unchanged), `stripTaskMarker(text)` (what two readings of a line are compared on). Used by `mergeTranscript()` and `convert-task-boxes.js`
- `tag-suggestions.js` - the Library-wide suggestion pass (v3.1.0): `foundInText()`, `pendingFrom(found, tags, dismissed)`, `countPending()`, `groupSuggestions()` (the queue: by number, most pages first, first source line), `createSuggestionScanner({chunk, budgetMs, pause})` (per-page cache keyed by transcript text; yields by time budget; cancellable)
- `timeline.js` - **Capture dates** (pure). Interprets the index built in
  `main.cjs`. Two units that are NOT interchangeable: a **day key**
  (`"YYYY-MM-DD"`, a LOCAL calendar day — string comparison is the range test)
  and a **timestamp** (epoch ms, what `startTime` is). `rangeBoundsMs()` is the
  only converter and returns a **half-open** `[startMs, endMs)`; the loader
  filters strokes on those numbers rather than deriving a day key per stroke.
  Also `dayKey`/`dayStart`/`addDays`/`eachDay`/`inRange`, `dayTotals`,
  `timelineExtent`, `pagesInRange` (splits each page into in-range vs context
  strokes; `firstDay` is the earliest day *inside* the range), `rangeSummary`,
  `pagesOnDay`, and the book filter's `filterIndexByBooks()` (returns the same
  object when nothing is excluded) and `indexBooks()` (book-key order)
- `timeline-tags.js` - the Timeline's tag filter (v3.25.0, pure; v4.10.0 `strokesInBlocks()`, the one block-ink rule, and `blockInk()`, one tag-page block's strokes): `filterIndexByTags(index, chosen, pageTags)`
  (any of; same object when none chosen) and `indexTags(index, pageTags, from, to, keep)` (the tag column's rows,
  `compareTags` order). Apart from `timeline.js` because `tags.js` → `library-home.js` → `timeline.js`.
  Block scope (v3.26.0): `scopedStrokes(doc, tags, { info, corrections, trusted })` (linked to a covered line, or
  unlinked with its centre in a block's ink box ± `SCOPE_PAD`; `strokes: null` + `why` when not narrowed),
  `dayHistogram`, `scopeIndex(index, scopeOf)` (scoped days; unknown pages left out and listed), `narrowDayPages`
  (the feed day's sittings)
- `neo-backgrounds.js` - **Neo printed pages** (pure; shared by the importer script, the store and tests). `parseNproj()`, `frameOfPageItem()` (rectangle inset by `crop_margin`, 72-dpi pt → Ncode via `PT_PER_NCODE` = 6.72), `summarizeNproj()` (one frame per book, `uniform`/`rotated` flags), `buildManifest()`/`normalizeManifest()` (a bad manifest means "no background", never a throw), `pageNumberOfId()`, `manifestCoversPage()`, `frameToBounds()` (the shape `computeStrokeBounds()` returns, so a view can fit the sheet instead of the ink)
- `page-orientation.js` - **Page rotation** (pure). `ROTATIONS`, `normalizeRotation()` (anything unknown → 0), `rotateBy()`, `rotationLabel()`; sidecar keys `orientationKey()`/`parseOrientationKey()` (book part via `volumes.js`), `normalizeOrientations()`, `rotationFor()`; geometry within a paper FRAME: `rotateFrame()` (same top-left, w/h swapped), `rotationMatrix()` (`[a,b,c,d,e,f]`, SVG `matrix()` / Canvas `transform()` order, optional scale), `svgRotationTransform()` ('' for portrait), `rotatePoint()`/`unrotatePoint()`, `rotateBox()` (exact for right angles), `rotateStoredPoints()`/`rotateCanvasStrokes()` (copies, for MyScript and the transcript preview only). `NOMINAL_FRAME` is the sheet used where no paper is known (Editor, transcription), where only the translation depends on it
- `transcript-search.js` - Full-text search across transcriptions
- `planner.js` - **Planner pages and dates** (pure): `defaultPlanner(year)`, `normalizePlanner()`, `plannerPage()` (a page's dated boxes), `plannerDay()` (a day's page and box), `dayInk()` / `inkByDay()`, `dayPaper()` (the drawn column)
- `book-types.js` - **Notebook types** (v3.15.0, pure): `normalizeBookType()`, `normalizeBookTypes()` (the `_book-types.json` format), `bookTypeOf()` (a volume without one takes volume 1's; `isInheritedType()`), `typeNames()`, `parseTypeFilter()` / `matchesTypeFilter()` / `booksOutsideType()` / `typeFilterLabel()` (the `bookTypeFilter` rules); `inTypeFilter()` / `pageTagsInTypeFilter()` (v4.7.1: tag pages and the Tags sidebar read only the notebooks the filter keeps); `effectiveTypeFilter()` (v4.13.0: Tasks' Show all tasks lifts only the filter it was clicked under). Store `stores/book-types.js` (`bookTypes`, `setNotebookType()`, `bookTypeFilter`); UI `books/BookTypeField`, `books/BookTypeFilterSelect`; main half `electron/book-types-sidecar.cjs`
- `editor-lines.js` - the Edit Transcription dialog's line operations (pure): `mergeEditorLines()`, `mergeTranscriptLines()` (the reader's merge), `splitEditorLine()`, `deleteEditorLines()` / `deletedLinesForSave()` (v3.20.0, Delete and what the save needs to know), the undo history `startHistory()` / `pushHistory()` / `stepHistory()` (lines and deleted lines), `savedLinesForEditor()` / `mergeExistingAndNewLines()` (the Review tab's opening lines), `taskFieldsOf()`, `editorLineStatus()` / `detectMergeSuggestions()` (the dialog's row badges and merge hints), and the write-back rule `keepDiskTaskState()` / `buildEditedTranscript()` (edits never change task state)
- `delete-lines.js` (v3.20.0) - deleting transcript lines, shared by the dialog and Library Edit (pure): `deleteLines(lines, indices, {block})` (Delete line: children up one level per deleted ancestor; Delete block), `deletePrompt(lines, indices, {ticked})` (line or block for a line with children, a confirm naming tasks), `taskConfirmText()`, `hasChildren()`, `blockEnd()`, `taskTexts()`. UI: `dialog/DeleteLinesPrompt.svelte`
- `deleted-ink.js` (v3.20.0) - the ink of deleted lines and the `textless` flag (pure): `INK_TEXTLESS` / `INK_RETRY`, `normalizeDeletedInk()`, `withTextless()`, `settleDeletedInk()`, `relinkAfterEdit()` (Library Edit and the Pages tab's direct writes; reports what it flagged and unlinked), `lineHasInk()`, `linkedLineIds()` (Library Edit's ink choice).
- `line-align.js` (v3.21.0) - align two lists of transcript lines in order, with gaps (pure; moved from `mcp/core/transcript-check.js`, which re-exports it): `alignLines()` (dynamic programming over normalized edit distance), `movedPairs()` (lines stored out of place, also moved from the MCP; threshold and reference filter), `alignLinesJoined()` (one stored line may take 2–3 consecutive reference lines: a line merged by hand; Relink only so far), `similarity()` (task marker stripped, so `☑ x` matches a DONE line `x`), `norm()`, `words()`, `sameLetters()`, `editDistance()`, `alignText()`. Used by Relink and by the MCP's `check_transcript`
- `relink.js` (v3.21.0) - **Relink old pages** (pure; [TRANSCRIPT-STRUCTURE-SPEC.md](TRANSCRIPT-STRUCTURE-SPEC.md) Phase B): `relinkSendStrokes()` (the page's ink minus textless strokes and a kind line's strokes), `textLines()` / `isKindLine()` (any line with a `kind` is never aligned, spec E.7), `classifyRelink()` (matched ≥ `MATCH_AT` 0.85, confirm from `CONFIRM_AT` 0.60, no ink, ink left over; a line stored out of place → confirm row `moved`; a line merged by hand takes several readings, `msAll`; leftover `joinTo`, the suggested line for "Add to #N", `joinSuggestion`; counts), `reviewRows()` (rows as reviewed: a line given leftover ink reads and offers fixes on it), `leftoverTarget()` / `setLeftoverChoice()` (v3.28.0, any line; fixes kept where still offered), `reviewCounts()` / `reviewSummary()` (the counts line and footer as the choices stand), `rowLinked()`, `wordFixes()` / `applyWordFixes()` (decision 2: offered, kept unless taken), `defaultDecisions()`, `buildRelinkSpec()` (the save's `relink`), `addedGroups()` / `isNewLineRow()` / `canMergeUp()` / `setMergeUp()` / `setNewText()` / `setNewIndent()` (v3.30.0, new lines edited in the review: text, indent, merge into the new line above), `relinkNeedsNoReview()` (bulk saves at once), `relinkRefusal()` (Claude's edit guards plus trustworthy / no text lines / no ink), `cachedRunValid()` / `runForCache()`, `relinkCandidates()` / `groupCandidates()`. Store `stores/relink.js` (`getRelinkRun()`, `saveRelink()`, `runBulkRelink()`, `relinkQueue`, `relinkTarget` / `openRelink()`); guard flags `stores/page-guards.js` `pageGuardState()` (shared with `stores/mcp-edits.js`); main `electron/relink-cache.cjs` (`<userData>/relink-cache/<bookKey>/<pageId>.json`, IPC `relink:cache`, `window.relinkAPI`); UI `dialog/RelinkDialog`, `dialog/RelinkRows` (+ to add a leftover as a new line, v3.30.0), `dialog/RelinkNewLine` (a new line's editor), `dialog/RelinkOldDialog`
- `relink-plan.js` (v3.21.0) - `planRelink()`, the plan behind `save-page.js` `planTranscript(…, { relink })` (pure): linked lines take MyScript's yBounds (and taken word fixes), every sent stroke takes the line whose MyScript line covers it most (leftover ink competes too, so it keeps its strokes), Not text leftovers → `textlessIds`, Add as new line → a new line placed by y (v3.30.0: typed text, a set indent clamped to one deeper than the line before, several readings merged into one; `newLinePreview()` gives the review the same placement); never ids, order, indent, `parentId`, `checked`, `marker` or kind lines
- `storage/line-match.js` (v3.21.0) - `strokesIntersectingLine()` and `LINE_MATCH_TOLERANCE_NCODE`, moved out of `save-page.js` so the save and Relink match strokes with the same code; `samePlaceTest()`, whether a new line is a saved one read again, by the saved line's ink
- `clipboard.js` - `copyMarkdown(md, what, log)`: transcript markdown to the clipboard with the log line (Review, the reader, Library Edit) UI: `dialog/DeletedInkChoice.svelte`
- `canvas-save-plan.js` - the Editor's Save and Transcribe planning (pure): `groupPagesToSave()`, `settledDeletionIndices()` (only marks on pages actually written), `describePageSave()`, `groupStrokesForTranscription()`, `transcriptionPageKey()`, `countPartlyLoadedPages()`
- `canvas-text-view.js` - which transcripts the Editor's text view draws (pure): `pageKeyMatches()`, `findPageKey()` (volume keys sorted by `compareBookKeys`), `collectVisibleTranscriptions()`
- `move-lines.js` - move ticked transcript lines as a group (v3.17.0, pure): `moveLines()`, `moveLinesToEdge()`; TranscriptPane keeps its selection as ids, TranscriptionEditorModal (rows in `dialog/TranscriptEditorLine.svelte`, toolbar in `dialog/TranscriptEditorToolbar.svelte`, title row and footer in `TranscriptEditorHeader` / `TranscriptEditorFooter`, v3.20.0) as indices
- `canvas-page-targets.js` - which pages an Editor toolbar control acts on (v3.19.0, pure): `singlePageTarget()` (rotate: the selection's page, else the only page shown), `tagTargetPages()` (🏷 Tags: the selection's pages, else every page shown, at most `MAX_TAG_TARGETS`), `suggestionLinesFor()` (unsaved MyScript lines for suggestions)
- `mcp-edits.js` - **Claude's transcript edits** (v3.18.0, pure; [MCP-WRITE-SPEC.md](MCP-WRITE-SPEC.md)): `planEdits()` (`#n` + `expect` ops resolved to ids, all-or-nothing, `MAX_OPS`), `editRefusal()`, `untouchedChanged()`, `sameFolder()`, `formatEditListing()`, `describeCounts()`. Store `stores/mcp-edits.js` (`initMcpEdits()`, `runEdit()`, `runUndo()`, `lastMcpEdit` for `layout/McpEditToast`); main `electron/mcp-endpoint.cjs` (token, body limit, 30 s timeout) and `electron/mcp-edit-log.cjs` (undo log in `<userData>/mcp-edits/`)
- `mcp-tag-details.js` - **Claude's project details** (v4.11.0, pure; [MCP-WRITE-SPEC.md](MCP-WRITE-SPEC.md) "Project details"): `planTagDetails()` (projects already tagged only; given replaces, null clears, left out kept; `changed`, `clipped`), `describeTagDetails()`, `formatTagDetails()`, `TAG_DETAIL_FIELDS`. Store `stores/mcp-tag-details.js` `runTagDetails()` (the `allowClaudeProjectDetails` switch, folder check, `setTagInfo(…, { undoLabel, toast })`); `stores/mcp-edits.js` routes `action: 'tag-details'` to it and runs the endpoint while either switch is on
- `menu-keys.js` - keys in a small popup menu (`menuKeyAction()`, `menuFocusIndex()`); menus listen in the capture phase and `preventDefault()` what they handle
- `autosize.js` - `autosize` action (a one-row textarea that grows) and `oneLine()` (pasted line breaks → spaces)
- `polyfills.js`, `zlib-shim.js` - Node globals and a pako-backed `zlib` for `web_pen_sdk`
- `timeline-feed.js` - **Timeline feed** (pure). `feedSkeleton()` (days with ink in a
  range, from the index alone, plus one `empty` entry per run of blank days between
  them; newest first by default; v4.10.0: `marked` days without ink become `empty: true` day entries, `ahead` reaches past `to` for them), `emptyDayMarks()` (v4.10.0: which empty days keep a header, and how far ahead at the present, 90 days after today at most), `daySessions()` (one day's strokes across every page
  it touched, sorted by `startTime` and chained into **sessions** — a card — for as
  long as each stroke starts within `SESSION_GAP_MS` = 20 min of the previous one's
  *end*. **Not** cut on a page change: a session carries `parts`, one per page in the
  order first written on. Sessions and parts hold doc stroke **objects**, not ids),
  `extendFeedRange()` (the range grown by the next N days with ink toward the end the
  feed scrolls to — endless scroll), `indexPageStrokes()`
  (per-stroke Y extent + the card frame, at least `PAGE_MIN_WIDTH`×`PAGE_MIN_HEIGHT`
  so handwriting is one size across cards), `sessionBands()` (the strips a collapsed
  part shows: ink clustered vertically, blank page > `BAND_MERGE_GAP` cut out),
  `sessionBand()`, `nextFeedRange()`, `estimateDayHeight()`, `formatDuration()`.
  Stray Ncode-origin points are ignored for extents (`ORIGIN_TOLERANCE` from
  `point-edit.js`) — one would stretch a strip to the top of the page

**Storage Layer (`src/lib/storage/`)** — v2.0:
- `page-doc.js` — PageDoc schema types, `emptyPageDoc()`, `computeBounds()`, `validatePageDoc()`
- `page-store.cjs` (`electron/`) — the main-process page store, taken out of `main.cjs`: book keys (`parseBookKey`, `compareBookKeys`), the `requireBookKey()` / `requirePageId()` path guards, `writeFileAtomic()` (random `.tmp` name, failed temp removed, writes to one path serialised, rename retried on Windows EPERM), `createLock()`, `serializePageDoc()`, `readPageDoc` / `writePageDoc` / `deletePageDoc`, `walkPageFiles()`. Alias and active-volume writes in main take a lock like the sidecars. Tested from Vitest (`page-store.test.js`)
- `page-doc-format.js` — hybrid pretty/compact serializer (document shell pretty-printed; each stroke on one line; an empty-shell doc now serialises to valid JSON)
- `local-store.js` — renderer-side facade over `window.storageAPI` IPC: `listPages({fresh})` (v5.0.0: `fresh` skips the scan cache), `getPage` (v5.0.0: reads the file's text over `storage:getPageText` and parses it here; an object crossed point by point), `savePage`, `deletePage`, alias CRUD, `pickFolder`, `isAvailable`, `openInExplorer`. **`savePage()` is the single choke point all PageDoc writes funnel through.** It does NOT publish to the LogSeq graph — that was removed in v2.3 (see `graph-export.js`)
- `stroke-format.js` — `strokeToStored()` / `round2()`: canvas stroke → StoredStroke from a fixed key list (`sketch` and, v3.20.0, `textless` only when true; a textless stroke's `lineId` is null), with no imports so print code shares the exact conversion; `save-page.js` re-exports both
- `save-page.js` — `savePageToFolder()` — append-only stroke merge with explicit deletions, Y-bounds-based transcript merge with checkbox preservation; each new MyScript line's leading task box becomes its `checked` (`parseTaskMarker()`), and the duplicate check compares marker-stripped text. `planTranscript()` also returns the ink of lines deleted in the Edit Transcription dialog (`deletedInkIds`, `textlessIds`, v3.20.0), applied in the same write; textless strokes are never matched to a line and their flag is synced only from an explicit canvas true / false
- `convert-task-boxes.js` — **one-off conversion** (v3.3.0, pure) of transcripts saved while boxes stayed in the text: `mightHaveTaskBoxes(transcriptionText)` (scan-record pre-filter), `planPageConversion(doc)` → `{ changes: [{ lineId, oldText, newText, checked, wasSet }], conflicts: [{ lineId, text, checked, marker }] }` (a `checked` already set is kept; a glyph that disagrees with it is a conflict and left alone), `applyPageConversion(doc, changes, now)` → `{ doc, applied, skipped }` (applies a change only while the line still holds `oldText`; text and `checked` only, plus `metadata.lastUpdated`, never `lastTranscribed`), `summarizeConversion(pagePlans)` (preview rows and counts). Read and written by `ConvertTaskBoxesDialog`
- `graph-index.js` — pure helpers for **Send to LogSeq**: `smartpenAssetName()`/`smartpenAssetRelPath()` (the `smartpen-B{book}-P{pageId}.json` asset convention), `buildSmartpenIndexEntry()`, `upsertSmartpenIndex()`, `emptySmartpenIndex()`. Mirrors the JPI Tools plugin's `tools/migrate-smartpen-assets.mjs` index logic (plugin spec §4.6/§6.1). Identity (`book`+`pageId`) comes from the bridge filename, never `doc.pageInfo`
- `publish-graph.js` — graph **transport only**: `readGraphPage(book, pageId)` (the published asset, or null) and `writeGraphPage(book, pageId, doc)` (asset via `serializePageDoc` + `smartpen-index.json` upsert, both atomic via IPC). **Throws on failure** — export is a deliberate user action, so errors surface. No LogSeq runtime dependency (pure filesystem). Does *not* decide what to publish
- `graph-export.js` — **what** to publish. Pure core (`stripTranscriptRefs`, `mergeGraphStrokes`, `resolveGraphPageInfo`, `buildGraphPageDoc`, `groupCanvasStrokesByPage`) + facades `exportSelectionToGraph(canvasStrokes)` (fans out one merge+write per page in the selection) and `exportPageDocToGraph(book, pageId, doc)` (whole-page backfill). Two invariants: **additive** (merge into what's already published, dedupe by stroke id — re-exporting is a safe no-op) and **transcript-free** (`transcript.lines` emptied, every `lineId` cleared). Tested in `graph-export.test.js`
- `sketch-graph-send.js` — **one sketch line to the graph** (v4.9.0, the tag page Sketches strip's `+`):
  `sendSketchToGraph({ book, pageId, lineId, ready })` reads the page, sends only that sketch line's linked,
  non-textless strokes through `exportStoredStrokesToGraphPage`, and returns the plugin's
  `{{renderer :smartpen-sketch, smartpen/B###/P##, minX, minY, maxX, maxY}}` block (`sketchMacro`) for the clipboard.
  Vol 2+ refused (`sketchSendRefusal`). Tested in `sketch-graph-send.test.js`
- `load-page.js` — `importStrokesFromFolder()`, `importStrokesForLoadedPagesFromFolder()` — converts StoredStroke → canvas dotArray format. `canvasPageInfoFor()` + `storedStrokesToCanvas()` are split out so a caller can convert a **subset** of a page against one shared `pageInfo` (what a date-range load needs); `mergeCanvasStrokes()` is the dedupe-by-id merge
- `load-range.js` — `importDateRangeFromFolder()` — stroke-level date filtering. Splits each touched page into in-range strokes (→ `strokes`) and the rest (→ `contextInk`). Primes `noteOnDiskStrokeIds` from the page's **full** stored list, so a partial load reports nothing pending. Merges into the canvas rather than replacing it. `importSessionFromFolder({pages, startMs, endMs})` (v2.9) is the same split over a `[startMs, endMs)` window on a sitting's pages — a Timeline card's Load into Editor; both share the private `importWindow()` core. `LARGE_LOAD_STROKES` (12,000) is the second-confirmation threshold shared by the Dates tab and the feed
- `duplicate-strokes.js` — strokes on one page sharing an id (v3.18.0, pure): `sameInk()`, `countDuplicateStrokes()`, `planDuplicateCleanup()` / `applyDuplicateCleanup()` / `cleanPageDoc()` (Settings → Maintenance → Clean up duplicate strokes…, `dialog/DuplicateStrokesDialog`; the count comes from main's timeline pass via `stores/duplicate-strokes.js` `pagesWithDuplicateStrokes`)
- `refresh.js` — keeps the reading views in step with the disk: `refreshAfterSave(pages)` (Editor and Create Page saves: invalidate those pages in the page cache and thumbnails, rescan, refresh the capture-date index) and `resetForDataFolder()` (a new folder: clear the scan, caches, index, selection and notebook, then load volumes, scan, backgrounds and dates as boot does)
- `scan.js` — `scanLocalPages()` + `metaToRecord()` (pure, tested) — populates the `savedPages` store from disk. **Metadata-only (perf #3):** records carry summary fields ONLY (`strokeCount`, `lastUpdated`, `transcriptionText`, `transcribed`, `transcriptLineCount`, `pageId`/`suffix`) — never `strokes`/`pageDoc`/`strokeData`, so the corpus never stays resident; each page's strokes load lazily on view. Records load by `pageId`, so letter-suffixed variants (`P127.json` + `P127b.json`) don't collapse onto the integer page. (`main.cjs listAllPages` → `extractPageMeta` parses just the doc shell, skipping the strokes array, so the scan is fast; the tiny `transcriptionText` rides along to power search/preview without loading strokes.) `metaToRecord()` also keeps the `tasks` summary from main (`normalizeTaskSummary()`; none from an older main)
- `page-changes.js` — `computePageChangesFolder()` — preview diff for the SaveConfirmDialog. Reads the PageDoc off disk rather than the `onDiskStrokeIds` index, so it is a **second implementation** of the `pendingChanges` question and has to stay in step with it — it returns `strokeAdditions`/`strokeModifications`/`strokeDeletions` on the same rules; also `hasPageChanges()` and `sumSelectedChanges()` (the dialog's totals for its ticked pages); rows draw in `dialog/SaveChangeRow.svelte`; Escape cancels, a compute error shows, a stale run is ignored

**Reader layer (`src/lib/viewer/`)** — since v2.1:
- `page-svg.js` — v5.0.0: thumbnails are one path of all the ink, each stroke simplified by `simplifyLine(pts, tol)` (0.2 px, about 40 KB a page); `computeStrokeBounds()`, `strokeToPathD()`, `generateThumbnailSVG()`, `generatePickSVG()` + `pickFrame()` (v3.29.0, the Make sketch dialog's page preview and close-up: the pick in colour over the greyed page) — SVG render for the spread pages + home-grid thumbnails (`NCODE_SCALE = 2.371`). Also `strokePointPressures()` + `strokeToWidthRuns()` for sketch strokes: SVG applies one `stroke-width` per `<path>`, so a pressure-varying line is emitted as consecutive constant-width runs (thumbnails stay flat — too small to matter)
- `page-sittings.js` — **hover-to-reveal capture time** (pure). `pageDayGroups(strokes)` (one page's strokes grouped by local day of `startTime` via `dayKey`, each group with its `day` key, ink box and a `groupOf` stroke→group map), `buildHitIndex()` + `hitTest()` (a uniform grid of stroke segments, nearest stroke within the tolerance wins), `hoverTolerance()` (a few screen px in Ncode units, capped) and `formatSittingLabel()` ("Wed Oct 14, 2026 · 9:05–9:42 AM", both dates across midnight). Built once per page load; ~25 ms and ~2 µs per hover on a 2,400-stroke page
- `reading-order.js` — Book | Tag order (pure, v3.2.0): `buildSequence({records, origin, chosen, mode})` (null for an unfiltered notebook grid), `sequenceRecords(seq, recordsByKey)` (skips pages gone), `readerPageList({order, sequence, selection, bookPages})` (Tag only while the open page is in the sequence), `landingInSequence(seq, current)`, `sequenceCrumb(index, total, spread)` ("3–4 of 9"), `sequenceLabel(seq, nameOf)`. `stores/library.js` derives `readingSequence`, `readingList` (`{pages, order}`) and `readingLabel` from it
- `page-reader.js` — the Library reader's movement (pure, package D): `pageIdOf`, `pagePosition(selection, pagesByBook, spread)` (index, total, "P26–P27 of 13"), `resolveGoToPage(input, pages)` (exact id, else first suffixed variant of a bare number), `turnTarget(index, total, dir, spread)`, `pageTurnKey(e, {editing})` (←/→ rule) and `zoomText(a, b)`
- `written-on.js` — the page header's `writtenLabel(groups)` ("Feb 5 – Jun 25, 2026") and `writtenChips(groups)` from `pageDayGroups`
- `ink-text.js` — Ink + text: `isTrustworthyTranscript(doc)` (≥ `TRUST_SINCE`, has links, links lack the pre-fix raw-mm signature) and `strokesByLine(strokes, lines)` (stored `lineId`s)
- `feed-start-pin.js` — v4.10.0 (pure): `createStartPin()` (newest first with days ahead of the range, the feed opens on the range's day and stays pinned while those days arrive, until a user scroll / click / key; `holding()` until then, so no scroll event grows the range before the user scrolls), `hold()` on every feed change (a place returned to is pinned too), `firstRangeDay(skeleton, range, today)` (today when it is in the outline, else the range's newest day)
- `feed-date-marks.js` — **date marks on the Timeline's strips** (v4.5.0, pure): `feedPageMarks(doc, entry, {rotation, trusted})` (a page's drawable marks: `docDateRefs` on the RAW index entry, `pageDateMarks` only on a trustworthy page, marks without ink left out; FeedDay memoises it per doc), `marksInSitting(marks, strokes)` (a collapsed strip's: at least half the mark's ink in the sitting), `marksByView(marks, viewStrokes)` (each mark in the first strip that draws its ink)
- `feed-pages.js` — `createFeedPageLoader(load)` — the Timeline feed's **ref-counted** PageDoc holder: `acquire()`/`release()`/`clear()`/`size()`. Pages are shared across days (most hold ink from several), so a page is read once while any loaded day needs it and forgotten when the last lets go; a failed read is forgotten so the next acquire retries. Deliberately not `page-cache.js` — one busy day would evict the Library spread's six docs
- `thumbs.js` — page thumbnails for the Library home, page grid and search results (package E): `createThumbLoader({read, peek, render})` and the app's `thumbs` (`get(book, pageId, rotation)`, `peekSvg()`, `clear()`). Uses a page-cache doc without bumping it, otherwise reads directly and keeps only the SVG (LRU 1,000 since v5.0.0, was 150), two reads at a time; never evicts the reader's spread
- `load-into-editor.js` — `loadPageIntoEditor(record, {confirm?})`: the one guarded load of a saved page onto the Editor canvas from a reading view (page header, Transcribe in Editor, Shift+Enter on a search result)
- `page-cache.js` — small LRU (`getCachedPage`/`invalidatePage`/`clearPageCache`/`peekCachedPage`, MAX 6) over full PageDocs. The Library reader loads strokes lazily through this (records no longer embed them, perf #3) so turning a spread doesn't re-read disk; older docs are evicted. Keyed by `B{book}/P{pageId}` (suffix-safe)
- `transcript-markdown.js` — `linesToLogseqMarkdown()` — tab-indented `- ` bullets with `- TODO` / `- DONE` / `- WAITING` (v3.4.0) / `- CANCELLED` (v3.5.0) markers; `key:: value` property lines stripped (LogSeq-pasteable copy). Also `indentMarkdownBlock()`, `textToTranscriptLines()` (flat-text fallback) and `pagesToLogseqMarkdown()` (multi-page payload: one page copies bare, several nest under `- {label}` bullets) — used by the canvas text-view copy; `subtreeLines(lines, index)` (one node and its deeper lines, re-based to level 0) — the Library transcript's per-node copy
- `task-state.js` — **the task write path** (v3.4.0): `setTaskState(book, pageId, lineId, 'todo'|'done'|'waiting'|'cancelled'|'none', {allowPlain})` reads the PageDoc, changes that one line (`withTaskState`), bumps `metadata.lastUpdated` only (never `lastTranscribed`) and writes via `savePage()`; then `applyTaskStateToRecord()`, `invalidatePage()`, `noteTaskWritten()`. Throws `TaskStateError` (`code` 'dirty' | 'no-page' | 'no-line' | 'not-task' | 'bad-state') with nothing written. `docWithTaskState()` is the pure core; `taskChangeLabel()` the toast text
- `date-ink.js` — **date marks on the ink** (v4.4.0, pure, docs/DATE-REFS-SPEC.md Phase 3): `phraseStrokes(lineStrokes, text, start, end, {task})` → `{ ids, boxes, how: words|near|line }` or null (rows of a wrapped line read end to end, stray ink of a neighbouring line left out (`readingRows`), the line split at as many widest gaps as the text has words, trusted on gap contrast and proportion (`MIN_CONTRAST`, `MAX_MISS`), a dash read joined and apart, each row alone tried; else the nearest clusters in proportion; else the whole line; null on too little ink (`SPARSE_INK`)); `pageDateMarks(doc, refs, {trusted, rotation})` (each ref with `ink: { ids, how, shapes }` or null; trustworthy pages only, reading frame = the page's rotation), `docDateRefs(doc, entry)` (refs from the doc's own lines), `markShapes()` (underline + hit box back in the stored frame), `markTone()`, `markChipText()`; also `wordClusters()`, `splitAtGaps()`, `textWords()`, `proportionMiss()`, `inReadingFrame()`
- `sketch-pick.js` — the reader's Mark sketch pick, stroke by stroke (v3.29.0, pure): `{ chosen, offered }` sets; `boxIds()`, `applyBox(…, replace|add|subtract)`, `toggleStroke()`, `setLineTaken()`, `pickGroups()` / `groupWarning()` (in-line picks per line with a taken count), `pickedIds()`, `pickMarks()` (what PageInk draws), `strokeAt()` (click hit test, Ncode)
- `sketch-lines.js` — **the sketch write path** (v3.24.0, spec E.3): `saveSketchLine(book, pageId, op)` (refused under `pageGuardState` + `suffixOnCanvas`, re-checked after the read; reads the page, `docWithSketch()`, `savePage()`, `syncCanvasAfterPageWrite` with `links` / `sketchIds` / `textlessCleared`, `refreshAfterSave()`; never `lastTranscribed`, never a stroke deleted); pure: `docWithSketch(doc, {op: create|rename|add-strokes|remove-strokes|remove, …})`, `sketchTargets(all, indices, onDisk, deletedIndices)` (the Editor's selection, one per page, unsaved → Save first, marked for deletion left out), `boxPick(doc, box)` (the reader's box: wholly inside; text-line strokes offered per line), `selectionPick(doc, ids)` (the same split for the Editor's Make sketch), `inLineWarning()`, `previewPlacement()`, `sketchRefusal()`
- `transcript-draft.js` — Library Edit's line operations (pure): `blankLine()`, `cloneLines()`, `indentAt()` / `outdentAt()`, `swapAt()`, `siblingSlot()`, `insertAt()` / `removeAt()`, `mergeIndices()`, `tickedIndices()`, `deletedBaseIds()` (v3.20.0, the saved lines the draft deleted, for the ink choice); TranscriptPane and `viewer/TranscriptEditToolbar.svelte` call them
- `save-transcript.js` — `saveTranscriptLines(book, pageId, lines, {base})` — writes inline transcript edits back to the PageDoc verbatim (with `base`, lines whose task state the edit didn't change keep the disk's: `keepDiskTaskState`) (getPage → replace `transcript.lines` → scrub deleted `lineId`s on strokes → `savePage`); `recomputeParentIds()` keeps the hierarchy consistent after indent edits

## Transcription Result (in-memory)

```javascript
{
  text: "Full transcribed text with\nline breaks",
  strokeCount: number,
  pageInfo: { section, owner, book, page },
  lines: [
    {
      text: "Line content",
      indentLevel: 0,        // 0, 1, 2, etc.
      parent: null,          // Index of parent line
      children: [1, 2],      // Indices of child lines
      x: 10.5,               // Leftmost position
      baseline: 25.3,        // Y position
      words: [...]           // Word-level data
    }
  ],
  commands: [
    {
      command: "page",
      value: "Meeting Notes",
      lineIndex: 0
    }
  ]
}
```
