# CLAUDE.md

**smartpen-bridge** (v5.x, formerly `smartpen-logseq-bridge`) is an Electron desktop app that captures
NeoSmartpen (Lamy Safari) strokes over Web Bluetooth, runs MyScript handwriting recognition, and saves
plain JSON to a user-chosen folder: `<dataRoot>/pages/B###/P##.json`, one "PageDoc" per pen page.
v1 (≤ 1.3.4) stored to LogSeq over HTTP; v2.0 replaced that. Design: [docs/LOCAL-STORAGE-PIVOT-SPEC.md](docs/LOCAL-STORAGE-PIVOT-SPEC.md).

**Stack:** Svelte 4 · Vite · Electron (Chromium renderer + Node main) · web_pen_sdk · MyScript Cloud API
(proxied through Electron main to preserve HTTP header casing) · Canvas API.

## Commands

```bash
npm run dev            # Vite dev server, localhost:3000 (opens the Electron window)
npm run build          # production build
npm test               # Vitest, single pass (happy-dom)
npm run test:watch
npm run electron:build # Windows installer
node scripts/fetch-neo-backgrounds.mjs <data-root> 3_27_388   # cache Neo page images (section_owner_book)
npm run dev:fieldbook  # dev build on its own profile "fieldbook" and port 3100, beside the installed app (v5.0.0)
node scripts/make-demo-data.mjs <new-or-empty-folder>   # invented data folder for test builds and screenshots
```

`SMARTPEN_PROFILE=<name>` (`electron/profile.cjs`, letters, digits and `-`) moves settings, the single-instance lock, the
MCP endpoint file and caches to `<userData>-<name>`; a bad name stops the app rather than open the real profile.

## Code map

```
electron/main.cjs, preload.cjs   all disk IO + MyScript proxy, exposed as window.storageAPI
electron/page-store.cjs   book keys, path guards, writeFileAtomic, createLock, PageDoc serializer, page IO (tested from Vitest)
src/stores/        one store per concern (strokes, selection, pending-changes, viewer, timeline, volumes, tags, ...;
                   tag-scope: lines read only for pages with block corrections, the reader's scope UI state;
                   sketch-lines: the Make sketch dialog and the reader's Mark sketch box, v3.24.0;
                   v3.31.0: confirm (the one in-app confirmDiscard / confirmAction), toast (the shared status
                   toast, AppToast), myscript-status (the last MyScript failure and the monthly request count);
                   v4.0.0: edit-history (the Editor's one undo / redo stack) + editor-edits (the edits that use it),
                   canvas-pages (`shownPages`, the On canvas ticks and Pages ▾), tag-ink (v4.10.0: `tagBlocksView`, a tag page's Blocks as text or ink), save-request (`requestCanvasSave()`:
                   open the header's Save dialog from anywhere), timeline-actions (the feed's loads into the Editor);
                   v5.0.0: theme (the background color), panel-widths (dragged sizes), focus-mode, feed-transcript (the
                   Timeline's Transcript switch), feed-tasks (a Timeline entry's open task list), left-panel (two collapsed
                   flags: reading views and the Editor), tasks `taskDays` / `foundTaskRows`); v5.1.0: project-label (the
                   Timeline's project chips by Number or Name, View ▾ → Projects);
                   the Editor's Save and Transcribe run in canvas-save.js / canvas-transcribe.js (ActionBar only wires them)
src/lib/           pure logic, no UI, testable without DOM (tags: also tag types and `info`, v3.22.0; tag-details: the
                   Manage tags Details form; tag-scope: block scope of a Person / Project tag (v3.23.0);
                   tag-suggestions, task-markers: ☐ / ☑ → TODO / DONE,
                   tasks: task state and list, retime, move-lines, canvas-page-targets: what the Editor's rotate and
                   🏷 Tags act on, book-types, canvas-save-plan: which pages a save writes and which deletion marks it
                   settles, canvas-text-view: the Editor's text view, delete-lines: Delete line / block and what it
                   asks, deleted-ink: the deleted lines' ink and the `textless` flag, line-kinds: sketch lines' format,
                   box, scan text and placement (v3.24.0), sketch-pick: the reader's Mark sketch pick stroke by stroke (v3.29.0),
                   sketch-search: sketches by tag and label; timeline-tags: the Timeline's tag filter and block scope (v3.25.0, v3.26.0);
                   v4.0.0: dialog-shell (Dialog.svelte's close rules), menu-placement (where a ⋯ menu opens),
                   transcript-menu (the one Transcript ⋯ / Page ⋯), selection-actions (the Editor's one selection
                   menu), edit-history, editor-keys, index-remap, save-summary, canvas-pages, shortcuts (the `?`
                   sheet's one list), settings-sections, settings-results, activity-log, pen-connect, timeline-place,
                   tag-page-groups, viewer/retranscribe (the one Re-transcribe action, with Undo); v4.2.0: date-refs
                   (dates written in a line, resolved against the day it was written; store stores/date-refs.js); v4.3.0: pointed-here
                   (a Timeline day's "Pointed here" rows; store stores/pointed-here.js; v4.8.0 pointed-here-panel: each row's block, task
                   boxes, tags and groups for the column beside the day, UI viewer/PointedHerePanel, switch `pointedPanelOn`); v4.4.0: viewer/date-ink (which
                   strokes of a line carry a date phrase, the reader's date marks; store stores/date-marks.js); v4.6.0:
                   preliminary (PRELIMINARY's To assign list, the one-patch assignment and the project picker; store
                   stores/preliminary.js, UI tags/PreliminaryAssignList + ProjectPicker); v4.7.0: tag-merge (the tag page's
                   Merge into… targets and what it asks), tag-details `detailsSummary` (the page's read-only details, UI
                   tags/TagPageDetails + TagMergeButton); v4.7.1: book-types `inTypeFilter`, tags `isClosedProject` /
                   `withoutClosedProjects`; v5.0.0 (Field Book): theme (the five colors), panel-widths (drag limits),
                   range-picker (the Timeline's one date control), task-strip (Tasks' strip by day written, `waitingFor`
                   days waiting, `withWrittenDays`), feed-tasks (a Timeline entry's tasks), library-facts (what a Library
                   card says, from memory), canvas-labels (page names that fit their sheet), canvas-keep-view (the same
                   ink in view when the Editor's panel opens), left-panel `frameFor` (full width on Timeline / Tasks) and
                   `parseEditorCollapsed`, viewer/feed-lines + feed-columns (a sitting's lines; the feed's widths),
                   viewer/focus-mode, viewer/pages-panel, viewer/portal; v5.1.0: project-label (`projectChipText()`: a
                   project chip's number or name and its tooltip, TagChip `projectLabel`); one line each in
                   docs/ARCHITECTURE.md "Key Libraries")
src/styles/        theme.css (every color, font, radius and shadow as tokens; one `:root[data-theme]` block per
                   background color), fonts.css (bundled Zilla Slab, Public Sans, Overpass Mono; licenses in
                   public/licenses/), editor-bars.css (the Editor's tool row and view bar). components/ui/: TextTabs,
                   Segmented, TextButton, SolidButton, MarginPage / MarginRow (the red margin line), Icon, Resizer
electron/scan-cache.cjs   the scan's records kept in <userData>/scan-cache/ between starts (tested from Vitest)
src/components/dialog/Dialog.svelte   the one dialog shell (v4.0.0): title, ✕, body, footer; Escape (topmost only, never
                   defaultPrevented / IME / busy) and ✕ ask the host to close; the backdrop closes only when not `dirty`.
                   SelectAllBar beside it. settings/SettingsModal.svelte is Settings (sections in lib/settings-sections.js)
src/components/saved-pages/SavedTranscriptEditor.svelte   a saved page's Edit transcript dialog and its write
                   (v3.30.0): the Pages tab's Edit and the Transcripts tab's ✎ Edit beside Re-transcribe
src/lib/storage/   PageDoc layer: local-store (IPC facade), save-page, load-page, load-range, scan, page-changes, graph-export,
                   sketch-graph-send (a tag page sketch's `+`: its strokes to the graph + the renderer block, v4.9.0),
                   convert-task-boxes (one-off conversion of old transcripts), line-match (stroke ↔ MyScript line, v3.21.0)
src/lib/relink.js, relink-plan.js, line-align.js   Relink old pages (v3.21.0, spec Phase B): what is sent, classify,
                   word fixes, guards; the write plan; in-order line alignment shared with the MCP. stores/relink.js runs
                   it (MyScript, cache, save, bulk); electron/relink-cache.cjs keeps runs in <userData>/relink-cache/
src/lib/viewer/    reader helpers: SVG render, page cache, thumbnails, transcript markdown/save, feed loader,
                   transcript-draft.js (the Library Edit's line operations),
                   task-state.js (the one task write path, v3.4.0), sketch-lines.js (the one sketch write path, v3.24.0)
src/components/    grouped by feature (canvas, dialog, header, viewer, dates, books, tags, transcription, ...)
mcp/               stdio MCP server over the data folder (11 read-only tools, PNG via @resvg/resvg-wasm, images capped
                   by pixels; list_tasks takes `person`, v3.23.0; list_sketches and render_page `line`, v3.24.0), imports src/lib unchanged; registered from this
                   checkout's mcp/server.js (mcp/README.md).
                   With SMARTPEN_MCP_WRITES=1 also edit_transcript / undo_transcript_edit, which ask the running app
                   (core/app-client.js) and never write a file (v3.18.0); set_tag_details, a project's details, the same
                   way (v4.11.0). export_sketch (v4.12.0, core/export-svg.js / export-tools.js): sketches as report SVG
                   in mm, resized, written ONLY into SMARTPEN_EXPORT_DIR (never inside the data folder) or returned inline
electron/mcp-endpoint.cjs   main's localhost endpoint for those edits (token, body limit, request ids, 30 s timeout,
                   <userData>/mcp-endpoint.json); mcp-edit-log.cjs their undo log in <userData>/mcp-edits/ (tested from Vitest)
src/lib/mcp-edits.js, stores/mcp-edits.js   the op engine (pure) and the renderer side: guards, Library Edit save, refresh
electron/sheet-store.cjs   sheets on disk, <dataRoot>/sheets/<id>.json (tested from Vitest); src/lib/sheets/ (pure), stores/sheets.js +
                   sheet-ink.js + sheet-hide.js + sheet-move.js + sheet-add.js + sheet-follow.js + sheet-export.js + sheet-actions.js, components/sheets/: the Sheets view (Invariants, "Sheets")
electron/*-sidecar.cjs   pure parse / patch of pages/_tags.json, _retimed.json, _book-types.json, _planners.json for main (tested from Vitest)
electron/task-summary.cjs   the scan's per-page task summary; mirrors lib/tasks.js buildTaskSummary (tested together)
src/lib/print/     Print to PDF (v3.8.0): print-layout.js (sheets, 2-up columns, Auto, ink scale), print-html.js (the
                   self-contained document), print-list.js (cross-notebook print order), print-selection.js (the Editor's
                   selected strokes by page, print-list items printed from memory), print-project.js (v5.1.0: a project
                   tag page's Print…, one item per page with only the project's blocks, by tagScope + strokesInBlocks;
                   option `projectContent` Ink | Text | Whole pages, remembered; Ink stacks one upright band per block,
                   `cutBands`, at one job-wide scale, print-html `bandScale`, no ruling; Text draws a sketch line's own
                   ink in place); stores/print.js holds the session
                   print list (pages and selections) and runs a job, main's print:savePdf renders it with printToPDF; the dialog's preview
                   (v3.9.0) is that same PDF (print:previewPdf) drawn with pdf.js (components/dialog/pdf-sheets.js)
```

Data flow: **pen → `strokes` store → canvas / MyScript → `savePageToFolder()` → PageDoc on disk.**

The right pane is one of four destinations, **Library** (`BookViewer`), **Timeline** (`TimelineFeed`),
**Editor** (`StrokeCanvas`) and **Sheets** (`SheetsView`, Ctrl 4), a view over `viewerMode` + `bookViewMode` (`lib/navigation.js`). Every route between
them goes through `navigateTo()` / `openPageInLibrary()` (`stores/viewer.js`), the one place the unsaved-transcript
prompt is asked: since v3.31.0 the in-app `confirmDiscard()` (`stores/confirm.js`, Keep editing is the default), never
`window.confirm`. Under it a route returns a Promise (`lib/navigation.js` `afterConfirm`), so a caller that reads the
result `await`s it; tests still inject a synchronous `confirm`. Escape, the backdrop and ✕ of an editing dialog ask
the same way once something changed; Cancel closes at once. Back / Forward (v3.13.0, `stores/view-history.js`) records from those stores rather than from each
route and restores them itself (same prompt); a reader page turn calls `replaceNextView()` first. The app opens on the Timeline, and live pen ink switches to the Editor, except ink dated today written on the Timeline, which shows there in the live pen window (Invariants, "Live pen window"). The Library reader opens on Ink + text (v3.15.0). Since v4.0.0 the header reads where (‹ › Library · Timeline · Editor ·
Tasks, `layout/DestinationSwitch.svelte`, text tabs since v5.0.0, Ctrl 1/2/3) · find (search) · do (Unsaved, Save, Print, pen, ⚙).
Since v5.0.0 (Field Book) the Timeline and the Tasks view use the full width, with the left panel only while Search
is open (`lib/left-panel.js` `frameFor`, the one place it is decided; the Days tab is gone), and the Editor's panel is
a rail of three icons, closed until opened, remembered apart from the reading views'. Back /
Forward also restore the Timeline's place (`timelinePlace` rides on Timeline entries, `restoreTimelinePlace`), and the
Library opens a sitting with `openTimelineAt({ day, startTime, book, pageId })`. Reader keys G / + − 0 / E
(`lib/viewer/page-reader.js` `readerKey`), and F for focus mode (v5.0.0: two pages fill the window; P / T / I / 1 add
pages, transcript, details, one page; `lib/viewer/focus-mode.js`; the same reader moved with `viewer/portal.js`, never a
second one, so a draft and its editor hold survive; each launch starts out of it). Tab ids (`'strokes'` (labelled On canvas since v4.0.0),
`'transcription'`, `'saved-pages'`, `'books'`, `'dates'`, `'contents'`) predate the labels, so don't rename them
(`stores/canvas-transcribe.js` calls `setActiveTab('transcription')`). The open page, reading order and grid filters are session-only:
each launch opens the Library on its home. Left panel tabs, Library views, the reader, search and Tasks:
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) "Navigation and the Library".

## Data formats

**In-memory stroke** (canvas format, what pen and canvas code pass around):

```js
{ pageInfo: { section, owner, book, page },   // book is a STRING key in memory, see Book keys
  startTime, endTime,                          // Unix ms
  dotArray: [{ x, y, f, timestamp }] }         // x/y in Ncode units, f = pen force
```

**PageDoc** (on disk, hybrid serializer: shell pretty-printed, one stroke per line):

```jsonc
{
  "version": "2.0",
  "pageInfo": { "section": 3, "owner": 1012, "book": 3017, "page": 42 },   // optional "volume" (omitted when 1)
  "metadata": { "lastUpdated": "…", "totalStrokes": 385, "bounds": { "minX": 0, "maxX": 0, "minY": 0, "maxY": 0 } },
  "transcript": {
    "lastTranscribed": "…",
    "lines": [{ "id": "…", "text": "…", "indentLevel": 0, "parentId": null,
                "checked": null /* null | true (DONE) | false (TODO); the box is not in text */,
                /* "marker": "WAITING" | "CANCELLED"   optional, set by hand: WAITING (v3.4.0) only beside
                   checked: false, CANCELLED (v3.5.0) only beside checked: true */
                "yBounds": { "minY": 1.6, "maxY": 8.6 } },
              /* a sketch line (v3.24.0): */
              { "id": "…", "kind": "sketch", "text": "Floor plan", "indentLevel": 1, "parentId": "…",
                "checked": null, "yBounds": null, "bounds": { "minX": 12.1, "maxX": 48.7, "minY": 60.2, "maxY": 91.0 } }]
  },
  "strokes": [
    { "id": "s1765313505107", "startTime": 0, "endTime": 0, "lineId": "…|null",
      "sketch": true /* omitted when false */, "textless": true /* omitted when false, v3.20.0 */,
      "points": [[6.56, 37.25, 1765313505107, 412]] }
  ]
}
```

- **`kind` / `bounds`** (v3.24.0, spec Phase E; `lib/line-kinds.js`): a transcript line with `kind: "sketch"` stands for a
  drawing: `text` is its label ("Sketch" when none), `bounds` the Ncode box of its linked strokes (recomputed on every
  save), `yBounds` always null, `checked` always null, no `marker`. Its strokes link to it by `lineId`, so they are never
  sent to MyScript. Any other `kind` is read the same way (E.7): shown, kept, never matched, never edited as text. An
  older build shows the label as plain text. Copy a line with `kindFields()` (as `markerField()` for markers).
- **Scan `sketches`** (v3.24.0): each record has `sketches: [{ id, label, lineIndex }]` (sketch lines, at most 20,
  label clipped to 80), built in main by `electron/task-summary.cjs` `buildSketchSummary()`, mirroring
  `lib/line-kinds.js` (change both). `transcriptionText` writes a sketch line as `[sketch] label` (`lineScanText`, same
  mirror), so word search finds labels and block scope from text equals scope from lines.
- The stroke flag **`sketch: true`** is labelled **Pressure ink** in the UI since v3.24.0 (spec E.9); the stored name stays.
- **`textless: true`** (v3.20.0, "Not text") marks ink left out of transcripts on purpose: never sent to MyScript,
  never matched to a line, always `lineId: null`. Written only when true, like `sketch`; older builds ignore it.
- **Point tuples are variable length:** `[x, y]`, `[x, y, ts]` or `[x, y, ts|null, force]`. Force is written for
  *every* stroke, not only sketches, because flagging happens long after capture. Older, shorter tuples
  read back fine and render at a constant `flatWidth`.
- **`_tags.json` `info`** (v3.22.0, spec Phase C; the version stays 1): `{ "<tag>": record }`, no entry = no details.
  The type is **project** by the pattern alone (job `####-###`, proposal `P####-###`; never stored, never changed),
  **person** when the record says `"type": "person"` (the only type stored), else **topic**. A record holds, per type:
  every type `aliases` (strings, case kept, exact duplicates dropped) and `note`; person `type`, `label` (display
  name, case kept) and `company`; topic `label`; project `name`, `client`, `active` (boolean) and, on a proposal, `job`
  (the job number it became). Keys stay normalized tags (`tom`); capitals live only in `label` and `aliases`.
  `lib/tags.js` `normalizeTagInfo()` owns it (drops other fields, a label equal to the key, a type on a project).
  The placeholder `preliminary` (v4.6.0) is a project whose record keeps only `aliases` and `note`.
- **`_tags.json` `blocks`** (v3.23.0, spec Phase D; the version stays 1): hand corrections to block scope,
  `{ "<bookKey>/<pageId>": { "<tag>": { "add": [lineId], "remove": [lineId] } } }`. *add* makes a line a root of the
  tag although its name isn't written there, *remove* drops a root that matched by accident; an id is in one list at
  most (an id in both stays an add). Every tag type has block scope (topics since v3.26.0). Ids no longer on the page are
  ignored, never cleaned. `lib/tags.js` owns it (`normalizeBlocksMap`, `withBlockRoot`, `withoutBlockRoot`, …).
- **`transcriptionText`** (scan records): two spaces per indent level, then the line's text without its own leading
  spaces (v3.23.0), so it reads back at the stored indent. Built by main `buildTranscriptionText` and its mirror
  `lib/tag-scope.js` `buildTranscriptionText()` (the record refresh and the MCP use it); change both.
- **Task summary `lineIndex`** (v4.2.0): each scan `tasks` entry's position in `transcript.lines`, in both builders, so a
  task finds its line's date refs.
- **Task summary `heads`** (v3.23.0): each scan `tasks` entry also has `heads: [{ id, text }]`, the task's ancestor
  lines by indent (earlier lines with text and a smaller indent that no line in between closed), the nearest 3,
  outermost first, each text clipped to 80. Built in both `lib/tasks.js` and `electron/task-summary.cjs`.
- `PAGE_DOC_VERSION` stays `"2.0"`. `validatePageDoc()` rejects anything else, so changes must be
  backward-compatible additions.
- `marker` is written only as `"WAITING"` beside `checked: false` (v3.4.0) or `"CANCELLED"` beside `checked: true`
  (v3.5.0), and is absent otherwise, so older code reads a WAITING line as TODO and a CANCELLED line as DONE (closed,
  never open). Anything that copies a transcript line carries it with `lib/tasks.js` `markerField()`. The UI offers
  TODO, DONE, WAITING and CANCELLED only (never DOING / NOW / LATER), and WAITING / CANCELLED are never read from text.
- Letter-suffixed pages (`P151b.json`) are real: the integer `pageInfo.page` is the NCode page, the suffix is the
  user's variant label and is preserved.
- Sidecar files in `pages/`: `_aliases.json` (book names, keyed by book key), `_volumes.json` (active volume per
  NCode book; both: missing or corrupt = empty, and a corrupt one is copied to `.corrupt-<ms>` before the next write
  replaces it, `page-store.cjs` `readSidecarJson`), `_timeline.json` (per-page capture-day histograms and `linked`, transcript linked to ink: `electron/ink-trust.cjs`
  mirrors `lib/viewer/ink-text.js` `isTrustworthyTranscript()`, change both; it drives the Library Contents' orange
  "to relink" dots; a pure cache, safe to delete; after a save only the written pages are refreshed, `refreshAfterSave(pages)` →
  `electron/timeline-pages.cjs`, v4.0.2, so a writer that skips `refreshAfterSave` leaves stale dates until the next full pass;
  v4.2.0 `lineDays`, `electron/line-days.cjs`: per transcript line the index into the entry's SORTED day keys of its earliest
  linked stroke, else null, `TIMELINE_VERSION` 4), `_orientation.json`
  (display rotation per page, `"<bookKey>/<pageId>": 90|180|270`, portrait by absence; missing or corrupt = all portrait),
  `_tags.json` (page tags and dismissed suggestions, `{ version: 1, pages: { "<bookKey>/<pageId>": [tags] }, dismissed:
  {...}, info: {...} }`, untagged by absence; missing or corrupt = no tags, and a corrupt file is replaced only by the next tag change;
  `info` (v3.22.0) is each tag's type and details keyed by the normalized tag, below),
  `_retimed.json` (v3.6.0, pen ids retimed away, `{ version: 1, pages: { "<ncodeBook>/<page>": { "s<penId>": "s<idNow>" } } }`,
  keyed by the PHYSICAL page, not the book key; offline import drops pen strokes listed here. Not a cache: deleting it
  lets a pen re-import bring retimed strokes back at their old times).
  `_book-types.json` (v3.15.0, notebook types, `{ version: 1, books: { "<bookKey>": "Work" } }`; a volume without one
  takes volume 1's; untyped by absence; missing or corrupt = no types). Display metadata like tags: set at once through
  `stores/book-types.js` `setNotebookType()`, never in a PageDoc. The type filter (`bookTypeFilter`, localStorage) is one
  store read by the Library home, Contents and `timelineIndexFiltered`; `lib/book-types.js` has the rules.
  Since v4.7.1 every list on a tag page (Tasks, Blocks, Sketches, Mentioned, not tagged, Pages, the count, Print…) and
  the Untagged view read only the notebooks it keeps, through `inTypeFilter()` (anything with a `book` key); the heading
  says "N pages hidden" with Show all. The Tags sidebar counts the same way (`pageTagsInTypeFilter()`). Tasks too
  (v4.13.0): the Tasks view, its chips, the header badge and the Library card read `stores/tasks.js` `visibleTaskRows`
  (`taskRows` stays whole for lookups); its notice's Show all tasks lifts the filter for tasks only, until the filter changes. Not filtered on
  purpose: PRELIMINARY's To assign list, the tag manager and the type-ahead.

## Invariants

Breaking these loses data or quietly produces wrong results. The reasoning and history behind each is in
[docs/CHANGELOG.md](docs/CHANGELOG.md).

### Storage and saves

- **Append-only.** `savePageToFolder()` starts from the PageDoc on disk, appends new strokes deduped by id
  (`s{startTime}`), and applies only *explicit* deletions (`pending-changes.js` → `getDeletedStrokeIdsForPage()`).
  Missing from the canvas never means deleted on disk, which is why partial loads (date ranges, unloaded pages)
  are safe to save from.
- **One id per stroke per page.** The save's append loop adds each landed id to `existingIds`, so two new strokes
  with one start time never share an id: an exact copy is dropped, different ink lands 1 ms later
  (`lib/storage/duplicate-strokes.js`). Pages that already have shared ids are counted by main's timeline pass
  (`duplicateStrokes`) and cleaned from Settings → Maintenance → Clean up duplicate strokes… (preview first).
- **One geometry exception.** Stored `points` are rewritten only when the canvas stroke carries the in-memory
  `pointsEdited` marker, which only `removeStrokePoints()` and `snapStrokePoints()` set. Never gate it on "canvas has
  fewer points than disk". An edit must keep `startTime`/`endTime` (so the id), each surviving point's force, and the
  sketch flag, and may never leave fewer than 2 points. A snap keeps the count, so the dirty diff reads the marker
  too (`computePendingChangesMap`) and the save dialog compares coordinates (`page-changes.js` `isPointEdited`).
- **In-memory markers never reach disk** (`pointsEdited`, `movedFrom`, `textlessFrom`): `strokeToStored()` builds from a fixed
  key list. Keep it that way. `textless` is on that list on purpose: it is a stored field.
- **One write path.** Every PageDoc write goes through `local-store.js` `savePage()`, atomic (random `.tmp` + fsync +
  rename) in main (`electron/page-store.cjs` `writeFileAtomic`, one write per path at a time). The renderer never touches
  `fs`; `requireBookKey()`/`requirePageId()` (page-store.cjs) keep paths inside the data root.
- **Scans are metadata-only.** After a save `refreshAfterSave(pages)` re-reads only those pages' records
  (`scan.js` `refreshScanPages`, main's `listNamedPages`, v4.0.2); the full scan is startup, Rescan and a folder change
  (since v5.0.0 only Rescan re-reads unchanged files; the others take them from the scan cache, below).
  `savedPages` records hold summary fields, never strokes; load strokes lazily via
  `getPage()` / `viewer/page-cache.js`. Thumbnails go through `viewer/thumbs.js`, never the page cache (a screen
  of them would evict the reader's spread), and only when on screen. `onDiskStrokeIds` (canvas pages only) holds scalar-sized records, so keep
  any new field as small.
- **Transcript merge:** existing lines keep their order; new lines are sorted among themselves and appended;
  `checked` survives when text matches; dangling `lineId`s are scrubbed. A result confirmed in the Editor's Edit
  Transcription dialog (`editorBaseIds` on the page transcription) is the whole transcript instead: saved lines are
  updated in place by id, dropped ones removed (`applyEditorLines`). `save-page.js` `planTranscript()` decides both,
  and the save dialog (`page-changes.js`) asks it too, so never compare transcript text there. A saved page's
  transcription is cleared from `pageTranscriptions` (otherwise it stays "changed" and pending in Review).
- **Only ink a run sent is linked to its lines** (`planTranscript` `matchable`, when the run has `transcribedStrokeIds`):
  the match is by Y alone, so an underline left out or a word added since would read as transcribed. After a save the
  canvas copies take the written links (`links` → `applySavedDeletedInk`), or the next Transcribe would re-send them.
- **"Already saved" means same text in the same PLACE** (`line-match.js` `samePlaceTest`, used by the save, the save
  dialog and the Edit transcript dialog, `editorLinesForRun`): the saved line's linked ink against the new line in
  Ncode. Never compare two batches' `yBounds`: each is millimetres from its own batch's top, and "Action items"
  heading two batches was dropped. Boxes are compared only for a saved line with no linked ink.
- **Re-transcribing a saved page** (v3.17.0, `stores/transcript-reset.js`; the button is **Re-transcribe…** since v3.32.0, the code says reset): Reset unlinks a loaded page's strokes in
  memory and marks its next transcription `replace`; that save drops the old lines, relinks every stroke of the page
  from the new run (left-out ink, such as a drawing, ends up unlinked) and carries task state by text
  (`carryTaskState`). Every Re-transcribe entry (reader Transcript ⋯, Pages cards, Review card, Transcripts tab) goes through
  `lib/viewer/retranscribe.js` `retranscribePage()`, whose toast offers Undo (`undoResetPageTranscript`, v4.0.0). Reset is refused while only part of the page is loaded, and on a letter-suffixed page
  (`RESET_SUFFIXED`, v3.31.0: the canvas can't tell P151b's ink from P151's). A null in-memory link never clears a
  stored one, so a Reset that is never transcribed and saved changes nothing on disk.
- **One undo stack for save-later edits** (v4.0.0): delete marks, Pressure ink, Not text, Set time, volume moves,
  point deletes / snaps, copies (Duplicate, deleting copies) and Decorative (a selection-only entry) go through `stores/edit-history.js` `recordEdit()` (pure part `lib/edit-history.js`, 50 steps,
  Ctrl Z / Ctrl Y). An entry records each changed stroke's differing keys (absent keys too, so `retimedFrom`,
  `movedFrom`, `pointsEdited`, `textlessFrom` come back exactly) and finds strokes by book / page / startTime, never by
  position; if any recorded value changed since (a save, Transcribe, a page write), the entry is refused and dropped.
  A save drops only the entries touching pages it wrote (`afterCanvasSave` → `dropEntriesForPages`; a volume move names
  both pages) and Close all pages clears it. Copies and selection entries save nothing (`savesNothing`): their undo
  never marks the canvas unsaved. **The amber dot after undo**: when the unsaved flag is cleared the stack notes its
  clean point; any `markUnsavedChanges()` not made by the stack (`unsavedMarkCount()` moved between its steps), a save,
  a dropped entry or the 50-step cap forgets it, so an undo / redo that lands exactly on it clears the flag
  (`atCleanPoint`), never while a page transcription or a re-transcribe reset is pending. Anything new that makes
  unsaved state must call `markUnsavedChanges()` (a MyScript run does since the v4.0.0 review fix; throwing one away
  goes through `discardPageTranscription()`, which clears the dot only when nothing else is unsaved), or this would
  clear the dot over it. Saved-now actions (tags, rotate, Make sketch, Relink)
  never go on it; they carry the ⤓ mark. A new save-later edit must be recorded or it can't be undone. A save settles only the marks on pages it wrote
  (`lib/canvas-save-plan.js` `settledDeletionIndices`); marks on unticked or failed pages stay marked.
- **The data / graph folder box is a draft** (v3.31.0, `lib/folder-draft.js`): the store changes only on Enter, Use or
  Browse, after the folder answers, then `resetForDataFolder()`. Never bind an input straight to `dataRoot`.
- Settings and display prefs → localStorage. Where you are in the Library (open page, reading order, grid filters,
  `libraryView`) is session-only on purpose. Stroke and transcript data → PageDoc only. Read localStorage through
  `lib/safe-storage.js` (or your own try/catch): a corrupt value read at module load must never stop the app starting.
- **The reading views hold copies** (scan records, the reader's page cache, thumbnail SVGs, the capture-date index).
  Anything that writes PageDocs outside the Library reader calls `refreshAfterSave(pages)` afterwards, and a data-folder
  change calls `resetForDataFolder()` (`lib/storage/refresh.js`); otherwise they show stale data until Rescan. Since
  v3.18.0 `refreshAfterSave` also signals `lastPageWrite`, so an open reader page reads its page again.

### Claude's transcript edits (v3.18.0, docs/MCP-WRITE-SPEC.md)

- **The MCP never writes a page.** `edit_transcript` posts to the running app's endpoint (`electron/mcp-endpoint.cjs`,
  main checks only the token and the shape) and `stores/mcp-edits.js` saves through `saveTranscriptLines(…, { base })`,
  then `refreshAfterSave()`. Opt-in in both places: `SMARTPEN_MCP_WRITES=1` registers the tools, and the app runs the
  endpoint only while Settings → Data folder → "Allow Claude to edit transcripts" (`allowClaudeEdits`) is on.
- **Refused, dry runs too** (`lib/mcp-edits.js` `editRefusal`): another data folder than the MCP's; a Library draft;
  **any transcript editor open on the page** (`transcriptEditorHold()` in `stores/viewer.js`: a clean Edit still saves
  its old lines back, so `isViewerPageDirty` is not enough; a new editor on a saved transcript must take a hold); a
  pending Editor transcription; a re-transcribe reset.
- `#n` plus `expect`; every number means the transcript before the call (resolved to ids first). All-or-nothing.
  Applying needs the dry run's `revision` (`metadata.lastUpdated`). Untouched lines are compared field by field
  (`untouchedChanged`) before and after the save.
- **Never ink or task state**: inserted lines get no `lineId`s; no WAITING / CANCELLED / DOING / NOW / LATER as a
  leading word; a deleted task needs `task_ok`. Task state stays with `setTaskState()`.
- **Undo log in `<userData>/mcp-edits/`, never the data folder**: appended before the save, dropped if it fails,
  stamped with the revision written; undo restores verbatim through `savePage()` only at that revision.

### Page tags (v3.1.0)

- **Tags are display metadata in `_tags.json`; never write them into a PageDoc.** A tag change is written at once
  (`stores/tags.js`, optimistic, per-page rollback): never `markUnsavedChanges()`, never `savePageToFolder()`, no
  `refreshAfterSave()` (every view reads the store). Main applies per-page patches inside one lock
  (`storage:patchTags`, `electron/tags-sidecar.cjs`); the format and every edit belong to `lib/tags.js`.
- **Tags are keyed by page key** (`tagKey()` = the orientation key), so a volume move must carry them:
  `finalizePageMoves().emptied` → `carryTagsForMoves()` (whole-page moves only, never onto a page that has tags).
  A page's rotation follows its moved strokes too (`stores/orientation.js` `carryRotationsForMoves()`, rule
  `lib/page-orientation.js` `planRotationCarry()`; a partial move onto a new page as well), never onto a page with ink or
  a rotation of its own. Until Save the Editor reads `stores/canvas-orientations.js`, not `pageOrientations`.
- **Suggestions are never stored**, only dismissals; they are computed from stored transcript text
  (`record.transcriptionText`, so no page read) and never applied without a click.
- **Every page-tag change is undoable where it is made** (v3.31.0): `commit(…, label, { toast: true })` sets `tagUndo`
  and shows the label in the shared toast with Undo / Ctrl Z (the toast undoes only while its change is still
  `tagUndo`). Labels come from `lib/tag-change.js` and count only pages that changed; a removed tag names the block
  corrections it takes. The tag manager's own changes keep their bar in Manage tags.

### Tag types and details (v3.22.0, docs/TRANSCRIPT-STRUCTURE-SPEC.md Phase C)

- **`info` lives in `_tags.json`, never in a PageDoc**, and goes through the same `storage:patchTags` and the same lock:
  a patch's `info: { tag: record | null }` is applied in the same read-merge-write as its page lists. Main checks only
  the shape (`tags-sidecar.cjs` `checkInfo`: plain fields, `type` only `"person"` and never on a project number); the
  renderer owns the fields. A patch without `info` leaves the section untouched, so a 3.21 build writing tags keeps it.
- **One write for a tag manager change**: rename, merge and delete carry or drop `info` in the same patch as the pages
  (`renameTagInfo`: a rename moves the record; a merge keeps the target's fields and adds the source's display name,
  aliases and, for a person, its key as aliases; `deleteTagInfo`). A rename is a merge whenever the target is on a page
  **or has info of its own** (`renameIsMerge`, one rule for the store's label and the manager's confirm). `stores/tags.js` `commit()` diffs pages, dismissals and info together, applies them
  optimistically, rolls back per page and per tag (`rollbackInfoPatch`, only where nothing changed since), and Undo
  restores info too.
- **Three types only; a project is never stored.** `tagTypeOf()` reads the pattern first, so a stored type on a
  project number is ignored, and `withTagType()` never makes a keyword a project. Read a tag's type, label and names
  only through `tagTypeOf()` / `tagLabel()` / `tagNames()`; chips (`TagChip`, which reads `tagInfo` itself) show the
  label in the type's colour.
- Nothing is typed without a click: "Add as Person" in the tag input, or Manage tags → Details. No MCP tool sets a type.
  **Claude's `set_tag_details`** (v4.11.0, docs/MCP-WRITE-SPEC.md "Project details") writes only a project number's
  details (name, client, active, job, aliases, note), only for a number already tagged in the app, never PRELIMINARY,
  through `setTagInfo()` with the toast's Undo (`stores/mcp-tag-details.js`, plan `lib/mcp-tag-details.js`), and only
  while Settings → Claude → "Allow Claude to fill in project details" (`allowClaudeProjectDetails`) is on.
  **"Add as Person" is one write**: TagInput hands its host `onAdd(tag, typeAs)` and every host passes `{ typeAs }` to
  `setPageTagList()` / `addTagToPages()`, which put the page list and the person in one patch (never a separate
  `setTagType()` call).
- A tag removed from its last page by hand keeps its `info`; Manage tags lists such tags with 0 pages
  (`withInfoOnlyTags`) so they can be edited, renamed or deleted.
- `collapsedTagGroups` holds type ids (`project`, `person`, `topic`); `parseCollapsedGroups()` reads the old
  `projects` / `keywords` as Projects / Topics.
- **Details and Merge on the tag's own page** (v4.7.0): `TagPageDetails` shows the record and opens the Manage tags form
  in place (`TagDetails` `bare`); one form, one write path (`setTagInfo`). Merge into… (`TagMergeButton`, `lib/tag-merge.js`
  `mergeTargetGroups`) uses the same rename-is-merge rule and one patch as the manager; never into itself or PRELIMINARY.
- **Closed projects** (v4.7.1, `isClosedProject()`: details say Active: No) are left out of the Tags sidebar unless
  Show closed is on (`showClosedProjects`, localStorage `smartpen-tags-show-closed`, off at first). Active, Not set,
  PRELIMINARY, people and topics always show, and the open tag stays listed. Since v4.8.1 the Timeline filter's Tags
  column (`TagFilterColumn`) follows the same preference with its own Show closed toggle; a ticked tag always stays.

### PRELIMINARY, the placeholder project (v4.6.0, docs/PRELIMINARY-TAG-PLAN.html)

- **One built-in tag, `preliminary`, of type Project, always shown as PRELIMINARY** (`lib/tags.js`
  `PLACEHOLDER_PROJECT`, `isPlaceholderProject()`, `isProjectLike()`): a dashed amber chip, sorted after the numbers.
  `isProjectTag()` stays pattern-only, so number parsing, `projectKind` and number suggestions never see it. Its type
  can't be set, it can't be renamed or merged, and no tag can be renamed or merged into it (`renameRefused`, checked
  in the lib edits and the store). Its `info` keeps only `aliases` and `note`.
- **A root is PRELIMINARY in capitals**, whole word, case-sensitive, or an alias as written (`tag-scope.js`
  `rootMatcher`): "preliminary options" in prose is never a root. Capitals in the ink suggest the tag (`suggestPageTags`
  = numbers + `suggestPlaceholder`); never applied without a click.
- **A block is assigned only by hand, from the tag's page** (D3): every block still in its scope is To assign
  (`lib/preliminary.js` `preliminaryEntriesOf`, store `stores/preliminary.js`; an untranscribed tagged page is one
  whole-page entry). A number written in the block or tagged on the page only puts it first in the picker
  (`projectChoices`: Suggested, Active, All; a typed well-formed number is offered as new; nothing else).
- **Assigning is ONE `_tags.json` patch with Undo** (`stores/tags.js` `assignPreliminary()` → `assignPlan()` →
  `commit(…, { toast: true })`): the number on the page, the root line made the number's root (`blocks` add; skipped
  when the number is already on the page with no root, so it isn't narrowed to one block), and the line out of
  PRELIMINARY (`blocks` remove). **The page's last block takes PRELIMINARY off the page** and dismisses it there (a tag
  with no roots would cover the whole page); a whole-page entry adds the number and removes PRELIMINARY. No history is
  kept. The root line's id is read from the page at the click (`getPage`, as `openScopeLine`); a line that no longer
  matches is refused with "The page changed. Try again." Never a PageDoc write.
- **Tasks** (`lib/tasks.js` `buildTaskRows`): PRELIMINARY is in a row's `projects`, LAST, so a task in its block gets
  it (nearest root) and it is never the fallback when a number is on the page. The MCP reads it (`list_tags`
  `placeholder: true`); no tool assigns a block.

### Block scope and people (v3.23.0, docs/TRANSCRIPT-STRUCTURE-SPEC.md Phase D)

- **A tag covers blocks, never by text alone.** `lib/tag-scope.js` is the one rule: roots are lines naming the tag (a
  project by `findProjectNumbers()`; a person by display name or alias, whole word, **case-sensitive** (decision 4),
  possessive allowed; no display name = the key capitalised; a topic (v3.26.0) by key, display name or alias, whole
  word, **any case**, plural allowed), a block is a root and every following deeper line, a
  nested root covers only itself and its children, and no root = the whole page (since v4.10.0 a whole-page entry on the tag's page lists every line, `blocksOf()`; never a per-tag exception. Its Ink view draws a block's strokes by `lib/timeline-tags.js` `blockInk()` → `strokesInBlocks()`, the Timeline tag filter's rule; never give it its own). Scope is computed only for tags ON the
  page; a name in text never puts a page under a person (decision 5): "Mentioned, not tagged" and "Tag this block…"
  tag a page only from a click.
- **`blocks` lives in `_tags.json`, never in a PageDoc**, in the same `storage:patchTags` and lock as pages and info
  (`tags-sidecar.cjs` `checkBlocksPage`: page keys by main's guards, normalized tags, `add` / `remove` string ids, nothing
  else; a bad entry rejects the whole patch; a patch without `blocks` leaves the section as it was). `stores/tags.js`
  `commit()` diffs it with pages, dismissals and info, applies it optimistically and rolls back per page
  (`rollbackBlocksPatch`); Undo restores it. Rename / merge move a tag's entries (`renameTagBlocks`, lists joined on a
  merge), delete drops them (`deleteTagBlocks`), and a volume move carries them with the page (`planTagCarry`), each in
  the same write as the pages. **A tag leaving a page drops its corrections there** (chip ×, `setPageTagList`,
  `removeTagFromPages`): `commit()` applies `dropBlocksForUntagged` to every change, in the same patch, and such a removal
  is undoable (`tagUndo`) so Undo brings both back. **Tag this block… is one write** (`tagBlock()`: the page's tag, a new person's type and
  the root together).
- **No page reads for scope.** The Person page, the Tasks view and the strip read scope from the scan records'
  `transcriptionText` (`linesFromText()`; it must give the same scope as the lines, tested). Hand corrections need line
  ids, so `stores/tag-scope.js` `scopeLines` reads ONLY the pages that have a `blocks` entry, with `getPage()` (never
  the reader's page cache), keeps `{ id, text, indentLevel }`, and reads again when the record's `lastUpdated` changes.
  Opening a block reads its page for the line id (`openScopeLine`).
- **People on tasks** come from block scope: `buildTaskRows()` `people` = Person tags on the page whose scope holds the
  task (its text, a `heads` text, an added root among its heads, or the whole page). `heads` is in BOTH summary
  builders (change both; `task-summary.test.js` runs them over one fixture). A task's `project` is unchanged.
- **A task's project (v4.0.1)** is `tasks.js` `projectOfTask()`: the page project tag whose block root is nearest in the task's
  line and `heads` (a root = number or alias in the text, or a hand add, not a hand remove); else the text `projectHint` when
  it is a page tag, else `pageProjectFallback()`: a project whose number is written nowhere on the page (it covers the page), else
  the page's only project tag unless the task sits under a line naming a person on the page, else none. Never just the first
  of several. `projectHint` never takes a number from a non-ancestor line (both mirrors).
  `rootMatcher()` for a project includes its `info` aliases, and merging a detail-less project keeps its number as an alias.
- **Ticks only through `changeTask()`**: a tag page's Tasks panel rows are `TaskRow`s, so task state still has one write
  path; nothing in Phase D writes a PageDoc.
- **One Tasks panel, one rule** (v3.31.0): every tag page picks its tasks by block scope (`lib/tasks.js`
  `tagTaskRows`, the Blocks list's rule) plus, for a project, its hint rows. **"Open" means TODO + WAITING** wherever it
  is said (`openTasks()`: the header badge, the card, the panel); the chips read TODO / WAITING / DONE / CANCELLED and
  their ids stay `open` / `waiting` / `done` / `cancelled` (`open` is the TODO count).

### Deleted lines and Not text (v3.20.0, docs/TRANSCRIPT-STRUCTURE-SPEC.md Phase A)

- **No stroke is ever deleted by deleting a line.** Its ink is unlinked and, with the ink choice's default
  **Not text**, flagged `textless`; with *Transcribe again* only unlinked. The Edit transcript dialog reports
  its deletes on its result (`deletedLineIds`, `deletedLines` for lines of an unsaved run, `deletedInk`);
  `planTranscript()` returns `textlessIds` and the save applies them beside `lineIdAssignments` in the same write.
  Library Edit and the Pages tab's Edit structure go through `lib/deleted-ink.js` `relinkAfterEdit()`. Only lines the
  user deleted count: a Reset's replaced lines and merged-away lines never become Not text. A line left empty in the
  dialog is a Delete at Confirm (`emptiedLines`: task confirm, ink choice), never a silent drop. A deleted line of an
  unsaved run owns only strokes that were in its batch (the in-memory `transcribedStrokeIds`, never on disk; the match
  is by Y alone); with the batch unknown its ink is only unlinked, never flagged.
- **A textless stroke is in no line.** The save drops a link on any textless stroke (a stale canvas link
  included), leaves textless strokes out of new-line matching (Reset's replace too), and Transcribe never sends them
  (`groupStrokesForTranscription`, `getUntranscribedStrokes`).
- **Three-way on the canvas.** A loaded stroke has `textless: true` only when stored so; Mark as Not text / Clear Not text (v3.32.0 labels; the code's `textlessFrom` calls them leave out / include)
  (`stores/textless.js` `setStrokesTextless`) set `true` / `false`. Only an explicit `true` / `false` is synced by the
  save and counted as a **modification**, in both `pendingChanges` and `computePageChangesFolder()` (change both). A
  stroke without the key has no say, so a page loaded before Library Edit flagged its ink can't clear the flag.
- After a save, `applySavedDeletedInk()` brings the canvas copies in line with the disk (not an unsaved edit), and
  `clearTextlessMarkers()` spends the `textlessFrom` links Mark as Not text keeps so a Clear Not text before the save restores
  the link. Library Edit and the Pages tab call `syncCanvasAfterPageWrite()` after their direct writes (the deleted
  lines' ink and the on-disk state index of a page also on the canvas).
- **A canvas link never replaces a live disk link with a dead one.** The save syncs a canvas `lineId` only if it is a
  line of the transcript written; otherwise the disk's link stands (`diskLinkBeforeSync`).
- **Claude's edits never set it.** `saveTranscriptLines()` flags only when passed `deletedInk: 'textless'` (Library
  Edit's choice); `edit_transcript` passes nothing, so its deletes only unlink.

### Relink (v3.21.0, docs/TRANSCRIPT-STRUCTURE-SPEC.md Phase B)

- **Relink keeps the transcript; Reset replaces it.** `planTranscript(…, { relink })` (`lib/relink-plan.js`) writes
  only linked lines' `yBounds`, the sent strokes' `lineId`, `lastTranscribed` and `lastUpdated`, plus the word fixes
  the review took and lines from "Add as new line" (v3.30.0: each with the text the review typed, an indent it set,
  and several leftover readings merged into one; `add: [{ ms: [j…], text, indent? }]`, bare indices still read). Never
  an existing line's id, other text, order, indent, `parentId`, `checked`, `marker` or kind lines, so no task state is
  carried. No stroke is deleted; leftover ink is unlinked or, by choice,
  flagged Not text in the same write. One write path: `savePageToFolder({ relink })`, then `refreshAfterSave()`.
- **A relink must link at least one line** (`noLinks` in the save, `NO_LINKS` in `saveRelink`, Save disabled in the
  dialog): bumping `lastTranscribed` with nothing linked would make the page read as trustworthy with all its ink
  unlinked. A text line left unlinked is written with `yBounds: null` (its pre-fix ones were never re-measured and
  would look like a position on a trustworthy page; null was already a valid stored value).
- **Never sent, never relinked**: textless strokes and strokes linked to a line with any `kind` (`relinkSendStrokes`;
  `planRelink` skips a kind line's strokes).
- **Decorative ink is held back** (`holdBackDecorative`, Deselect Decorative's detector on the turned copies; never a
  task box): recorded as the run's `heldBack`, and the save always unlinks it (Not text too, unless the review
  unticks it). A held-back stroke never keeps an old link. A cache entry without `heldBack` is invalid.
- **Relink selection** (the Editor's selection ⋯) sends one page's selected strokes, uncached; refused over several
  pages or with unsaved changes on the page. Ink not sent is unlinked when the page was untrustworthy before the save
  and keeps its links when it was trustworthy (`planRelink` `trusted`, decided by the save from the disk), so a
  table can be relinked a column at a time. Kind lines are never aligned
  (`textLines`) and their ink is never sent. The review's ink left over offers **Make sketch** (v3.24.0): every row
  marked so becomes ONE sketch line, labelled "Sketch", placed by y, in Relink's own write.
- **Moved lines keep their place.** A line stored out of place pairs with its reading elsewhere (`movedPairs`) as a
  confirm row marked `moved`; linking it writes only `yBounds` and ink. A page with one is never saved by the bulk run
  without review. A line merged by hand takes several consecutive MyScript lines (`alignLinesJoined`, union of
  their bounds); "Add to #N" gives leftover ink to any stored text line (v3.28.0: suggested by shared words
  nearby, `joinSuggestion`; any other picked from the row's menu; a no-ink line that takes it becomes linked).
  Neither changes text unless a word fix is taken: the review's rows are `reviewRows(model, decisions)` (a line's
  reading and fixes include its added ink), and `buildRelinkSpec` reads the same rows, so fixes index them. A page already linked
  is relinked only through the reader's ⋯ → Relink again… after a confirm (`relinkRefusal(…, { again })`).
- **Guards** (`relinkRefusal`): the same four flags as `editRefusal`, read by one function, `stores/page-guards.js`
  `pageGuardState()` (change both refusals together); since v4.0.0 it also returns `name` (the page name) for UI refusals, while `label` stays the raw
  `B388/P12` the MCP's `editRefusal` prints, plus a trustworthy page, no text lines, no ink to send. The
  dialog takes a `transcriptEditorHold()` while reviewing. The save re-checks the revision: a page written since its
  MyScript run is refused (`stale`) and sent again.
- **The review's ink preview shows what the save will do** (v3.27.0): hovering a row, a count or the held-back
  line lights strokes in the dialog's `PageInk`, from `lib/relink-plan.js` `relinkInk()`, which shares
  `relinkCandidates` and `storage/line-match.js` `bestLineOfStrokes` / `strokesInTranscriptionFrame` with `planRelink`
  and the save. Never give the preview its own matching rule.
- **The cache lives in `<userData>/relink-cache/<bookKey>/<pageId>.json`, never in the data folder**, keyed by the
  page's `metadata.lastUpdated` (`cachedRunValid`); dropped after a save. No MyScript request without a click (the
  dialog's Send, or the bulk Run).
- A page also loaded in the Editor takes the written links and flags on its canvas copy, and the on-disk index
  follows, through Phase A's `syncCanvasAfterPageWrite(book, page, { strokes, textlessIds, links })`
  (`stores/textless.js`); otherwise the Editor's next save would put the old links back, or a Not text flag would read
  as unsaved. The canvas keys strokes by the integer NCode page, so a **letter-suffixed page is refused while its page
  number is on the canvas** (`suffixOnCanvas`).

### Sketch lines (v3.24.0, docs/TRANSCRIPT-STRUCTURE-SPEC.md Phase E)

- **One write path: `lib/viewer/sketch-lines.js` `saveSketchLine()`** (make, rename, add / remove strokes, remove).
  Immediate, like a task tick: reads the page, changes one line and the given strokes' `lineId` (disk ids), recomputes
  `bounds`, bumps `metadata.lastUpdated` — **never `transcript.lastTranscribed`** (a sketch is no MyScript match) —
  `savePage()`, then `syncCanvasAfterPageWrite(book, page, { strokes, links, sketchIds, textlessCleared })` (the
  Editor's copy takes the links so Transcribe skips the ink and nothing reads as unsaved), then `refreshAfterSave()`.
  Refused under Relink's guards (`pageGuardState`: a Library draft, any transcript editor open, a pending Editor
  transcription, a Reset) and `suffixOnCanvas`; re-checked after the read. The only other writer of a new sketch line
  is Relink's Make sketch, inside Relink's own `savePageToFolder({ relink })`.
- **No stroke is ever deleted, no point moved.** **Removing a sketch never leaves its drawing to be re-sent**: Remove
  sketch (`docWithSketch` `remove`, `ink`) and deleting a sketch row in Edit transcript or Library Edit give its
  ink the same choice as a deleted line: **Not text** by default (`textless: true`, `lineId: null`; the Editor's copy
  takes the flag through `syncCanvasAfterPageWrite` `textlessIds`, nothing reads as unsaved), or Transcribe again
  (only unlinked). Remove strokes… only unlinks (the strokes may go elsewhere). A stroke taken into a sketch loses
  `textless` (a textless stroke is in no line). Pressure ink (`sketch: true`) only from Make sketch's checkbox (off by
  default). Strokes marked for deletion (`deletedIndices`) are never taken (`sketchTargets`).
- **Make sketch never takes a text line's ink silently**: the reader's box (`boxPick`) and the Editor's selection
  (`selectionPick`, MakeSketchDialog) offer strokes already in a text line or another sketch per line, with the warning
  "N strokes are in line #N …", left there unless the user picks Take into sketch (or, in the reader, clicks the stroke,
  v3.29.0: `lib/viewer/sketch-pick.js`). Ink taken in the reader reaches the dialog already taken
  (`openMakeSketch(…, { decided: true })`); never re-ask with Leave as the default there, which dropped it.
- **Every transcript path keeps sketch lines**: the merge (kept in place; ink linked to a kind line is never matched to
  a new line), `applyEditorLines` (kind and box kept; a cleared label reads "Sketch", **never an emptied-line
  delete**; never a task), Reset + replace (`transcript-reset.js` unlinks only text-line ink, reading the page's kind
  lines, and **refuses** (`RESET_UNREADABLE`, `resetRefusalText`) when the page can't be read; the replacing transcript keeps the sketches, `reinsertKindLines` by y, their ink keeps its link), Relink
  (never aligned, never sent), Library Edit and the Pages tab (`cloneLines` / `normaliseLine` /
  `buildEditedTranscript` carry `kindFields`; Merge and Split never take a sketch; Delete asks first).
- **Claude never creates or deletes one** (`lib/mcp-edits.js`): set_text renames a sketch (no task parsing), move and
  set_indent are allowed, delete is refused; insert makes text lines only; another kind's text is never edited.
  `untouchedChanged` compares `kind` too.
- **Task summaries skip kind lines** (never a task, a head, or a project hint), in BOTH `lib/tasks.js` and
  `electron/task-summary.cjs` (one fixture tests both).
- **The reader's sketch wiring lives in `ReaderInk`** (PageInk + Mark sketch; counts and hover through
  `stores/sketch-lines.js` `readerSketches` / `sketchHover`), so PageSpreadView and TranscriptPane stay their size.
- **Scans stay metadata-only**: `sketches` is capped and scalar; a sketch's tags come from block scope over
  `transcriptionText` (`lib/sketch-search.js`), never a page read. Crop thumbnails go through `viewer/thumbs.js`
  (`get(book, pageId, rotation, lineId)`, keyed by page + line id), only when on screen, never the page cache.
- **Placement** (`placeKindLine`): under the nearest text line above the ink (by its linked ink, in the page's reading
  frame), one level deeper, after its deeper lines already above the sketch, only when the page is trustworthy; else
  at the end, level 0.

### Tasks (v3.4.0)

- **One write path for a task's state:** `lib/viewer/task-state.js` `setTaskState()` (from the UI through
  `stores/tasks.js` `changeTask()`). It changes one line's `checked` / `marker` and `metadata.lastUpdated`, nothing
  else: never `transcript.lastTranscribed` (`isTrustworthyTranscript()` reads it), text, other lines or strokes.
- **Refused on a page with an unsaved Library transcript draft** (`isViewerPageDirty`): the draft's save writes every
  line verbatim and would undo the tick. A line id that is gone or is not a task → error, no write. Undo is kept, not
  spent, while it would be refused.
- **Not a task** (v3.7.0, `NOT_A_TASK = 'none'`, ⋯ menu) makes a task a plain line (`checked: null`) through the same path. It
  is not a fifth state: no row, count or filter shows it. Making a plain line a task needs `allowPlain`: the reader's
  ⋯ Make task on a plain line (v3.7.1), and the Undo of Not a task. In Library Edit, a box typed in front of a new or edited
  plain line (`TODO`, `[ ]`, ☐, `DONE`, `[x]`, ☑) makes it a task on save (`parseTypedTasks`), as in the Editor's dialog.
- **Edits never change task state.** The Edit transcript dialog's merge / split carry it (`lib/editor-lines.js`),
  and every editor save takes the disk's state for lines whose state it didn't change (`keepDiskTaskState`: Library
  Edit via `saveTranscriptLines(…, { base })`, Editor Pages tab via `buildEditedTranscript`).
- It refreshes its own copies instead of calling `refreshAfterSave()`: the scan record (`applyTaskStateToRecord`), the
  page cache (`invalidatePage`) and the open reader page (`noteTaskWritten` → `lastTaskWrite`). Keep that list in step
  if another view starts showing task state from its own copy. The Timeline's open-task lists and its text's boxes read
  `stores/feed-tasks.js` `pageTaskRows`, never the page the feed holds (`lib/feed-tasks.js`; v5.0.0: an entry counts only
  its sitting's tasks on a linked page, `sittingTaskRows`, else, and for every other rule, an entry counts and lists
  its PAGE's open tasks, and keeps a task completed there until the list is closed).
- The scan's `tasks` summary is built in main (`electron/task-summary.cjs`) and mirrors `lib/tasks.js`
  `buildTaskSummary()`; change both (`task-summary.test.js` runs them over one fixture). Keep it scalar-small.

### Retiming strokes (v3.6.0)

- **The id is the time.** A stroke's id is `s{startTime}`, so the Editor's Set time… (`lib/retime.js`, store action
  `retimeStrokes()`) changes it. `shiftStroke()` stamps the in-memory `retimedFrom: { id }` (the id on disk, kept from
  the FIRST retime) and the save deletes that id (`getRetimedAwayStrokeIdsForPage()`) while appending the new one.
  Without it every retimed stroke would be saved twice.
- **Every "id to remove from disk" goes through `strokeDiskId()`**: deletion (`getDeletedStrokeIdsForPage`), volume
  move (`getMovedAwayStrokeIdsForPage`) and retime. Using `s{startTime}` there misses a retimed stroke's stored copy.
- Start, end and numeric point timestamps shift together; null point timestamps, force, sketch and `lineId` don't.
  Pasted strokes are never retimed.
- **Sidecar first, then the page.** The save records `pages/_retimed.json` before writing the page (a failed write
  holds the page back), then `clearRetimedMarkers()`. A stroke that also moved volume keeps its marker until
  `clearMovedFromMarkers()` (its old id is on the source page).
- `pendingChanges` and `computePageChangesFolder()` both have a **retimes** bucket (old id on disk on this page, new id
  not); change both. The dialog refuses a shift that lands on an id already taken on the page (`findRetimeCollisions`).

### Book keys and volumes

- Identical notebooks share an NCode book id, so `pageInfo.book` is a **string key everywhere in memory**:
  `"388"` = volume 1, `"388v2"` = volume 2 (`pages/B388v2/`). On disk it is a number plus optional `volume`.
- Helpers in `lib/volumes.js` are mandatory: `compareBookKeys()` (string sort puts `"388v2"` after `"3880"`),
  `BOOK_KEY_FRAGMENT` to build any regex that matches a page key. Never hand-write `\d+` for a book (an
  unanchored `/B(\d+)/` matches *inside* `B388v2`) and never do arithmetic on a book.
- Reassigning a volume is a **move**: it rewrites `pageInfo.book`, clears `blockUuid`, and stamps `movedFrom`;
  `getMovedAwayStrokeIdsForPage()` feeds the source page's deletions, and move-source pages are force-included in
  the save dialog. Without this the stroke ends up in both volumes. When the whole transcript goes along, so do its links:
  the source's save returns `removedLinks`, `finalizePageMoves()` writes them and the canvas copies take them.
- `applyActiveVolume()` is the single pen→app boundary and is idempotent. The remap stays out of the transport
  layer (`normalizeBookId`, transfer matching and pen-memory keys use the raw NCode id), but the Timeline's
  live pen window (`liveInkDot`) gets its dots with the same remap as capture. The Editor has no live dots: it draws a
  stroke at pen-up (its `canvasRenderer.addDot` hook never had a renderer and was removed).

### Canvas stores

- `selectedIndices`, `deletedIndices` and point-edit keys (`"strokeIdx:pointIdx"`) are **positions into the
  `strokes` array**. Anything that removes strokes from the middle must shift them (as `stores/canvas.js` does through
  `pending-changes.js` `adjustDeletionsAfterRemoval()`). An unshifted deletion mark deletes a *different* stroke from disk at next save.
  A page load re-sorts `strokes` (`mergeCanvasStrokes`), so since v4.0.0 `deletedIndices` and `selectedIndices` follow
  their strokes by object identity (`lib/index-remap.js`, subscriptions in pending-changes.js / selection.js); keep
  object identity in any future merge. Point-edit keys and `lastSelectedIndex` move with the same mapping
  (`positionMover` / `remapPointKeys`, through `onStrokesReordered`, before the selection moves).
- `contextInk` is drawn but not owned: it stays out of `strokes`, so it can never be selected, saved, exported or
  transcribed. It counts toward page bounds, never toward capture date.
- `pendingChanges` has six buckets (additions, edits, modifications, moves, retimes, deletions); a stroke lands in
  exactly one. Modifications are the flag toggles: `sketch`, and `textless` when set true / false on the canvas.
  Since v4.0.0 a `pendingChanges` entry also carries `pressure` / `notText` and `computePageChangesFolder()` returns
  `strokePressureOn/Off` / `strokeNotTextOn/Off`: sub-lists of modifications for the save dialog's words, not buckets.
  `SaveConfirmDialog` does **not** read it: it runs `page-changes.js` `computePageChangesFolder()`
  against the file on disk. That is a second implementation of the same question, so change both together.
- Unloading a page from the canvas is not an edit and must not call `markUnsavedChanges()`.
- Anything that adds unsaved state must call `markUnsavedChanges()` (amber dot, `beforeunload` prompt).

### Live pen window (v4.14.0, docs/TIMELINE-LIVE-PEN-SPEC.md)

- **Shown only while a pen is connected and writing strokes dated today**, on the Timeline, last in today's section
  (`viewer/LiveInkWindow` in FeedDay / FeedEmptyDay; the rules are `lib/live-ink.js`, the state `stores/live-ink.js`).
  Hidden on disconnect, after 20 idle minutes and at midnight. `liveInkRoute()` decides window or Editor: an import, ink
  written from the Library, a stroke dated another day, or Settings → Pen's other choice (`livePenWindow` off) go to the Editor.
- **A dot never goes through a Svelte store and never repaints**: `processDot()` → `liveInkDot()` → plain callback
  (`onLiveStep`) → one segment on the live canvas (`lib/viewer/live-sheet.js`). Stores change at pen-down and pen-up only.
- **Read-only for ink, no copies**: it reads the `strokes` store. What must outlast the component lives in the store (the
  day's first save swaps FeedEmptyDay for FeedDay).
- **The feed scrolls to it by itself once**, when a sitting begins with today in view (`firstSight`); otherwise only the pill.
- **Transcribe** (`stores/live-transcribe.js`, plan `liveTranscribePlan()`) is `transcribeCanvas(…, { keepTab: true })`
  over the sitting's ink on the page shown, decorative ink left out (not flagged). Before Save it re-sends the waiting
  run's ink too, since `setPageTranscription()` replaces a page's result. Refused on a page waiting to be
  re-transcribed; asks first when the result was edited. The Edit transcript dialog opens by itself on the result
  (`requestReview()`), never over another dialog or while typing. Its host, `ReviewRequestHost`, is in App, never
  inside the window, or a pen disconnect would close the dialog and lose its edits.

### Sheets (unreleased, docs/SHEETS-SPEC.md; slices 1 to 5 built)

- **A sheet only reads pages.** Nothing in Sheets writes a PageDoc, calls `markUnsavedChanges()` or joins
  `stores/edit-history.js`; it has its own undo and saves as it is changed.
- **One way to change a sheet**: `editSheet()` with a function from `lib/sheets/edits.js`, which refuses a locked item or a
  frozen sheet by returning the very same object (no step, no save). Sheets are never changed in place.
- **The file format** is `lib/sheets/normalize.js`: unknown fields are kept at every level; a value this version can't act
  on (size, template, crop, pressure) refuses the sheet rather than show it wrong. A new value there needs an app that
  reads it. Main never writes over a damaged or newer file, and a save never brings a deleted sheet back.
- **Saves carry their own data folder.** `flushSheets()` runs on leaving, closing, `pagehide` and `clearSheets()`
  (`resetForDataFolder`). Main's close gate ignores a second close event while the window finishes.
- **Ink never moves by itself**: an item's place goes with `shown` (`lib/sheets/layout.js`). Start every change of place or
  size from `settle()` (moveTo, rescale and the rest do), and never write one just because the page changed.
- **Screen and PDF draw the same** `inkPaths()` / `inkTransform()` / `captionPlace()`. The PDF document must stay exactly the
  sheet's size (absolute svg, clipped body): a hair more adds a page. No theme token in `html.js`.
- One path per line width; don't draw stroke by stroke. Paths are remade only when `visibleStrokes()` gives another array
  (it hands back the same one for the same id list, so never change a list or its result in place) or `pathsKey()` changes.
- **Hidden strokes** (slice 2, `lib/sheets/hide.js`) are ids on the item: `hidden` (later ink shows) or `only` (it doesn't),
  never both. Change them only through `setShown()` (`edits.js`), which settles the place before and after, so the ink that
  shows never moves. Not `textless`, not a delete: the page never knows. The last ink that shows can't be hidden.
- **Pointer → page** is `layout.js` `toInk()`, the inverse of `inkTransform()`; hit tests (`pick.js`) work in upright Ncode
  units only. The hide mode (`stores/sheet-hide.js` `hidingPlaced`) ends itself when its item, view or sheet can't go on.
- The loop is drawn in an svg of its own, so that following the pointer repaints nothing below it.
- **A drag never touches the sheet until it ends** (slice 3, `stores/sheet-move.js`): `moving` says how far, `SheetPaper` shifts
  the items' pictures with a CSS transform, and `finishDrag()` is one `editSheet()`. The same for a resize, held arrow keys
  (written on release; presses under 1 s apart merge) and a page carried from Add. Read boxes under way through
  `layout.js` `shiftBox(box, $moving)`; `placedItems` still has the old ones.
- **The ink on screen is a picture per item, drawn in a worker** (`SheetInk` → `ink-painter.js` → `ink-worker.js`, geometry in
  `picture.js`). Never put its paths in the window's own SVG again: two dense pages froze it 2 to 10 s at every zoom step. Until
  the next picture is there the old one is moved and stretched, and it is redrawn once the zoom rests. What follows the
  pointer goes in `SheetOverlay`, never `SheetPaper`.
- **`inkPaths(…, detail)` is coarser for the screen only** (`screenDetail()`; the list's cards too). Files and prints leave
  `detail` out: `html.js` passes it only for `cardSvg()`.
- **A sheet's paper is `w` × `h` in inches**, any size within `MIN_SIDE` / `MAX_SIDE` (`sizes.js`). `COMMON_SIZES` only fills them in: never
  store or test for a named size, and rules that depend on size go by the short side.
- **Snapping is `lib/sheets/snap.js`**, inches in, offset (or factor) and guides out; `reach` = 8 px / zoom. A new kind of
  snap is a new entry in `targets()`, so moving, resizing and the guides all get it. Resizing measures by the corner's travel.
- **Locked items** never move but are snapped to, and are what the others align to; Tidy up packs round them. The rules for
  who may move are `edits.js` `editable()`; places come from the pure `lib/sheets/arrange.js` and are written by `placeItems()`.
- **Smoothing and width steps are `curve.js` + `makeShapes()`** (slice 4): curves through every point, straight at sharp turns. What takes
  time to paint is the number of runs between width steps; measure zooming before making them finer. Every setting that shapes a
  path is in `pathsKey()`. Boxes go by the points, never by the curve.
- **One-point strokes are dots on sheets only** (`isDot`); `prepareInk()` keeps them, the other views still leave them out.
- **A source is read only through `lib/sheets/source.js`** (`inkOfSource`, `sourceKey`, `sourceProblem`): page, sketch, strokes, or a kind
  this version doesn't know, kept as it is. Gone = shown as missing, never removed.
- **Sheet references follow the ink** (`stores/sheet-follow.js`): `saveCanvasPages` calls `noteInkChanges()` before the write and
  `followSavedInk()` after. Anything new that changes stroke ids or a page's book key on disk must do the same. It never throws and never
  changes the page save. A sheet that isn't the open one's own edit is changed only with `changeSheet()`, never by writing its file.
- **An imported title block is rebuilt from an allow list** (slice 5, `svg-read.js` → `svg-style.js` → `svg-clean.js`) on import and
  again on every open, because the file sits in a synced folder. Never put a file's own SVG text into the window or a print.
- **A drawing scale is never stored**: it is worked out from `item.known` (two points of the unturned page, and feet) and
  `item.scale` (`drawing-scale.js`). Real lengths always say "about". A half-size print states its own scale.
- **The file is version 2 only while an item has a title under it, 3 while its title block has `texts`** (`versionFor`), so older apps refuse
  what they would print wrong.
- **Typed words are items** (`words.js`, source kind `text`) with an ink of no strokes (`wordsInk`): ask `isWords()` before treating an item's
  empty ink as a problem. Change them through `edits.js` `setWords()`. Screen, files and blocks all draw `wordsSvg()`.
- **A sheet used as a title block is a copy** (`block-from-sheet.js`, `stores/sheet-block.js`): its ink goes through the same cleaner as a file, its
  words go in `block.texts` so that filled-in fields still wrap. `block.from` is only for Update it; never read the maker sheet to draw.
- **Files come from `html.js`, never from the DOM**; the picked path stays in main (`sheets:pickPicture` / `writePicture`). PNG is 8-bit gray.
- **The left button never pans**: Space + drag, the middle button or the wheel. `SheetStage` owns Space (a button keeps it only
  when reached by Tab) and hands it to `HideLayer`.

### Capture dates

- Day keys are **local** calendar days, and three places must agree: `main.cjs` `dayKeyLocal`, `lib/timeline.js`
  `dayKey`, `canvas-renderer` `captureDayKey`. Ranges are half-open `[startMs, endMs)` via `rangeBoundsMs()`.
- Capture date comes only from stroke `startTime`. `metadata.lastUpdated` is a file-write time and can differ by
  months.
- Every derived timeline store reads the filtered index (`timelineIndexFiltered`: books and type, then the
  session-only tag filter, v3.25.0); so must any caller that passes `index:` to a date load. The tag column offers
  only tags on pages of the notebooks left in (`timelineTags`).
- **Under a tag filter the index counts only the tags' blocks** (v3.26.0): each tagged page's day histogram is
  replaced by its scoped strokes' (`lib/timeline-tags.js` `scopedStrokes` / `scopeIndex`), read once per page with
  `getPage()` and cached by `mtimeMs` + `size` + tags + info + corrections (histogram only, never strokes). Pages not
  read yet are left out, never shown at page level. The feed builds sittings from the same scoped strokes
  (`narrowDayPages`). Untrusted links, no transcript or a tag named nowhere = the whole page. **Loads follow it**
  (v3.31.0): Load sitting / day / range pass `timelineLoadScope()` to `load-range.js`, so only the tags' blocks arrive
  live and the rest of each page is context ink (`splitWindow`), what the card draws.
- **Date marks (v4.2.0, docs/DATE-REFS-SPEC.md)** resolve against the day the LINE was written, never the page's date:
  `lib/date-refs.js` `lineAnchors()` takes the line's `lineDays` day only on a `linked` page, else the page's only capture
  day, else none (found, never resolved, never a task's When). Anchors read the RAW `timelineIndex` entry (`lineDays`
  indexes its `days`; a tag filter's scoped entry has other days); only `refsByDay` is limited to `timelineIndexFiltered`.
  `transcriptionText` rows, `lineDays` and the task summary's `lineIndex` all count `transcript.lines` one-for-one (kind
  lines included); if `lineDays` has another length the page reads as rule 2. Nothing is stored in a PageDoc.
  **"Pointed here"** (v4.3.0, `lib/pointed-here.js` over `refsByDay`, `viewer/PointedHere.svelte` under each FeedDay
  heading) never lists a ref written on the day itself or a month ref (D6), keeps a D3 guess marked "?", and under a tag
  filter counts only lines in the chosen tags' blocks (`scopedLineSet`, by line, from scan text; no page reads).
  **The column** (v4.8.0, `lib/pointed-here-panel.js`, `viewer/PointedHerePanel.svelte`, the head's switch; labelled
  **Points to today** / Points to <day> since v5.0.0) shows the same rows with their block (nothing at all on a day no ref points at; the empty
  column keeps its width), built from the scan record only (`transcriptionText`, `tasks` by `lineIndex`,
  `sketches`), never a page read; a task's box there (and since v5.0.0 in the narrow pill, `PointedHere.svelte`, and the
  Timeline's Transcript column, `FeedLines.svelte`, outside any button) completes it in place through `toggleTask()` (a real button; the row is a
  `div` so nothing nests, and the box's click never reaches it). With it showing, FeedDay is a two-column grid and the
  inline pill hides; under 1000 px of pane the pill stays. `pxPerUnit` subtracts the column so ink keeps its size.
  **Ink marks** (v4.4.0, `lib/viewer/date-ink.js`, `DateMarkLayer` / `DateMarkChip` in `ReaderInk`; on the Timeline's strips
  since v4.5.0, `lib/viewer/feed-date-marks.js` in FeedDay → `FeedStrip`, a collapsed strip only the sitting's) are display-only and
  drawn only on a trustworthy page (`isTrustworthyTranscript()`; elsewhere listed as "N dates not marked"): computed from
  the doc the reader already holds (`docDateRefs`, its own lines + the raw index entry), never a page read, never during
  Mark sketch, never in the Editor. A date-mark jump from the Timeline is its own Back entry (`pushCurrentView()`). The phrase's strokes are found in the reading frame (the page's rotation) and the
  mark is drawn back in the stored frame inside PageInk's one rotation transform (its `<slot {viewBounds}>`).
- The default day is picked after the book AND type filters; every active filter is a chip under the head with one
  Clear filters (`timelineFilterChips`, v3.31.0). Notebook exclusions stay remembered (decision D4), always shown.

### Planners (v5.3.0, docs/PLANNER-COLUMNS-SPEC.md "Pages and dates")

- **`pages/_planners.json`** (`{ version: 1, books: { "<bookKey>": record } }`) makes a notebook a planner. Display metadata like notebook
  types: written at once (`stores/planners.js`), never in a PageDoc. No volume inheritance. A damaged file is never written over.
- **Every date comes from `lib/planner.js`**, counted from the record's first Monday and first month. Never hardcode a year, page or date.
- The Timeline's Planner column reads strokes only through `plannerDays` (day names kept, per file change) and `PlannerDay` (days
  near the view), and only pages `timelineIndexFiltered` keeps. It never uses the feed's shared page loader, which would hand a day stale ink.
- **The feed's list is `listIndex`**: of a planner only its dotted pages (`isNotesPage`, after the last week), column on or off; the
  strip, counts, loads and date refs stay on `timelineIndexFiltered`. Those pages' dots are drawn (`dottedPaper`), on screen only.
  Month columns start on Sunday, week pages on Monday.

### Transcription

- MyScript `yBounds` are millimetres measured from the top of the batch that was *sent*; stroke points are raw
  Ncode (~2.4mm per unit). Convert with `yBoundsToNcode()` using the batch origin (`batchOriginY()`, stored as
  `originNcodeY`) before matching strokes to lines. `LINE_MATCH_TOLERANCE_NCODE = 1` deliberately matches
  `TranscriptStrokePreview`.
- Pages transcribed before Aug 2026 mostly have wrong stroke `lineId`s (left alone until relinked: Relink, v3.21.0, fixes a
  page and keeps its text; re-transcribing replaces the transcript).
  The batch origin is never stored, so line → ink in the Library's Ink + text uses the stored `lineId`s, and only
  where `isTrustworthyTranscript()` (`lib/viewer/ink-text.js`) says the page was matched by the fixed code; a
  date check alone is wrong (Library transcript edits bump `lastTranscribed`).
- **Task boxes are parsed on transcription** (v3.3.0): `mergeTranscript()` runs each new MyScript line through
  `parseTaskMarker()` (`lib/task-markers.js`), so a leading `☐` / `[ ]` / `TODO` becomes `checked: false` and
  `☑` / `☒` / `[x]` / `DONE` becomes `checked: true`, with the marker stripped from `text`. A bare `✓`, `WAITING`, `CANCELLED`
  and lowercase `todo` stay text. The duplicate check compares marker-stripped text on both sides. Pages
  transcribed earlier are converted once from Settings → Maintenance → Convert task boxes… (preview first;
  `lib/storage/convert-task-boxes.js`), which bumps `metadata.lastUpdated` but never `lastTranscribed`, and never
  overrides a `checked` already set (a glyph that disagrees is left in the text as a conflict).
- **A line's yBounds come from its own words** (`parseMyScriptResponse()`): the old forward word match stays the answer
  unless `implausibleLines()` flags it (a line taller than 3 word heights, or past the ink); then it is re-parsed by
  MyScript's line breaks or a bounded match, and an estimate past the ink gets 0-0. A cached relink run with such a line is
  invalid (`cachedRunValid`).
- MyScript only sees strokes that are loaded, so transcribing a partially loaded page covers those strokes only.
- Free tier is 2,000 requests/month, HMAC-authenticated; process page by page. **A batch stops** (v3.31.0,
  `lib/myscript-errors.js`) on 401 / 403 (keys), 429 (limit) and no connection, says how many pages were not sent and
  shows `MyScriptBanner`; a 5xx or a page's own refusal lets it go on. Failures are `MyScriptError` (plain message,
  status; the raw body only in `debug()`). Count each request with `noteMyScriptRequest()` (localStorage, never the
  data folder).
- **Deselect Decorative** (`lib/stroke-filter.js`) runs per page and must never take a task box (☐ / ☑, which
  `parseTaskMarker()` needs) or a strike-through (left for MyScript to see). Tune it against the real data folder,
  not only the synthetic tests (CHANGELOG, "Deselect Decorative: rewritten detector").

### Pen and SDK

- Web Bluetooth works only in Chromium/Electron, needs an explicit pairing dialog, and connections drop.
- The SDK emits `{x:-1, y:-1, f:0}` as the first dot of every stroke with stale `pageInfo`. `processDot()` keeps
  `pageInfo: null` / empty `dotArray` until the first real dot and finalises only confirmed strokes.
- **Remembered pen (picker skip).** `connectPen()` arms main with the last pen (`rememberedPen`, saved after a successful handshake; `autoPickPen` setting) via `bluetooth-set-auto-target`. Main's `select-bluetooth-device` handler then calls `callback(id)` for a match (`electron/pen-match.cjs`: id first, else a *unique* name) and never opens the picker; after `AUTO_PICK_WAIT_MS` (5s) with no match the picker opens as before. The pen must already be on when Connect is clicked. No background scan or reconnect loop, by design (a dirty GATT release can wedge the Windows stack). Unverified on hardware.
- **Message type 49 is web_pen_sdk's OFFLINE_DATA_PAGE_LIST** (v4.0.0; the SDK's OFFLINE_DATA_RESPONSE is internal).
  `requestPenPageLists()` is the only caller of `RequestOfflinePageList`: Manage pen memory only, protocol 2 only (on
  protocol 1 the SDK sends a note-list request, which would start an import), never during a transfer or delete, one
  notebook at a time with a 4 s timeout; a reply goes to the waiting request or is dropped, never to the transfer.
  "Saved" = every pen page has a page file in some volume (`lib/pen-memory.js` `comparePenPages`), else the folder
  rule; unsaved canvas strokes from the notebook always make it risky. Unverified on a real pen.
- Offline import (`pen-sdk.js`, `TRANSFER_CONFIG`): the SDK fires `OFFLINE_DATA_SEND_SUCCESS` once per *page*, not
  per book, so hold the promise until received ≥ expected; null the resolver before calling it; a book-id
  mismatch makes `handleOfflineDataReceived()` return `false`. `OFFLINE_DATA_RESPONSE` never reaches the app
  callback, so the expected count is estimated from `OFFLINE_DATA_SEND_STATUS` percent.

### Rendering

- Ncode → screen: `screenX = (dot.x - bounds.minX + offsetX) * scale * zoom + panX`, `scale = 2.371`.
  `offsetY` is `offset.bounds.minY - globalMinY` (not `-globalMinY`, which double-subtracts).
  `clear(resetBounds=true)` does not reset zoom/pan.
- Canvas2D reads `lineWidth` once, at `stroke()`. Never assign it inside a `moveTo`/`lineTo` loop; variable width
  means splitting into constant-width runs (`strokeVariableWidth()`, SVG `strokeToWidthRuns()`).
- Live writing calls `setLiveWritingView()` once per session (zoom 3, top-left); offline import calls
  `fitContent()` once on the first batch. `liveWritingViewSet` stops repeat viewport jumps.
- Performance matters above ~1,000 strokes: cull, use `requestAnimationFrame`, debounce. Above ~2,000 per page,
  use the page selector.
- **Page rotation is display-only** (`lib/page-orientation.js`): never rewrite stored points for it. Turn a page within
  its paper frame (Neo frame, or `NOMINAL_FRAME`), never its ink box, and apply it as ONE transform per page: an SVG
  `<g transform>` in the Library / Timeline, the Editor's per-page `pageProjection()` affine. Every canvas Ncode↔screen
  mapping must go through `pageProjection()` / `ncodeToScreen()` / `screenToNcode()` so it follows the turn.
  Transcription sends turned copies and matches stored strokes in that frame (`strokesInTranscriptionFrame()`).
- Neo page backgrounds are drawn only in the read-only views (Library, Timeline), never in the Editor, whose
  page bounds come from ink. `resolvePageBackground()` never throws: any failure means "no background". They are keyed
  by NCode book number (a volume shares its book's paper) and a suffixed page uses its integer page's image.

### Look, colors and speed (v5.0.0, Field Book; docs/style-refresh/)

- **Colors, fonts, radii and shadows only from `src/styles/theme.css` tokens** (`var(--text)`, `--paper`, …). No hex or
  `rgba()` in a component; the exceptions are code a variable can't reach (canvas drawing in `canvas-renderer.js`, ink
  role colors, page SVG strings, `lib/theme.js` `CONTEXT_INK`, the print document). Text tokens are at least 4.5:1 on
  every ground in every theme (`theme.test.js`); a new token or theme goes through that test. Don't assume `--paper` is
  white or that text on a filled button is `--paper` by accident.
- **Background colors** (`lib/theme.js`, `stores/theme.js`, localStorage `smartpen-theme`): White is the plain `:root`,
  Grey, Stone, Oat (the default when nothing is saved) and Kraft a `:root[data-theme]` block each. Ink and text stay
  dark on all; never a dark sheet with white ink. Ink always sits on `--paper`: the Editor's canvas is transparent and
  shows its element's `--paper`, and a printed page image is drawn with `mix-blend-mode: multiply` so the sheet shows
  through. **Prints stay white**: `print-html.js` is self-contained and never reads a token or `data-theme`
  (`print-html.test.js` sets Kraft and checks).
- **The scan cache** (`electron/scan-cache.cjs`): records in `<userData>/scan-cache/`, one file per data folder, **never
  in the data folder**; an entry is reused only while the file's mtime AND size match; its stamp hashes the builders'
  code (`scanCodeStamp`: app version, `task-summary.cjs`, `readPageMeta`, `extractPageMeta`, `buildTranscriptionText`,
  `countStrokeLines`), so a change to what a record holds discards it. A new record builder must join that stamp. Rescan
  passes `fresh` and reads every file. Failing to read or write it only means a full scan.
- **A page crosses to the window as text** (`storage:getPageText` → `local-store.js` `getPage()`, which parses it):
  as an object it is copied point by point through the context bridge (45 ms against 8 for 1,000 strokes). Keep it
  that way; saving still sends an object.
- **Thumbnails are one simplified path** (`page-svg.js` `simplifyLine`, 0.2 px tolerance, about 40 KB a page), so
  `thumbs.js` keeps 1,000. Never draw a thumbnail stroke by stroke again.
- **A store set from a `$:` must not be set when nothing changed.** A Svelte store announces every `set`, even of the
  same object, so two components that each update one store from a `$:` wake each other forever (the v5.0.0 freeze
  with two Timeline task lists: `stores/feed-tasks.js` `noteTaskList` now sets only when a row was added, and
  `withOpenSeen` returns the same set when there is nothing to add). Return the old value from `update()` too.
- The PageDoc format is unchanged by the restyle (`PAGE_DOC_VERSION` stays 2.0); the new state is all localStorage
  (`smartpen-theme`, `smartpen-panel-widths`, `smartpen-focus-parts`, `smartpen-timeline-transcript`,
  `smartpen-left-panel-editor-collapsed`) or session-only (focus mode itself, the Timeline's open task lists, `taskDays`).

## Conventions

- Svelte 4: `$:` for reactive statements; import stores directly (never pass them as props); derived stores for
  computed values. Components group by feature and stay under ~300 lines.
- Svelte 4 treats `el.prop = x` as an assignment to `el`. If a `$:` depends on `el` and (directly or through a
  function) assigns one of its members, it re-triggers itself forever and freezes the window. Use a method
  (`el.scrollTo(...)`) or a local alias.
- Business logic lives in `src/lib/` as pure functions with unit tests. Filesystem access is IPC only.
- Long operations: try/catch, report to ActivityLog with `log()`, show progress.
- Window-level keyboard shortcuts stand down while typing (`isTypingTarget`), mid-IME, when the key was already handled
  (`defaultPrevented`) and under a modal (`modalOpen()`: anything with `aria-modal="true"`). A menu or dialog that
  handles Escape calls `preventDefault()` so the reader / canvas behind it leaves the key alone. Every shortcut is
  listed once in `lib/shortcuts.js` `SHORTCUT_GROUPS` (the `?` sheet); add a new key there. A handler that acts on
  Ctrl Z must `preventDefault()` (the shared toast's Ctrl Z stands down on `defaultPrevented`).
- **Dialogs and feedback** (v4.0.0): a new dialog uses `dialog/Dialog.svelte` (never its own backdrop / Escape code);
  questions go through `stores/confirm.js` `confirmAction()` / `confirmDiscard()`, never `window.confirm` / `alert`;
  results show where they happened, in `stores/toast.js` `showToast()` (the only toast) or an inline line, not only
  in the Activity Log. A ⋯ menu is `viewer/OverflowMenu.svelte` (headings, separators, hints; it opens above the
  button when there's no room below).
- Tracing goes through `debug()` (`lib/debug.js`), not `console.log`.
- **One vocabulary** (v3.32.0, docs/v4-review/wave-2-report.md): name a page with `utils/formatting.js` `pageLabel()`
  ("JPI Dotted · P42"; `stores/book-aliases.js` `pageNameNow()` outside components) and a notebook with
  `notebookName()` (Vol N, Vol 1 when a Vol 2 exists); the raw key (`pageKeyLabel()`) only in tooltips. Never in
  text the MCP returns, and never through `formatBookName()`, which the MCP uses. Say Notebook, Open in Editor,
  Remove from canvas, Re-transcribe…, Edit… (Save writes, Apply stages), Not text / Transcribe again, Pressure ink.
- Before a major change, settle: which stores change, where it persists, rendering cost at 1,000+ strokes, and what
  happens when MyScript fails or the data folder is missing.

Saving a page:

```js
const result = await savePageToFolder({
  book, page,
  activeStrokes,          // canvas-format strokes (with dotArray)
  deletedStrokeIds,       // Set<string>, explicit deletions only
  pageTranscription,      // MyScript result for untranscribed strokes, or null
});
// result: { success, added, deleted, total, error }
```

Reading one: `const doc = await getPage(book, page)` from `$lib/storage/local-store.js` (PageDoc or null).

## Testing

`npm test` runs Vitest (happy-dom); tests live in `src/lib/__tests__/`. Follow the existing files: mock Svelte stores
with `vi.mock()` before imports, use small factories (`makeStroke`, `line`), and test boundaries (empty, zero, null).
What each file covers, plus the manual checklist, is in [docs/TESTING.md](docs/TESTING.md).

Some behaviour only shows with a real pen. When driving the Electron window over CDP while it is covered,
`visibilityState` is `hidden`, which pauses `requestAnimationFrame` and `IntersectionObserver` (the Timeline feed
then looks broken when it isn't). Launch with `--disable-backgrounding-occluded-windows --disable-renderer-backgrounding`.

## Known limitations and open items

The full list (per feature: rotation, volumes, tags, retime, tasks, print, LogSeq export, backgrounds) is in
[docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md). The ones that change how you work:

- **Never open OS print dialogs or print jobs from test processes or on Josh's desktop** (it stalled his other Electron
  apps). Print to a printer is `print:toPrinter` through the Windows dialog, never silent. Verify print output by
  rendering the job's HTML with `printToPDF` from a scratch process.
- Components still over the ~300-line guideline (counted at v5.0.0): StrokeCanvas ~1,700 (mouse handlers and repaint order left
  in on purpose), TimelineFeed ~420, TranscriptionEditorModal ~410, PageSpreadView ~360, BookViewer ~350, ActionBar and
  PageInk ~340, ActivityStrip ~330, RetimeDialog ~320; don't grow them, split when touching.
- Main-process and renderer tracing is behind `lib/debug.js` (`localStorage['smartpen-debug'] = '1'`, or the dev
  server). Never log MyScript keys or the HMAC, not even fragments.
- Neo page backgrounds are a spike (see [docs/CHANGELOG.md](docs/CHANGELOG.md), "Neo page backgrounds"): images are
  Neo's, so keep `pages/_backgrounds/` and any real-handwriting screenshots out of commits.
- Open idea, not started: calendar sync from the 2027 Neo Smart Planner (Josh, 2026-09-30); start with an `.ics`
  export. Notes in [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md).

## Documentation

| Doc | Read it for |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Component tree, every store, every library, UI structure notes |
| [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md) | Per-feature limitations and open ideas (the planner note) |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Why each feature is built the way it is; rejected alternatives; history from v1 to v3.0.0 |
| [docs/TESTING.md](docs/TESTING.md) | Test-file inventory and the manual test checklist |
| [docs/LOCAL-STORAGE-PIVOT-SPEC.md](docs/LOCAL-STORAGE-PIVOT-SPEC.md) | Storage design; §12 records changes to `strokes[]` since v2.0 |
| [docs/VOLUMES-SPEC.md](docs/VOLUMES-SPEC.md) | Notebook volumes: design and rejected alternatives |
| [docs/READING-UX-SPEC.md](docs/READING-UX-SPEC.md) | **v3.0.0** reading-first UI/UX, packages A–E (built), with [mockups](docs/READING-UX-MOCKUPS.html) |
| [docs/PAGE-TAGS-SPEC.md](docs/PAGE-TAGS-SPEC.md) | **v3.1.0** page tags (built), with [mockups](docs/TAGS-UI-MOCKUPS.html) |
| [docs/MCP-SERVER-SPEC.md](docs/MCP-SERVER-SPEC.md), [mcp/README.md](mcp/README.md) | The read-only MCP server: decisions (spec); tools, caps and setup (README) |
| [docs/MCP-WRITE-SPEC.md](docs/MCP-WRITE-SPEC.md) | **v3.18.0** transcript edits from Claude through the running app (built) |
| [docs/TRANSCRIPT-STRUCTURE-SPEC.md](docs/TRANSCRIPT-STRUCTURE-SPEC.md) | Delete lines + Not text (A, v3.20.0), Relink (B, v3.21.0), tag types (C, v3.22.0), block scope and people (D, v3.23.0), sketch lines (E, v3.24.0) built |
| [docs/DATE-REFS-SPEC.md](docs/DATE-REFS-SPEC.md) | Relative dates in the ink ("tomorrow", "Friday") resolved against when the line was written: **Phases 1–3 built (v4.2.0–v4.4.0)**, parser, `lineDays`, Tasks When, Timeline "Pointed here", reader ink marks; Phase 4 (word-exact ink) not started; with [mockup](docs/DATE-REFS-MOCKUP.html) |
| [docs/TIMELINE-LIVE-PEN-SPEC.md](docs/TIMELINE-LIVE-PEN-SPEC.md) | The Timeline's live pen window and its Transcribe (built Dec 2026): rules, measurements, decisions, pen checklist; with [mockup](docs/TIMELINE-LIVE-PEN-MOCKUP.html) |
| [docs/PLANNER-COLUMNS-SPEC.md](docs/PLANNER-COLUMNS-SPEC.md) | Planner notebooks: page dates and the Timeline's Planner column (built, v5.3.0), transcripts in columns and events (draft); [2027 page list](docs/PLANNER-2027-PAGES.md) |
| [docs/SHEETS-SPEC.md](docs/SHEETS-SPEC.md) | Sheets: large-format prints of notebook pages; **slices 1 to 4 built (unreleased)**, five slices, with [mockup](docs/SHEETS-MOCKUP.html) |
| [docs/style-refresh/](docs/style-refresh/) | **v5.0.0** Field Book look: FIELD-BOOK-SPEC.md (decisions, tokens, slices), mockups, and `reports/` (each slice's changes, what moved where, check lists; performance.md) |
| [docs/NEOSMARTPEN-SDK-USAGE.md](docs/NEOSMARTPEN-SDK-USAGE.md) | Pen SDK usage |
| [docs/EDITOR-IMPORT-SPEC.md](docs/EDITOR-IMPORT-SPEC.md) | The handwriting editor's import formats, which the JSON / Markdown exports follow |
| [docs/v4-review/](docs/v4-review/) | **v4.0** wave reports and deferred-items report: what changed, manual check lists, what is left after 4.0 (the review itself is archived in `docs/Archive/2026-12-v4-ui-review/`) |
| [docs/Archive/ARCHIVE-INDEX.md](docs/Archive/ARCHIVE-INDEX.md) | Superseded v1 / LogSeq-era specs, reviews and implementation logs |
| [scripts/migrate-from-logseq.cjs](scripts/migrate-from-logseq.cjs) | One-shot v1 LogSeq → v2 PageDoc importer |

External: [NeoSmartpen Web SDK](https://github.com/NeoSmartpen/WEB-SDK2.0) · [MyScript API](https://developer.myscript.com/) · [Svelte 4](https://svelte.dev/docs/svelte/overview).
