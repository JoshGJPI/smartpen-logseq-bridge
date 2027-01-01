# Known limitations and open items

Moved out of CLAUDE.md (2026-11-03) to keep it to rules. CLAUDE.md keeps the few items that change how you work.
Reasons and history for each feature are in [CHANGELOG.md](CHANGELOG.md).

- **Page rotation** (v2.10.0): live pen ink and transcription on a rotated page are verified by unit tests only (no
  pen or MyScript key in the Oct 2026 app check). Changing a rotation after transcribing misaligns the transcript
  preview's Y band until re-transcribed; a suffixed page on the canvas uses its integer page's rotation; pasted
  strokes, SVG export and Export to graph stay unturned.
- **Offline import with volumes is unverified on hardware** (live capture, volume definition and reassignment were
  verified 2026-08-07). Check: multi-book batch imports completely, strokes land in the active volume, reassignment
  works on imported strokes. See [docs/VOLUMES-SPEC.md](VOLUMES-SPEC.md) §11.
- Writing in physical volume 1 while volume 2 is active cannot be detected; reassignment is the remedy.
- **v3.31.0 (the v4 review's Wave 1).** Manage pen memory's "saved" means the data folder has pages of that NCode
  book and the canvas holds no unsaved new strokes from it; the pen's own page list isn't read (its message shares
  type 49 with the transfer's response), so a notebook with some pages saved and newer ones only on the pen reads as
  saved. The import toast counts strokes received, not how many are new (the save dedupes them). The MyScript
  request count is this computer's only, from 3.31 on. Save copies as page writes the copies to disk only (the toast's
  Open page shows them), never back on the canvas. The in-app confirm covers the discard routes, Clear canvas and
  the four editing dialogs; Tag manager confirms, the Timeline's large-load confirm and the page-unload prompt are
  still native (Wave 3, V4-14). The tag toast and the Manage tags bar share `tagUndo`, so the bar also offers the last
  page-tag change.
- LogSeq export: volume 2+ is refused (`requireGraphBook`); a stroke already exported keeps its pre-edit geometry
  (`mergeGraphStrokes()` lets the published copy win); the JPI Tools plugin's SVG generator needs matching
  pressure/sketch support.
- `openTranscriptReview()` has no UI caller (kept: it reveals the panel, and is tested).
- Several components are over the ~300-line guideline (StrokeCanvas, ActionBar, TranscriptionEditorModal,
  SaveConfirmDialog, TranscriptPane, …); don't grow them, split when touching.
- Global search covers transcribed text only; untranscribed pages are found by date or notebook (or by tag).
- **PRELIMINARY (v4.6.0).** Blocks are assigned only from its tag page; the reader's Tag this block… with a number
  on a PRELIMINARY line adds the number's root but leaves the line a PRELIMINARY root (take it off with Not this
  block, or assign from the tag page). Its aliases are matched as written (case-sensitive), like a person's. The
  picker's client-number match takes any standalone 4-digit number in the block, so a year can offer that year's
  `####-###` jobs. No history of past assignments is kept, by decision (D4).
- **Page tags (v3.1.0).** Suggestions are pattern-only: no check that a number is a real project, and letters read
  for digits (`P2O26-141`) are missed. Tags don't follow a *partial* volume move (they stay on the source page). Nor does the transcript, so ink moved in parts is unlinked on its new page.
  Project names aren't shown on chips; no tags on Timeline cards; tags aren't exported to LogSeq. The Editor
  (v3.19.0) tags pages from the toolbar's 🏷 Tags (at most six pages listed at once) and the Pages tab cards of pages on
  the canvas.
  Tags on a page that is later deleted stay in `_tags.json` (hidden everywhere except the Manage Tags counts).
  "Recently written" in tag grouping uses the newest capture date under the tag (no tag timestamps are stored).
- **Tag types (v3.22.0).** A project's chip shows its number, never its name (the name is in Details and `list_tags`).
  A type or details set on a tag that is later removed from every page by hand (not Delete) stay in `_tags.json`
  (`info`), so re-adding the tag brings them back; Manage tags lists them with 0 pages, and Delete there drops them. A
  merge keeps the target's fields: the source's company, client or note are dropped (its names become aliases).
  Search facets look at page tags only. Name sort in Manage tags and the tag lists is by the stored key, not the
  label. No MCP tool sets a type (read-only by design).
- **Block scope and people (v3.23.0).** **Deep nesting:** a task's `heads` keep its nearest 3 ancestors (and 80
  characters of each), so a task 4 or more levels under the line that names a person gets no `people` on a page with no
  hand corrections: Tasks → Group by Person and `person:` miss it (so do the Person page's Open items and MCP
  `list_tasks person`), though it is inside that person's block in the Blocks list and the reader's bar. A name past
  the 80th character of a heading misses the same way. Pages with hand corrections are read and exact. Matching is case-sensitive and whole-word: "RICH" or a misread "Rlch" is not Rich (add an alias, or Tag this
  block…). A person with no display name answers to its key capitalised ("isaiah" → "Isaiah"); one with a two-part
  key (`tom-b` → "Tom B") likely needs a display name. A hand correction names a line id: a line Relink or Library Edit
  keeps keeps its correction, but a re-transcribe Reset (new ids) drops it silently (ignored, left in `_tags.json`).
  Removing the tag from the page (chip ×, bulk remove) drops its corrections there in the same write; re-adding the
  tag does not bring them back (the toast's Undo does, v3.31.0, until the next tag change). The
  first open of a tag page or the Tasks view after loading reads each corrected page once; until then those pages use
  the text alone. "Mentioned, not tagged" lists every page naming the person, including pages where the name is a
  different person (Not this person is per page, after tagging). The reader's scope bar shows only in the Library
  reader, not in the Editor. Copy agenda is clipboard only (no LogSeq write, by design).
- **Sketch lines (v3.24.0).** Not in this phase (spec E.8): recognising sketches automatically (a cluster of long
  strokes with no text), sketch-to-image export, and sketches in the LogSeq export (the graph export still strips
  every transcript line). A sketch is placed under the nearest text line above its ink only where the page's links can
  be trusted; elsewhere it goes at the end (move it in Library Edit). Ink is matched to lines by Y only (Relink, above),
  so on a page transcribed with a drawing in the batch the drawing is already in one or two text lines: Make sketch
  takes it out of them (both the reader's box and the Editor's Make sketch offer it with a warning naming the line,
  left there unless taken). The scan keeps at most 20 sketches per page (search, tag strips and `list_sketches` miss the rest). A
  letter-suffixed page can't take a sketch while its page number is loaded in the Editor. Make sketch refuses strokes
  not saved yet (Save first), and under Relink's guards (a Library draft, a transcript editor open, a pending Editor
  transcription, a Reset). Removing or deleting a sketch marks its ink Not text by default; "Transcribe it again" sends
  the drawing on the next Transcribe. Remove strokes… only unlinks. Strokes marked for deletion are left out of Make
  sketch. A Reset is refused while its page can't be read (its sketch lines would be unknown). A sketch's tags come from block scope; a sketch whose label names a
  project is a root of that project (it covers only itself). The reader's Mark sketch / Add / Remove strokes need the ink on
  screen: from the Text view they switch to Ink + text first (v4.0.0, LIB-05); the box itself has no label for the
  Editor's Ink roles view. Search's word matching of tags inside `has:sketch` is a substring of the tag's key, label or alias
  ("has:sketch 6226" finds 6226-001's sketches).
- **Retime (v3.6.0).** Exported to LogSeq: `mergeGraphStrokes()` keeps the published copy by id, so re-exporting a
  retimed page adds the new-time copy beside the old one in the graph. Offline-import dropping is unit-tested only (no
  pen in the Oct 2026 check). Before a save, Set time is undone with Ctrl Z (the Editor's undo stack, v4.0.0).
- **Delete lines and Not text (v3.20.0).** Library Edit keeps an emptied line as an empty line (only the Edit
  Transcription dialog treats it as a Delete). The Editor draws textless strokes like any other by default; the
  opt-in ◐ Ink roles view (v4.0.0, ED-10) shows Not text, sketch, unlinked and linked ink (no labels at sketch boxes). A line split off a saved
  line and then deleted has no ink to settle (its strokes stay with the first half). Claude's `delete` op only unlinks, and its edits don't update a page also loaded on the canvas (the
  Editor's save never writes a stale link back, but that page's Transcribe skips the unlinked ink until it is
  reloaded). A deleted line of an unsaved run whose batch is unknown (a result from before v3.20.0 in memory) only
  unlinks its ink. Unverified with a real
  MyScript run: deleting a line of a run not saved yet (unit-tested only).
- **Tasks (v3.4.0).** A task's date is its page's capture days (stored `lineId`s are unreliable before Aug 2026);
  since v5.0.0 its own line's day where the page's links are trusted and the capture-date index has `lineDays`. Its project is the project number nearest it in the transcript (`projectHint`, v3.6.1: its own
  text, then the lines it sits under, then any earlier line) when the page is tagged with that number, else a
  project tag whose number is written nowhere on the page, else the page's only one (not under a line naming a person);
  otherwise none. An untagged number never counts (OCR misreads digits). Only transcribed pages have tasks. A tick in
  the app doesn't change the ink. No ink snippet on hover, no LogSeq copy or sync of tasks.
- **Print (v3.8.0).** To a printer through the Windows print dialog (`print:toPrinter`, preset to the sheet; never
  silent: print-to-file drivers hang). Don't test it by opening print dialogs on Josh's desktop (it stalled his other
  Electron apps); Josh confirmed it on a real printer 2026-11-02. PDF: rendered in main by `printToPDF` from a hidden, script-less window, so the document's
  `@page` is the sheet; keep everything the document needs inline. Ink is a column-tall figure and text flows in CSS
  columns (see CHANGELOG, "Print to PDF"). The print list (header **Print**, or the dialog's notebook panel) is session-only and gathers pages
  from any notebook; one sheet layout per job, so a mixed Letter + A5 list prints 1 per sheet. 2 per sheet is side by side only; no sheet numbers.
  Preview (v3.9.0): the real PDF, rebuilt on every change from pages read once per dialog, so a redraw takes longer as
  the list grows (not measured past a handful of pages); a list with selected strokes is unchecked in the app. Line width is millimetres on the sheet (`lineWidthMm`), not a multiplier, so shrunk pages print
  as heavy as full-size ones. The thinnest settings (Fine at 0.05 mm has lines of 0.01 mm) were not tried on paper; a printer may drop them.
  The Editor's selected strokes go into the print list (header Print, or the dialog's Selected strokes section) and print
  from memory (`lib/print/print-selection.js`), each on its page's full paper, as ink only (a transcript can't be matched
  to a selection); a floating pasted copy has no page and is skipped. An item is a copy taken when added: later canvas
  edits don't reach it, and the list is session-only like the rest.
- **Relink (v3.21.0).** Checked by unit tests with MyScript mocked; not yet run against real pages or in the running
  app (it needs MyScript requests, which wait for Josh's OK). A line stored out of place (3017/180) is offered as a
  "moved" confirm row and keeps its place when linked; reorder it by hand if wanted. A moved reading below 0.60
  stays no ink plus ink left over, where "Add as new line" would duplicate it. Confirm rows start on Link. One MyScript line covering
  two stored lines (the reverse of a line merged by hand) stays a confirm row for one of them; the other is no ink.
  Joins take at most 3 consecutive MyScript lines. Word fixes are offered for one word
  read as another only (not for added or missing words), and only when the two are plausibly the same word. The review queue is session-only; the MyScript runs behind it
  are cached in `<userData>/relink-cache/` (never pruned, one small file per page) and a second Run costs nothing.
  Make sketch on leftover ink (v3.24.0) makes ONE sketch line, labelled "Sketch", from every row marked so. **Ink is
  matched to a line by height (Y) only**, here and in Transcribe (`strokesIntersectingLine`): a sketch drawn beside or
  among text lines is sent with them, MyScript folds it into tall line boxes, and one or two lines take the whole
  drawing plus the notes written beside it (3017/124: lines 11-12 took 891 strokes, lines 13-32 none). Make the
  drawing a sketch line first (v3.24.0: Editor, select it → ⋯ → Make sketch…, or the reader's Mark sketch): its ink is
  then linked and never sent again; then Relink the page or Relink selection on the text. X-aware matching
  (MyScript's word boxes) is an open idea. A letter-suffixed page (P151b) is refused while its page number is
  loaded in the Editor (the canvas can't tell P151b from P151); Library Edit and the Pages tab's canvas sync have the
  same blind spot for suffixed pages. The spec counted 100 unreliable pages; the data folder has 99 now
  (84 in JPI Dotted). Decorative ink is held back by Deselect Decorative's detector as it stands: what it misses (a
  table's rules that aren't underlines or boxes) is still sent, and what it takes is held back as a whole (untick
  "Mark them Not text" to leave it unlinked; send a stroke anyway with Relink selection). Relink selection works on one
  page at a time, refuses a page with unsaved changes, holds nothing back and caches nothing (each pass is one
  request). On a page already linked, a line a pass doesn't link keeps its `yBounds` only while some kept ink still
  links to it.
- **Re-transcribe (v3.17.0).** Reset is refused while only part of a page is on the canvas; ink left out of the new
  run (a drawing) ends up unlinked.
- **Claude's transcript edits (v3.18.0).** Work only while the app is open with "Allow Claude to edit transcripts" on
  and the MCP has `SMARTPEN_MCP_WRITES=1`; refused while any transcript editor is open on the page. Text, indent, order
  and lines only, never ink or task state. A 504 after 30 s may still have landed (re-read before retrying). Undo keeps
  the last 20 edits per page and only while the page is still at the revision the edit wrote.
- **Duplicate stroke ids (v3.18.0).** Pages saved before the guard can still share ids; they are counted from the
  capture-date index and cleaned only from Settings → Maintenance (preview first), never silently.
- Main-process and renderer tracing is behind `lib/debug.js` (`localStorage['smartpen-debug'] = '1'`, or the dev
  server). Never log MyScript keys or the HMAC, not even fragments.
- Timeline: no transcripts on cards (stored `lineId`s are unreliable); `SESSION_GAP_MS` is a constant.
- The Editor's Review copy (v3.10.0) copies the transcription run waiting there, not the page's saved
  transcript: after a partial re-transcribe it holds only the new lines (Edit Structure makes it the whole page).
- **Neo page backgrounds are a spike** (books 388 and 3017 fetched; see [docs/CHANGELOG.md](CHANGELOG.md), "Neo page backgrounds"):
  no thumbnails, opacity control or export support; fetched by script only; images are Neo's, so keep
  `pages/_backgrounds/` and any real-handwriting screenshots out of commits.
- **Live pen window** (Dec 2026). The Editor still draws a stroke only at pen-up. The window goes with the pen, so with the
  pen off, Transcribe is in the Editor. Decorative ink it leaves out isn't flagged: it counts as untranscribed, and a
  Transcribe in the Editor with nothing selected sends it. Bluetooth delay was not measured.
- **Planner (Josh, 2026-09-30; ordered December 2026).** Column transcripts and events are specified in
  [PLANNER-COLUMNS-SPEC.md](PLANNER-COLUMNS-SPEC.md) (draft). Built: page dates and the Timeline's Planner column. It shows the week
  pages only (month boxes are dated but shown nowhere), ink only once saved, a page's display rotation ignored, and under a
  tag filter a tagged page's whole column. With week pages out of the list, ink in a week page's To Do box or between
  days shows only in the Library. `|` and arrows are drawn, not read. One layout (`neo-weekly`) is known. Earlier notes: Considering the 2027 Neo Smart Planner (the 2026 Pro is book
  `3_1012_3207`, not imported). Its `.nproj` encodes each hourly slot as `ws_YYYYMMDDHH`, so a stroke → date/hour is a
  rectangle lookup. Calendar sync to Microsoft 365 would still need recognition (MyScript, batched), a confirm-before-create
  step, duplicate protection, and a write path. **Start with the `.ics` export** (no sign-in or IT approval) or a Power
  Automate flow; Microsoft Graph with in-app sign-in is the heavy option and may need JPI IT consent. Neo's own
  phone-app sync can't share the pen with this app.

## v4.0.0 (the v4 review's Wave 3)

- **Editor undo stack.** Covers save-later edits, copies and Decorative (50 steps); saved-now actions never are. A
  save drops only its pages' entries. The amber dot clears when undo lands on the clean point; anything else that
  marked the canvas unsaved in between (pen ink, a merging load, Transcribe) keeps it lit, by design. Redo of
  Duplicate puts the copies back where they were first made (a later move isn't recorded).
- **Pen page lists** (Manage pen memory) are unverified on a real pen; protocol 2 only; the SDK lists at most 128
  pages per notebook; a pen page counts as saved when a page file with that number exists in any volume.
- **Stop connecting** (picker Cancel while connecting) is unverified on a real pen. It aborts in the renderer (the
  GATT link is dropped; a late success is released); main had already handed the device to Chromium.
- **Import toast** reads each page the run touched once to count new vs already saved; if a read fails it falls back
  to "N strokes on M pages". Transcribe new sends only the strokes still on the canvas whose id wasn't stored.
- **Library Edit and the Edit dialog** are aligned (keys, Undo / Redo, Split, Save) but still two engines (D3: merge
  after 4.0). Ctrl Z inside a Library Edit field is the browser's own undo for that field; the pane's history records a
  line when it loses focus.
- **Timeline loads** still merge into the canvas without asking first (TL-08 is answered by the toast after the load,
  with Show only these pages; there is no "Clear canvas first").
- Over-300-line components remain (CLAUDE.md "Known limitations").

## Sheets (v5.2.0)

- **Title block SVG file**: text doesn't wrap or shrink, so a long project name runs past its box (fields placed on a sheet used as the block do). Masks, effects, fill patterns, line-end markers (arrowheads) and embedded fonts are left out; export
  text with a common font or as outlines. Its colors print in PDF and SVG; a PNG is gray. No real title block has been tried yet.
- **A sheet as a title block** is laid at its own size: made on 24 × 36 it can't be used on another size, and a smaller sheet goes bottom right. "Room it
  needs" is guessed for a strip at the right; set it by hand for another shape. Sheets using a block don't follow it until Update it is pressed on each.
- **Paper size** is in inches only, 4 to 100 a side; a very large PNG is offered only at the resolutions that fit in one picture.
- Typed text is one paragraph, with no line breaks of one's own; it isn't edited on the sheet itself but in the properties.
- **Handwriting**: letters are read only from a page in the standard layout, which has no place for the backtick or accented letters; those are written in Arial. Another layout is a
  change in code (`letter-page.js` takes one, nothing offers it). One set of letters for a data folder.
- Letters stand side by side by their own width: no kerning and no joined writing. A copy written larger than the others stands out; leave it out in My letters….
- The strip, captions and titles under items stay in Arial, and handwritten words are not among the items whose lines are set together.
- No font file for other programs. Files hold handwriting as lines, so its words can't be searched or selected in a PDF.
- Strip text is fitted with Arial's widths; other scripts are estimated.
- A known length scales the whole item by one number, so a sketch drawn out of proportion is right only along that length.
- A title's words are the item's title on one line; long ones run on past the drawing.
- Measure gives real lengths only when both points are on one item with a known length.

- After a zoom, or a long pan far in, the ink is stretched or missing at the edge for a moment, up to a second or so on the densest pages, until its picture is drawn. The window doesn't wait for it.
- Zoomed out, the ink on screen has fewer steps between line widths than the print. PDF, PNG and SVG are always drawn in full.
- While resizing, the ink is a stretched picture; it is drawn sharp on release.
- The X / Y / W / H boxes change when a drag ends; until then the numbers are under the item and on the rulers.
- The paper doesn't scroll by itself when a drag reaches the pane's edge; the wheel works in the middle of one.
- A gap to a neighbor is measured to the ink's box, so a slanted drawing can look further away than its number.
- Snaps can't be set per sheet; `spacing` and `grid` can.
- Strokes that share an id (old duplicates, see Clean up duplicate strokes) are hidden together.
- A loop or box doesn't light what it is about to take. A box can't begin within 8 px of a stroke, where a click takes that
  stroke; begin it further out, or drag a loop. Keep only has no click for a single stroke.
- Zoomed out, lines under 0.12 px are drawn that wide on the screen, so very light, small items look a little darker than
  they print. Files keep the true width: at 25 % a small drawing has lines under 0.02 mm, not tried on paper.
- One-point strokes (pen dots) are drawn on sheets only; the Library, Timeline, Editor and Print still leave them out.
- Undoing a saved Set time or volume move means doing it the other way; sheets follow that save too. A moved sketch stays "strokes".
- Sheets of another data folder, or files from a newer version of the app, are not followed; the newer ones are named in a toast.
- An SVG's lines are strokes with a width, so a program that scales a drawing without its line widths changes the look.
- Checked in Chromium and MuPDF only: Illustrator and Inkscape were not tried.
- A page file changed outside the app shows on an open sheet only when the sheet is opened again, or a PDF is saved.
- The line width under "Keeps width" is fixed at 0.5 mm × weight; `lineWidthMm` is in the file but has no control.
- Two running copies of the app on one data folder: the last save of a sheet wins.

## v5.0.0 (Field Book)

- **A page whose lines aren't linked to its ink lists its whole page's tasks under each of its sittings** on the Timeline;
  linked pages list each sitting's own (`sittingTaskRows`). A task typed later, with no ink, shows under every sitting.
- **Slider tracks stay native white** on every background color (Pressure ink style and calibration, Print and SVG
  export options, View ▾).
- **Thin ink in thumbnails is faint on the dimmer colors** (Stone, Oat, Kraft): thumbnails are one simplified path at a
  fixed width.
- **Editor page labels** keep 11 to 15 px at any zoom and never run past their sheet, so on very small sheets they show
  only the page number, or nothing.
- **The Tasks view draws every row**: about 110 ms with 447 tasks, about 1.5 s with several thousand.
- **Saving still sends the page to main as an object** (about 45 ms for 1,000 strokes); only reads cross as text.
  Thumbnails are drawn again after each start (about 10 ms each, only those on screen).
- **The scan cache trusts file time and size.** A page file changed by another program that keeps both (a copy with
  times preserved and an identical size) isn't read again until Rescan.
- At 1200 px with the Editor's panel open, the tool row hides Decorative (in Select ▾), Delete (in More) and the rotate
  control, which has no other place in the Editor: close the panel to reach it. Zoom stops at 25 %, so a very large
  number of sheets can't all fit.
- A notebook with no cached page image is drawn in focus mode on a standard sheet, grown where ink runs past it.
- The home's tag cards and list ignore the notebook type filter, while tag pages and the Tags sidebar follow it.
- Not tried in the new look with a real pen or MyScript; the manual list is in TESTING.md, "Field Book (v5.0.0)".
