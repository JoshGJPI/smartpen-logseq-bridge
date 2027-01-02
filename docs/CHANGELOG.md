# Changelog and Design Rationale

Newest first. Each entry records *why* a change was made, what was rejected, and the
limitations it left behind; the code and `git log` say *what* changed, so per-entry
file lists have been dropped. Current rules distilled from these entries live in
CLAUDE.md (Invariants); the store and library map is in
[ARCHITECTURE.md](ARCHITECTURE.md).

## v5.4.0 — The planner's dotted pages, and sizes in the Timeline's View menu (January 2027)

- **Of a planner the Timeline lists only its dotted pages** (Josh: "just pages 140+"), whether or not the Planner column is on. That
  replaces v5.3.0's rule, which kept month pages in the list and brought the week pages back when no column could show them. The
  dotted pages are those after the last week, worked out from the planner's record, never a stored page number. View ▾ → All planner
  pages in the list lists the rest; it has a new key, so it starts off for everyone.
- **Dots are drawn on those pages**: JPI Dotted's grid, placed where this book prints it. JPI Dotted's image itself would sit about 1 mm
  off the writing. On screen only: prints and sheets of these pages still have no paper.
- Josh: the main ink is at times too zoomed in. **Page size** and **Right column size** are sliders over the widths that could already be
  dragged (one stored size each, so the edge and the slider agree), as a percentage of the usual one. Ink is drawn to its column's
  width, so width is zoom; a second scale on top was rejected. The sliders stop at what the window has room for.
- With the transcript beside the ink, Page size is the two together and is remembered apart from the ink alone, as its edge is.
- The right column may now be as narrow as 140 px (was 180).

## v5.3.1 — The planner's hours on every day (January 2027)

- Josh: the hours should show whether or not notes point at the day. They were drawn only for days with planner ink, so other days had an
  empty column. Now every day with a heading that a planner covers shows its hours, blank if nothing is written. Not under a tag filter.
- **The side column has no scroll bar of its own** (Josh: one scroll for the whole feed). A column taller than the window moves with the feed
  and sticks once its bottom shows.
- The printed hour labels are about 20 % smaller.
- Runs of days with nothing written stay one line: no headings are added for blank columns.

## v5.3.0 — Planner notebooks and the Timeline's Planner column (January 2027)

Josh's 2027 planner (book 3346) arrived; he traced its printed lines and asked to see each day's column beside that day.

- **Dates are counted, not stored per page**: the first Monday and first month of a small record (`pages/_planners.json`), so next
  year's book is a setting. Steps are calendar days through `Date`, never milliseconds (clock changes).
- **Per book key, not inherited by a volume**: another copy is another year. Not a notebook "type": those are free words for filtering.
- **The printed column is drawn**: Neo publishes no images for this book, and a year's own images would show other dates.
- **Checked against Neo's 2026 Pro file**: all 4,477 dated boxes. It showed that a month's rows share one height, also when it has four weeks.
- **A day with planner ink gets a heading** even with nothing written on it, up to 90 days ahead, while the switch is on.
- **Week pages leave the Timeline's list while their columns show** (Josh: the same ink appeared twice). Only the list: the strip, the
  counts and the loads stay whole. They stay listed when the window is too narrow for the column or a page can't be read.
- **Retraced printed lines are left out**, or the traces would fill every day of the first week.

## v5.2.0 — Sheets: typed words in your own handwriting (December 2026)

Josh wrote out his letters, three of each, so that typed words can look like the ink beside them. Rules: [SHEETS-SPEC.md](SHEETS-SPEC.md) "Handwriting".

- **Strokes, not a font**: his letters keep their pressure and take the sheet's line settings, and any number of copies can take turns. A font would be outlines of one weight,
  and swapping copies depends on each program's support. It remains an idea for use outside the app.
- **The copies take turns by a seed on the item and a count for each letter**, not by position: typing on, or an edit further along, leaves the rest. Rejected: storing which
  copy each letter has (it goes stale with every edit) and a new draw each time (the print would differ from the screen).
- **An open sheet follows the letters, frozen sheets and title blocks keep copies**, the same rule as for pages.
- **File version 4 only when handwriting is used.** Older apps would print the words in Arial without saying so.
- **Reading the page**: the columns and rows are found from the ink, then every stroke goes to the nearest slot. His page gives all 89 characters three times. Of 150 ordinary
  pages tried none passes: too few slots filled, too much ink beside them, or copies unlike each other (his 2 %, the nearest other page 22 %, refused from 12 %).
- **Signs beside the columns** (2026-12-30): Josh added `= ~ + ; * $ %` and ≈ in the room left on the page. They are `extras` in the layout, each copy with its own
  spot, and a stroke goes to a sign only when that is nearer than any letter, so the letters read as before. That makes 97 characters.
- **Letters built in** (2026-12-30): Josh asked not to read the page in every data folder. His letters come with the app from a file git ignores
  (`stores/built-in-letters.js`): the repository is public, and a whole alphabet of someone's handwriting should not be.
- **Thick and thin is set from the letters' own force.** With Fine nearly every letter came out at the full width, since he presses hard when lettering.
- Checked: screen and SVG have the same paths; PDF and PNG differ in 60 of 58,000 ink pixels at 150 dpi.

## v5.2.0 — Print: thinner lines for drawings (December 2026)

Josh printed an enlarged Pressure ink drawing at the lowest Line width, 0.20 mm, and its hatching still filled in to black.

- **Enlarging was not the cause**: line width on the sheet is the same at any size. The app's Pressure ink settings are made for
  handwriting, up to 2.2 Ncode units: at 0.20 mm the hardest press still printed 2.1 mm wide.
- **Line width goes down to 0.05 mm** (was 0.2). The 0.5 default and saved values stay.
- **Thick and thin**: how Pressure ink prints, as on Sheets (`lib/line-styles.js`, shared): Fine, Medium, Brush, or *My Pressure
  ink settings*, the default. It thins a drawing without making the handwriting beside it hairlines. Saved as `pressureStyle`; the
  dialog shows it only when the pages it has loaded hold Pressure ink. Preview, PDF, printer, project bands and sketches in Text
  all take it from `buildJob()`.
- Defaults print as before: the same document, byte for byte, on 6 invented pages at 4 settings each.
- Fixed on the way: on a page enlarged some 20 times (a few strokes with no paper to go by) a very thin line was rounded to no width.
- Compared on a dense invented drawing (PDF, 300 dpi): his settings at 0.20 are solid black, at 0.10 mostly so, at 0.05 the strokes
  part; Fine at 0.20 keeps strokes apart and the shading dark; **Fine at 0.10 shows separate strokes best**; Fine at 0.05 is
  pale. Fine at 0.50 looks like his settings at 0.10. Not tried on paper.

## v5.2.0 — Sheets: any paper size (December 2026)

Josh asked why the size was a list. It needn't be: a sheet now has a typed width and height, and the common sizes only fill them in.

- **The file holds `w` and `h`, no size id and no `landscape`**: width first already says which way it lies. Changed before the merge, so no
  file in the old form exists and none is read (`damaged`, never guessed at).
- **4 to 100 inches.** Below, a border has no room; PDF programs stop at 200. Something else typed stays in its box, marked, and the sheet
  isn't made: quietly going back to the old size would print the wrong one.
- Doubles in the old list (24 × 36 and ARCH D) are one entry with both names.
- Checked: PDFs of 22 1/2 × 13.37, 4 × 4, 100 × 100 and 4 × 100 are one page of exactly that size.

## v5.2.0 — Sheets: smooth zoom, and the open issues (December 2026)

- **The ink on screen is drawn in a worker, as a picture per item.** Two copies of the densest page (P56, 4,665 strokes) are 142,000 runs at
  print detail; as SVG every zoom step took 4 to 10 s to show on a busy machine and the window froze meanwhile. Now the picture
  is stretched while zooming and drawn again when the zoom rests: the longest gap between frames went from 4 s to 0.14 s.
- Tried first and not enough: less detail for the size shown (3× fewer runs, kept), and stretching the SVG with layers of
  their own (smooth while zooming, then a 2 s freeze: the browser holds frames until the new tiles are painted).
- Fifteen items no longer lose their layers: the 12-item limit is gone. With the pane covered over four times, pictures hold only what shows.
- **Volume moves keep the transcript linked.** The links went when the strokes left the page; they are now taken from the source's save.
- **A save takes away the "not saved" toast** of an edit it wrote; its Undo no longer applied either.
- **One Export… button.** Save PDF and Export overlapped; Export opens on a full-size PDF.
- **The list's cards show the whole sheet**, not its first drawing.
- **Sizes 11 × 17 and 22 × 24** among the prints (Josh's request; 11 × 17 was there only as Tabloid).

## v5.2.0 — Sheets: your own ink as the title block (December 2026)

Josh wants title blocks in his own hand and has no Ncode paper near 24 × 36. A sheet can now be another sheet's title block, with typed fields
placed on it. Before, it took Export → SVG and importing that, and handwriting can't hold a project name that changes.

- **Fields are items on the sheet**, not a form in the title block: they are dragged to the box drawn for them, with the snaps, locks and undo there are.
- **The words go beside the drawing, not into its SVG** (`block.texts`), so a long name still wraps and shrinks. That needs file version 3.
- **A copy with Update it**, not a live link: a printed set must not change because its title block was edited, and a frozen sheet must be whole by itself.
- The ink still goes through the SVG cleaner: one way in for every block, and it is cleaned again on opening like the rest.
- Rejected: showing a field's value on the sheet that defines it (it would look like a finished sheet); a separate list of templates (a sheet already is one).
- Measured, 24 × 36: the saved PDF is 36.0 × 24.0 in with the block where it lay and its words as text; half size 18 × 12; SVG, PNG and Letter tiles alike.

## v5.2.0 — Sheets, slice 5: architectural sheets (December 2026)

A border, a title strip or one's own SVG title block round the drawing; a known length in a sketch gives it a drawing scale; titles
under items; Measure (M). Sizes and rules: [SHEETS-SPEC.md](SHEETS-SPEC.md) "Two scales" and "Templates". On a plain sheet only the
Template list, the Measure button and a folded "Title and scale" are new.

- **The known length is two points of the unturned page in Ncode plus feet**, not stroke ids: moving, resizing, hiding, Set time, a volume
  move and turning the page all leave it right without any code of their own.
- **Half size states its own scale** (1-1/2" becomes 3/4"). Rejected: "at full size", which is easily missed on the paper in hand.
- **The file says version 2 only when an item has a title under it**; an older app would print it without. Everything else opens as before.
- **An imported SVG is rebuilt, not filtered**: our own XML reader, then a writer that knows only drawing elements and attributes. Its
  style sheet is written onto the elements and dropped. It ends up in a document we rasterize and in the window itself, so nothing unknown
  passes. `<use>` bombs, nesting and made-to-be-slow style sheets are refused by count. Rejected: DOMParser plus a block list, and a library.
- **The title block is kept in the sheet file**, so moving the original never breaks a sheet; duplicate a sheet to use its block again.
- **Dashed line 1/2" inside the border** for Fit and snapping, so that a fitted drawing doesn't touch the border.
- Letter tiles draw the frame and titles once and refer to them, or an SVG logo would be in the file sixteen times.
- A ticked checkbox no longer takes the sheet's keys (M, Ctrl Z) until something else is clicked.
- Measured in saved files, 24 × 36: border at 1.500 / 0.750 / 35.250 / 23.250 in; 12'-6" at 1-1/2" = 1'-0" is 18.768 in over the ink, 18.75 plus
  the line's 0.018; half size 9.385 in, stated 3/4"; the Letter pages put together equal the PDF pixel for pixel; text stays text.

## v5.2.0 — Sheets, slice 4: smooth lines, dots, sketches, exports (December 2026)

Enlarged ink is drawn smooth, single taps of the pen print as dots, marked sketches and Editor selections can go on a sheet,
sheets follow Set time and volume moves, and Export… writes PNG, SVG, half size and Letter tiles beside Save PDF.

- **Curves through the recorded points** (`curve.js`), never moving one, and straight at a sharp turn, so hatching and corners
  stay sharp and nothing swings past its points. Screen and files share the paths, and an item's box still goes by the points.
- **Pressure widths change along the line**, in steps of at most 0.13 mm on paper up to 4×, none shorter than 0.4 mm. Finer
  steps (0.08, then 0.1 mm) looked the same and made zooming three to four times slower: the time goes into the number of
  separate runs, hardly into the curves.
- Cost, two copies of the densest page (P56, 4,665 strokes) all with pressure: dragging unchanged (95 % of frames within 8.5 ms),
  a zoom step 0.6 to 1.1 s where slice 3 took 0.25 to 0.6 s. A saved 24 × 36 SVG of it is 2.3 MB.
- **A tap is a round dot** as wide as its force (or the plain line). Only on sheets. **An item placed before stays where it was**:
  a dot outside its old ink makes the box larger, and `settle()` holds the ink.
- **References follow a save** (`follow.js`, `stores/sheet-follow.js`): what a page save will change is noted before it, applied
  after it succeeds, to the open sheet's own state and to files under the sheet lock. It can't fail the page save; a sheet that
  could not be updated is named in a toast. A moved **sketch** becomes the strokes it was made of, because a volume move drops line links.
  When only part of a page moves, page items stay with the old page and lose that ink; when the last of it goes, they go along, with
  what had left before hidden, so the sheet looks the same.
- Undo steps from before such a save are carried along too, or Ctrl Z would bring dead ids back.
- **PNG is written here** (`png.js`), not by the canvas: grayscale rows straight into the file with its resolution set. A canvas of
  24 × 36 in at 600 dpi doesn't fit in memory. Limits: 600 dpi, 320 megapixels, 30,000 pixels a side; the dialog offers what fits.
- **Letter tiles** (`tiles.js`): 1/2" margins, 1/2" overlap, cut marks at the middle of it, each page numbered; empty pages are printed
  too, so the grid stays plain to follow. **Half size** scales everything, line widths included.
- Fixed on the way: two saves of one sheet sent together could be written in the wrong order (the folder check ran before the lock).
- Measured: PDF 18 × 24 and 9 × 12 in, the tiles put together equal the full PDF pixel for pixel; PNG 7,200 × 10,800 for 24 × 36 at 300;
  a 14 in item 14.05 in with its line width, in the PNG and the PDF; dots equal in both.

## v5.2.0 — Sheets, slice 3: drag, resize, snap (December 2026)

Items are moved and resized on the sheet itself, several together, with snapping close to Excalidraw's (what Josh is used
to), rulers, align, space evenly, Tidy up and stacking order. A page can be dragged over from Add. Rules as built:
[SHEETS-SPEC.md](SHEETS-SPEC.md) "Snapping".

- **Nothing is written until the drag ends.** The sheet stays as it was and only a transform changes, so a drag is one undo
  step and one save, and Escape has nothing to undo. Arrow keys work the same: written on release, presses less than a
  second apart are one step.
- **Each item in a layer of its own**, not just the ones being dragged. Lifting an item only when pressed made the drag
  smooth but repainted the sheet at each end. Longest frame with dense pages on the sheet, median of three, lifted on
  press → always: drop 292 → 16 ms, a pan 475 → 42. A press took 158 to 442 ms; now 9 to 33 with two P56 (12 presses).
  Zooming still repaints (230 to 580 ms) and stays sharp; a press within a moment of a zoom can still wait up to 270 ms
  with two P56 (500 to 725 with five dense pages), and is quick again 3 s later.
  Above 12 items only the moved ones are lifted, to bound the memory.
- Measured while dragging (P56, 4,665 strokes, real mouse events, 120 Hz screen): 95 % of frames within 8.5 ms alone, over
  another P56, over four pages, and with all five moving; the longest 25 to 33 ms.
- **Edges to edges, centers to centers.** Excalidraw also takes an edge to a center; on a sheet of few items that hits by accident.
- **The left button selects, so panning moved** to Space + drag (as in Excalidraw), the middle button and the wheel. A box
  takes only what is wholly inside it, also as there.
- **A selected item can be dragged from under another**, and a locked one is looked through for a drag (a click still
  selects it), or a locked full-page drawing would block everything on it.
- **Bring forward goes past the next item that overlaps.** One place at a time often changes nothing to see.
- **Align with a locked item brings the others to it.** Tidy up that can't fit changes nothing; rejected: running off the sheet.
- Saved PDF: 2,670 points of four dragged items, one turned and one with a hidden title, all within 0.001 in of the sheet's numbers.

## v5.2.0 — Sheets, slice 2: hiding strokes (December 2026)

Double-click an item (or Hide strokes…, or H) and loop or click what should not print: a title beside a drawing, or all but
one drawing of a page. Bring back, Keep only, Hide written lines, Show all.

- **Ids on the sheet item, nothing on the page**: `hidden`, or `only` after Keep only. They differ in ink written later. Hide
  and Bring back keep the item's rule; bringing the last stroke back drops it, or later ink would stay hidden unexplained.
- **The ink that shows never moves**: `setShown()` writes the place down before the change and again after it, so an item
  whose page is later turned or gone is right too.
- **70 % of the length**, cut exactly at the loop. By points a slow start outweighed a long fast line. Nonzero winding, so a
  loop drawn round twice holds what it circles.
- **Refused: hiding the last ink that shows.** It would leave an item nobody can see. A page that loses its ink later gives an
  outlined box saying so.
- **The double-click is timed from two presses**: the sheet redraws between them and the browser's `dblclick` is lost. The
  350 ms after it take no press, or a third click hid a stroke.
- **Delete does nothing while hiding**: after a loop it reads as "delete these", and would have removed the item.
- **Faded items in layers of their own**: a loop repainted them too. Median longest frame on P56 (4,665 strokes) over
  another page: 158 ms before, 58 ms after. Following the pointer: 8.3 ms a frame (120 Hz). The strokes a loop is about to
  take are not lit: the path would be rebuilt with every move.
- Measured in a saved PDF: 15 strokes of a title gone, no other line segment moved (0.001 pt).

## v5.2.0 — Sheets, slice 1: sheet, pages, PDF (December 2026)

Spec and mockup: [SHEETS-SPEC.md](SHEETS-SPEC.md), [SHEETS-MOCKUP.html](SHEETS-MOCKUP.html). A fourth view beside the
Editor: notebook pages laid out on paper from 8 × 10 to 36 × 48 in and saved as a true-size vector PDF. Built for the
finished drawings; hiding strokes, dragging and snapping, smoothing and architectural sheets are later slices.

- **Its own destination** (`viewerMode` `'sheets'`, Ctrl 4; Ctrl 1 / 2 / 3 unchanged), never a mode of the Editor: moving
  or enlarging Editor strokes would mean rewriting their points. Ink written while it shows brings the Editor up, as from
  the Library; the sheet is saved on the way out.
- **Items are references** (page, place, look), so a sheet follows its pages. An item also stores `shown`, the part of the
  page that lay at its x, y when it was last placed: when the page gains ink the box grows but the ink that was there
  stays put, nothing is written just by looking, and an item whose page is gone still has its box.
- **Saved as they are changed**, half a second later, and at once on leaving, closing or a folder change (to the folder
  the sheet came from). A failed save is kept, shown with Try again, and counts for the close warning. A damaged file, or
  one from a newer version, is shown and never written over; unknown fields survive a save. Delete uses the Recycle Bin.
- **Closing waits for that save.** Main let a second close event (a double-click on ✕) end the app before the window had
  answered the first; it now ignores the second. The 1.2 s limit still ends it whatever happens.
- **One path per line width**: 24 paths for a page of 4,665 strokes. Widths in 0.04 mm steps keep them few.
- **Its own pressure styles** (Fine, Medium, Brush): the app's default is made for handwriting and fills hatching solid.
- **Freeze** copies the ink into the sheet file. Rejected: the undo stack covering it; Undo waits until Unfreeze.
- **Ctrl Z is the sheet's own** (100 steps, `lib/sheets/history.js`), apart from the Editor's stack of unsaved strokes.
- Measured from the app's own Save PDF: 24.000 × 18.000 in, one page, no images, an item set to X 2", Y 3 1/4", W 10 1/2"
  measured 2.000, 3.250 and 10.500 in.

## v5.2.0 — Review of Sheets and the volume move (December 2026)

### Sheets: small fixes from the review

- On this sheet: a row's actions sit beside its picture, so a row is about a third lower. The whole row still selects.
- "Enlarged" is now "Size" (80% wasn't enlarged); "Keeps line width" is "Keeps width", which fits the panel; a card says "landscape".
- Ctrl 4 with a sheet open goes to the list of sheets, as clicking the tab does.

### Sheets: from Josh's first try (30 December)

- **Hiding by a box**: a click beside the ink begins one and the next click ends it; a drag still draws a loop. The same 70 %
  rule, with all three tools. A click on a stroke still takes just that one. The first corner is kept in sheet inches and the
  open one follows the pointer from the window, so zooming and panning work in the middle of a box. A tool changed meanwhile
  is the one that counts; going to another item drops the box.
- **Lines for several items at once** (`setInkAll()`), one undo step, a weight drag too. The slider stands in the middle of a
  range: at either end, that end couldn't be chosen, since a slider says nothing where it already is. "Use all ink" changes
  only the items it speaks of.
- **Enlarging has a third rule, In between**: a line is √size times as wide on paper, 1.41 at 200 %, 2 at 400 %, 0.71 at 50 %. Josh:
  100 % looked right, and twice as thick at 200 % was too much. He chose it from pictures of all three.
- **New items: Fine, 100 %, In between**, sketches too. It replaces a flat 60 % with Thickens, which was never merged and made the drawing
  thin at 100 % too. Weight goes down to 25 %. Items on a sheet keep what they have, and typed words still thicken.
- `ink.grow` is `true`, `false` or `'between'` (`GROW`). Every reader asks `widthFactor()`: a test for truth would take the new value for
  Thickens. An unknown word is from a newer app and refuses the sheet, as with a pressure setting.
- At 200 % In between and Keeps width look nearly alike (1.41 and 1.25 times as drawn: Keeps width prints an ordinary line at 0.5 mm, not
  the 0.4 mm it has at 100 %). They part from there on: 2 and 1.25 at 400 %.
- **Lines under 0.12 px are drawn at 0.12 px on the screen.** At 25 % a small drawing was painted at 3 % strength at Fit and was
  gone. Rejected: 0.25 px, where 25 % looked like 60 %. PDF, PNG and SVG are unchanged: at 25 % weight and 40 % size every line is
  in the PDF, at half size too (MuPDF, 300 dpi).
- Fixed: hidden strokes were filled black instead of outlined in pink, since the ink became pictures.

### A page's rotation follows its strokes to another volume

`_orientation.json` is keyed by book key and page, and nothing carried an entry when strokes moved volume, so a page
turned to landscape came back on its side in every view. The save now carries it (`carryRotationsForMoves()`), beside
the tags.

- **When**: the page the ink lands on had no ink, no rotation, and no orientation picked by hand this session (Portrait
  included). Ink from pages turned differently decides nothing. The old entry is cleared only once the new one is
  written and the old page has no ink left.
- **A partial move too**, unlike tags: ink written sideways is sideways wherever it goes. The old page keeps its own.
- **Before Save** the Editor shows, transcribes and prints the moved strokes turned (`stores/canvas-orientations.js`);
  otherwise a Transcribe between the move and the save sent them sideways.
- Pages moved before this fix keep the orientation they have; turn them once by hand.

## v5.1.0 — Projects by number or name; project page print (December 2026)

### Timeline: project by number or by name; Points to pills open the tag page

From Josh's screenshots of v5.0.0: a Timeline entry's heading showed each project twice, the boxed number and then its
name ("2206-017 Port Lavaca & Gonzales"), which crowded the row when a page had two projects.

- **View ▾ → Projects: Number | Name** (`lib/project-label.js`, `stores/project-label.js`, localStorage
  `smartpen-timeline-project-label`, Number at first because the number is what Josh reads by). A project shows its
  number OR its name, never both; the other is in the chip's tooltip ("2206-017 · Port Lavaca & Gonzales"). A project
  with no name shows its number under Name. The name sits in the same outline as the number, in the body face (a name
  in bold mono read like a code). PRELIMINARY, people and topics are unchanged.
- **Where it applies**: the Timeline only, everywhere it shows a project: an entry's heading (`FeedPartMarks`, whose
  name beside the number is gone in both modes), the entry's open task list (`FeedTasks` → `TaskRow` `entry`), and the
  Points to today column. `TagChip` takes a `projectLabel` prop that defaults to Number, so the Tasks view, tag pages
  and the Library read as before; the one change there is the tooltip of a project chip, which now names the project
  too. The narrow "N notes point to today" list shows no chips, so it has nothing to change.
- **Points to today's tag pills open the tag's page**, as an entry's do since v4.0.3 (`openLibraryView({ kind: 'tag' })`,
  Back returns). Every tag chip there, not only projects, for one rule across the Timeline. The chip is a real button in
  a wrapper that stops its click, so the row (which opens the sitting it was written in) never fires and nothing nests.
- Rejected: a separate setting for the Tasks view and tag pages. Their group headings already pair number and name, and
  one switch on the Timeline is what was asked; the prop is there if they ever want it.

### Project print: only a project's blocks, as ink or as text

Josh asked that printing from a project's page print only the strokes of that project's blocks, with a choice between
ink and text, and the usual page and date above each section. **Print…** on a project tag's page (`####-###`,
`P####-###`) now opens the Print dialog with one *project item* per page (`lib/print/print-project.js`), and the
dialog's new **Project blocks** row picks Ink, Text or Whole pages (option `projectContent`, remembered with the other
print options). It extends the print list and job (a third item kind beside page refs and selections, read from disk
when it prints), so the preview, Save PDF and Print are the same PDF as always.

- **One rule for the blocks.** A page's blocks are `tagScope()` over `scopeLinesOf()` with the `_tags.json` hand
  corrections, and their ink is `strokesInBlocks()`, exactly what the tag page's Blocks list and its Ink view use; the
  print has no matching of its own. A page with no root (the number written nowhere) or no transcript prints whole,
  as the tag page shows it.
- **Untrusted links**: Text prints the blocks' lines (text scope needs no ink links); Ink prints the whole page's ink,
  as the tag page's Ink view draws it, with "Whole page: ink not linked to lines (Relink to narrow it)" in the heading.
  Rejected: guessing the block's ink by line position, which is exactly what the untrusted links got wrong.
- **Ink is stacked, like Text** (after Josh's first try: the first build printed each page's blocks on the full sheet,
  so a single line near the bottom of a page cost a whole sheet). Each block is cut into one horizontal band
  (`cutBands`): the page's full width, so indents keep their place, and the block's ink height plus about 2 mm. The
  bands stack under the page heading in block order with a dotted rule between, and pages flow on down the sheets,
  as Text does. Every band of a job prints at one scale (`bandScale`): life size, shrunk only if the widest band
  won't fit the column, never stretched. A band moves to the next sheet rather than split, and only one taller than a
  sheet is sliced (`sliceFrame`; an SVG can't break across sheets). Bands are cut in the page's upright frame (the
  display rotation applied to copies of the points), so a turned page's bands read upright. An untrusted page is one
  band of its whole ink, with its note. **No ruling** on bands: dropped rather than lined up, since a cut of the page
  under a cut of the paper image reads as noise and Josh asked for the ink alone. Whole pages still prints full sheets.
- **Text** prints each block's lines with their indent relative to the block's root, task boxes as their state
  (WAITING named, CANCELLED struck), and a dotted rule between two blocks of one page. Several pages flow down one
  sheet. **A sketch line draws its own ink** in place (the strokes linked to it, which Make sketch set by hand, so on
  any page, trusted or not), upright, about life size and shrunk only to the column, with its label above it when it
  has a real one (not the default "Sketch"). A sketch with no ink keeps its SKETCH label.
- **Headings**: page name and the days the printed strokes were written (so a block from one day of a long page shows
  that day), plus a note when a page prints whole. Pages print oldest first by the first day written.
- Whole pages is the escape hatch: the items print as plain pages under the usual Ink / Text / Ink + text choice.
  Person and topic tags' Print… is unchanged (whole pages). The print document stays white and self-contained.

## v5.0.0 — Field Book: the new look, background colors and a faster Library (December 2026)

Josh liked how the app worked and found its look generic. Five rounds of mockups settled on a "field book": ruled rows,
a red double margin line, slab headings, plain text tabs with an orange underline. It was built on a branch as a test
build with its own profile (`SMARTPEN_PROFILE`, `npm run dev:fieldbook`) and invented demo data
(`scripts/make-demo-data.mjs`), in seven slices, each with a report. Spec, mockups and reports:
`docs/style-refresh/` (FIELD-BOOK-SPEC.md, reports/). The PageDoc format, sidecars, save, merge, transcription, pen and
MCP code are unchanged; `PAGE_DOC_VERSION` stays 2.0.

- **One set of tokens.** Every color, font, radius and shadow is in `src/styles/theme.css`; the 19 old variables became
  aliases, then about 1,300 hard-coded hexes in components were replaced. Three bundled fonts (Zilla Slab for headings,
  Public Sans for text, Overpass Mono for numbers and times), local files with their licenses, so the app works offline.
  Nothing under 12 px; text contrast at least 4.5:1, checked by a test. Hexes stay only where CSS can't reach: canvas
  drawing, ink role colors, page SVGs and the print document.
- **Header** as text tabs (Library · Timeline · Editor · Tasks with its open count) with an orange edge down the left of
  the window. Tasks became a tab like the others.
- **Timeline.** The left panel is gone there (it returns only while Search is open) and the Days tab with it. A month
  strip runs across the top: weekday, bar and number per day, weeks and months when zoomed out, with the old zoom, pan,
  drag-to-pick and arrow keys kept (`lib/timeline-range.js`, not a second set of rules). Day numbers sit in a date column
  left of the red line, sitting times under them. A Transcript switch shows each sitting's own lines beside its ink,
  taken from the page the feed already holds (`lib/viewer/feed-lines.js`; on an untrusted page the whole text with a
  note). One date control replaced the strip's own arrows (`lib/range-picker.js`). "Pointed here" reads **Points to
  today** (or the day's date). Today sits above the month.
- **Tasks.** Grouped by project with the **number leading** at heading size, the name after it only when there is one,
  then "4 TODO, 1 WAITING". A strip of open tasks by the day they were written (filled TODO, outlined WAITING), the
  oldest always named. Sort Newest first, **Oldest first** or Date in the task; Group by One list. WAITING tasks show
  **days waiting**, counted from the day written (nothing records when a task was marked WAITING, so "5+ days" on a page
  written over several days). A task on a page written over several days now takes its own line's day where the links
  are trusted (`withWrittenDays`). Task text opens its page with the line marked. "Overdue" is gone everywhere: a date
  written in a task still shows, as where it points.
- **Reader.** A pages panel at the left lists the open notebook's pages, newest first, from scan records only. **Focus
  mode** (`F`) fills the window with two pages side by side as large as fit; Pages `P`, Transcript `T`, Details `I` and
  One page `1` can be added, remembered on this computer; `Esc` leaves. It is the same reader moved, not a second one
  (`lib/viewer/portal.js`), so an unsaved edit, hover and ticks carry over. Page turns moved to the toolbar.
- **Editor.** The left panel is closed by default as a rail of three icons (On canvas, Transcripts, Pages), remembered
  apart from the Library's. One tool row above, one thin view bar below (`styles/editor-bars.css`); the canvas went from
  1012 × 736 to 1446 × 775 at 1500 px. Opening or closing the panel keeps the same ink in view
  (`lib/canvas-keep-view.js`). Page names on the canvas keep one readable size and fit their sheet
  (`lib/canvas-labels.js`). A finished Transcribe opens the panel on Transcripts.
- **Library home and tag pages.** Today's sections in today's order. Notebook cards list up to four project numbers with
  their names, open tasks, sketches, percent transcribed and pages to relink (`lib/library-facts.js`, from memory only);
  the home's Tasks shows the three newest open tasks as rows that tick. A project's page leads with the number.
- **Resizable panels.** The left panel (the Editor's apart), the Timeline's transcript, ink and Points to column, the
  reader's transcript and tags, focus mode's columns. Double-click resets. Sizes in localStorage.
- **Background colors** (Settings → Display): White, Grey, Stone, **Oat** (the default) and Kraft. Ink and text stay
  dark on every one; the sheet gets dimmer, never black. The Editor's canvas is see-through, so it shows the sheet's
  color; a printed page image multiplies onto it. Prints stay white paper: the print document never reads the tokens.
- **Ticking tasks on the Timeline.** "3 open" beside a page's name opens its tasks under the entry; a click ticks
  TODO or WAITING to DONE and back to TODO, with Undo. A completed task stays, struck through, until the list closes.
  The boxes in Points to today work too. Every tick goes through `changeTask()`. A task with no project shows its person
  where the number would be.

**A task in no project's block no longer takes the page's first project tag.** `projectOfTask()` fell back to the first
project tag on the page, so a lunch note under a person's name took a job number from another block.
`pageProjectFallback` now gives a project only when one covers the whole page (written nowhere on it), or when the page
has one number and the task is not under a line naming a person on the page.

**Performance** (reports/performance.md, an invented library of 446 pages and 446,000 strokes): a reload went from
1,260 to 400 ms, the Library home's thumbnails from 1,010 to 200 ms (elements from about 20,000 to 610), a 144-page
notebook from 1,230 to 270 ms, and reading a 1,000-stroke page from 45 to 8 ms. Thumbnails are one simplified path
(`page-svg.js` `simplifyLine`, about 40 KB instead of 400 KB, 1,000 kept instead of 150). A page crosses from main as
text and is parsed in the window (`storage:getPageText`); as an object it was copied point by point. The scan keeps its
records in `<userData>/scan-cache/` and reads only files whose time or size changed; Rescan reads all.

**The Timeline froze with two task lists open.** Every open list calls `noteTaskList()` when the store changes, and it
always set the store. A Svelte store announces an object even when it is the same one, so the two lists woke each other
forever. It now sets the store only when a row was added.

**Rejected:** the drawing-set look (title blocks, sheet frames), heavy filled selected tabs, a black or dark theme with
white ink (the colors stop at Kraft), and deadlines on tasks (no due dates, no "overdue", no grouping by due date).

**After the final test** (Josh, 2026-12-18; pen linking, live and offline import and Save PDF confirmed): every task box on
the Timeline ticks in place, the Transcript column's and the narrow Points to list's too, and an entry lists only the
tasks written in that sitting (`lib/feed-tasks.js` `sittingTaskRows`) when the page's lines are linked to its ink, plus
any task with no ink on the page; an unlinked page still lists its whole page under each sitting.

**Limitations:** slider tracks stay native white; thin ink in
thumbnails is faint on the dimmer colors; the Tasks view draws every row (slow with thousands); saving still sends the
page as an object. Not yet tried with a real pen or MyScript in the new look. Details in KNOWN-LIMITATIONS.md.

## v4.14.0 — Live pen window on the Timeline (December 2026)

Josh asked to see what he is writing on the Timeline while the pen is linked. Design, measurements and decisions:
[TIMELINE-LIVE-PEN-SPEC.md](TIMELINE-LIVE-PEN-SPEC.md). A read-only card in today, shown only while a pen is connected
and writing strokes dated today; on by default, with a Settings choice to switch to the Editor as before.

- **Live dots.** The pen sends a dot every 23 ms and a repaint of a full page takes 24–120 ms, so a dot goes by plain
  callback to a second canvas and draws one segment (about 0.01 ms). `processDot()` had a hook for this in the Editor,
  `canvasRenderer.addDot()`, that never had a renderer; it is gone, and the Editor still draws at pen-up.
- **Last in today.** It was first built at the top; Josh wanted the day in time order. Below the cards it starts out of
  sight, so the feed goes to it once when a sitting begins with today in view. Otherwise the feed never moves by itself.
- **Transcribe and the dialog.** Decorative ink is left out, and the Edit transcript dialog opens by itself on the result
  (Josh, after trying it; the button alone was the first version).
- **Rejected:** a floating window (covers the feed, ink at 60 %) and the Editor beside the Timeline (halves it, and
  `StrokeCanvas`'s window-level keys would be live twice).

**Two save changes came with it, for the Editor too.** Only ink a run sent is linked to its lines (a word added to the
row later was linked by Y though MyScript never read it), and canvas ink takes its links after a save (a second
Transcribe re-sent the page). The cost: an underline left out stays unlinked, so it counts as untranscribed.

**A line with a saved line's words is no longer dropped.** The duplicate check compared `yBounds`, which are millimetres
from the top of each batch, so "Action items" at the head of two batches looked like one line read twice: the save
skipped the second, and so did the Edit transcript dialog. Both now compare the saved line's linked ink with the new
line's place on the page. A saved line with no linked ink is still compared by its box. Lines dropped before this are
not recovered, but their ink was kept, unlinked, so Transcribe sends it again.

## v4.14.0 — One misread word no longer stretches a line down the page (December 2026)

Josh couldn't get JPI Dotted P116 to link: in the Edit transcript dialog "Plan to buy (3)…" lit most of the page,
and re-transcribing did the same. `parseMyScriptResponse()` places a line by matching each of its words to the next
JIIX word with the same label, searching forward without limit. A token with no JIIX word of its own nearby (a
misread like "13J" / "12)", or a word MyScript boxed in pieces) took a word of the same spelling many rows down: that
line ran from 25 to 127 mm, the search skipped past the words in between, and every later line was estimated past
the bottom of the ink (180–227 mm on a ~182 mm page). The relink cache showed the same damage on 3017/P52 and 1211/P37.

**Only a clearly broken result is parsed again** (Josh asked that pages that read well not change): the old match is
kept unless `implausibleLines()` finds a line taller than 3 median word heights (and half again its own tallest word,
so a big drawn word doesn't count) or a line wholly more than a word height past the ink. Then each line takes the
words between MyScript's own line-break entries in the JIIX words array, used only when those segments spell the
label lines exactly, one for one; otherwise a bounded match (a token looks at most a few words ahead, and must sit
within 1.5 word heights of the line's first word). In the re-parse an estimated line that would land past the ink
gets no position (0-0) instead of claiming strokes that belong to another line. The re-parse is taken only when it
leaves fewer implausible lines. Rejected: always re-parsing (would move links on pages that are fine today) and
clamping estimates to the page edge (stacks lines on one band). Whether real JIIX carries `"\n"` word entries is not
yet confirmed against a live response; the bounded match covers it either way.

`cachedRunValid()` also refuses a relink-cache run with an implausible line, so the three damaged entries are sent to
MyScript again on the next Send.

## v4.13.0 — Tasks follow the notebook type filter (December 2026)

Josh asked that a Work only filter keep Personal tasks out of Tasks, as it already did on tag pages
(v4.7.1). `stores/tasks.js` `visibleTaskRows` applies `inTypeFilter()` to `taskRows`; the Tasks view,
its chips, the left panel's groups (`shownTaskGroups`), the header badge (`openTaskCount`) and the
Library home's card all read it. `taskRows` stays whole for `currentTaskState()` and the tag pages,
which filter it themselves. Under the head a notice says "N tasks in other notebooks are hidden by the
Work filter" (counted over the state chips that are on) with **Show all tasks**. Unlike the tag page's
Show all, it doesn't clear the global filter: `tasksShownAllFor` remembers the filter it was clicked
under (session-only), and `lib/book-types.js` `effectiveTypeFilter()` lifts only that filter, so
changing the filter brings the task filter back by itself. While it is on the notice reads "Showing
tasks from every notebook" with a Work only button.

## v4.12.0 — Paragraph pages read as linked; "last night" (December 2026)

**Tall lines are judged by height** (`isTrustworthyTranscript()`, mirrored in `electron/ink-trust.cjs`). The pre-fix
test asks whether a link's Ncode Y overlaps its line's raw millimetre `yBounds` ±5. A line merged into a paragraph
spans most of the page in mm (Study Notes 3 P25: 9–108 mm), so every correct link "overlapped" and the page read as
pre-fix: no ink marks, no per-line days ("day written unknown"). A line taller than 15 mm is now judged as a whole:
its linked ink, in mm, must be about as tall as its `yBounds` (within 6 mm or 20 %). Pre-fix links to such a line are
about 2.4 times too tall, so they still fail. Over the data folder (194 transcribed pages) two pages changed, both to
trusted and both correctly linked (390v2/P25, 3017/P159); none lost trust. `TIMELINE_VERSION` 4 → 5 so the cached
`linked` / `lineDays` are re-read once. Paragraphs suit long-form writing (a tag's block is the paragraph, exports
read as prose); Merge (tick lines, Ctrl+J) already joins them in both transcript editors. Rejected: judging every
line by height (would change verdicts on short-line pages that are settled today).

**"last night"** is a date ref for the day before the line was written, like "yesterday" (`date-refs.js` `day`
rule). A note written after midnight points a day early.

## v4.12.0 — Sketches exported as SVG for reports (December 2026)

**`export_sketch`** (mcp/README.md "Exporting sketches for reports"). Josh wanted sketches in reports, resizable, which
the MCP could not give: `render_page { line }` returns a PNG for Claude to look at, and `format: "svg"` was removed in
v3.6.2 because SVG cost far more tokens than the PNG and Claude read it as text. The need here is different (a file
for a document, not a view for Claude), so SVG came back as its own tool that mostly writes files instead of
returning markup. Choices: units are mm on the paper with the root's width / height in mm, so a report places it at a
real size; the stored rotation is applied to the points, leaving no transforms or clip paths in the file; line weight
is held between 0.25 and 0.5 mm printed unless `line_mm` says otherwise, because a resize scales strokes too; plain
strokes are simplified (RDP at 0.08 mm) and written as relative moves, which cut real sketches to about a quarter
(80 KB to 18 KB for 317 strokes) and let them fit inline. Writing a file is new for this server, so it goes only to
`SMARTPEN_EXPORT_DIR`, set in the registration, which may not be in the data folder; nothing in the data folder is
ever written. Without it the markup comes back inline (capped at 40,000 characters a call), for Claude Desktop's HTML
reports. Rejected: returning SVG inline only (a dense sketch is too big for one reply), and a PNG-only export (doesn't
scale in a report; `png_dpi` writes one beside the SVG for tools that need it).

**`list_sketches` reports the sketch's own days.** `written` used to be the whole page's span, so a sketch drawn on
3 December on a page written 2–4 December read "2026-12-02 to 2026-12-04" (found testing it on 5444-006). The MCP's
scan now keeps each sketch's days from its own linked strokes' `startTime` (`store.js`, beside its stroke count;
MCP-only, a few day keys per sketch, never in the app's scan), and `from` / `to` match those days too. A sketch with
no linked ink falls back to its page's days. Rejected: `_timeline.json` `lineDays`, which gives only the earliest
day and only on a `linked` page, while a sketch's links are set by hand and always hold.

## v4.11.0 — Editor toolbars fit a laptop; Claude fills in project details (December 2026)

**Claude fills in project details** (docs/MCP-WRITE-SPEC.md "Project details"). Project tags had a Details form
(name, client, active, job) that was empty for most numbers, while the same facts sit in LogSeq and BQE, which Claude
can already read. A new MCP write, `set_tag_details`, sets them through the running app, like `edit_transcript`: the
MCP posts, the app plans (`lib/mcp-tag-details.js`) and writes with `setTagInfo()`, one `_tags.json` patch with the
toast's Undo. Josh chose projects only (2026-12-08): a person or topic type, PRELIMINARY and a page's tag list stay a
click, so the rules "nothing is typed without a click" and "no tool assigns a PRELIMINARY block" stand. Only numbers
already tagged in the app are accepted, so Claude can't add a project. It has its own switch in Settings → Claude
(transcript edits and project details are different permissions); the one endpoint runs while either is on.
Rejected: a logged `undo_tag_change` (the toast's Undo and the before-record in the answer are enough for a few
fields) and a dry-run revision (fields merge at apply time). `list_tags` now shows a project's `name` and `active` in
the full list, so Claude can see which numbers still lack details.


**One title row, page tools below, fold to fit.** On a laptop with the left panel open the Editor's two top rows ran
past the pane: Transcribe, Save and Export were cut off, and only part of the tools row scrolled. Compared in
docs/EDITOR-TOOLBAR-MOCKUPS.html: (A) fold the overflow into ⋯, (B) shorter labels by width, (C) one row on top
with the page tools moved to the bottom bar, (D) a tool rail down the canvas edge. Wrapping to a second line was
ruled out (it takes canvas height, and the row would reflow under the pointer). Josh picked C, with Decorative kept
on the top level (used as often as Transcribe). Now the title row holds Select ▾ (Select all / none, Close all
pages), a 🔍 that opens the find box, the count, the selection tools and Undo / Redo / Transcribe / Save; Tags,
rotate and Export sit on the bottom bar beside Pages ▾. The canvas gains a row of height.

Neither bar wraps; both fold to fit (`lib/fold-to-fit.js`, a Svelte action with a ResizeObserver and a
MutationObserver, refitting once per frame). An element marked `data-fold="N"` hides, highest N first, until the
row's in-flow children fit; `data-folded` is an attribute Svelte never writes, so a re-render can't undo a fold.
Only things reachable another way fold: Volume, Set time…, Edit points, Make sketch… (all in More ▾; Edit points
was added to the list for this), Reset view and the Order switch (both added to Layout ▾), the "Editor" title (the
header's destination switch says it), and label text whose icon and tooltip stay (Undo / Redo descriptions,
Transcribe's count, Ink roles, Pressure ink style, Tags, the rotate arrows). The stroke count is `data-fold="0"`:
it folds only when the open find box would otherwise push Save off. Fit was checked down to an ~800 px Editor
(a 1280 px window with the left panel open). ActionBar's window-width media queries now apply only outside
the Editor; in the pane the fold decides, by the pane's width.

**Ctrl L folds the left panel** (Josh asked for Ctrl L or Ctrl ←). Beside `[`, which stays. Ctrl L was free: no app
handler, no Electron menu accelerator, and no address bar for Chromium to focus. Ctrl ← was rejected: in every text
field it is "word left", it sits beside Alt ← (Back), and ← / → already turn the reader's pages. Like `[` it stands
down while typing, mid-IME, under a modal and when another handler took the key (`lib/left-panel.js`
`isPanelToggleKey`); listed in the `?` sheet and the chevrons' tooltips.

**The Timeline's Filter menu stays in the pane.** It lined up with the button's right edge and was kept only inside
the window, so with the head's buttons wrapped to the left it opened 520 px leftwards, under the left panel. It now
fits the area its pane shows (`lib/menu-placement.js` `popoverBounds`: every overflow-clipping ancestor and the
right pane, `.canvas-section[data-popover-bounds]`), nudged sideways by `horizontalShift` and narrowed to
`roomWidth` when the pane is smaller than the menu; refitted on window resize.

## v4.10.0 — Empty days with a header; "Pointed here" opens the Timeline (December 2026)

**Line weight matches page size, with a slider.** Stroke widths are fixed in page units, but the Timeline and
reader fit each page to the pane, so a narrow frame (a small notebook: `max(66, ink width)`) was magnified more
and drew about a third heavier than a letter sheet (91+). `lib/ink-weight.js` `inkWeight()` multiplies every
width by `frameWidth / 91` (never above 1, never below 0.5), so wide pages are unchanged, times the View ▾
**Line weight** slider (50-150%); **Match page sizes** turns the automatic part off (`stores/ink-weight.js`,
localStorage). Applied in FeedStrip, PageInk and SittingInk only; the Editor and print keep their own width
rules and no stroke is touched. In the reader with no paper the frame is the ink's box, so a small cluster of
ink is thinned too (floor 0.5). Date-mark underlines are thinner (0.6, hovered 0.85).

**Hybrid empty days.** The feed used to show only days with ink, folding every run of empty days into
one "— nothing written" line (kept: a gap is information). Days a note pointed at, today when nothing
was written yet, and the day a jump landed on were then nowhere: a date mark's jump to an empty day
showed an empty feed, and "Pointed here" for a day not yet come was never seen. Compared in
docs/TIMELINE-EMPTY-DAYS-MOCKUP.html: (A) gap lines only, (B) a header for every day,
(C) the hybrid built here. B was rejected: a holiday or a Work-only filter becomes a column of "no
notes" rows. Now a day without ink gets a compact header (`FeedEmptyDay`: the date, "Nothing written",
TODAY on today, its Pointed here list open, or the column) when (`lib/timeline-feed.js`
`emptyDayMarks`): notes written on other days name it (`lib/pointed-here.js` `pointedDaysIn`, day refs
only, the same filters and tag scope as the list; week refs alone never keep a day), it is today, or
it is a one-day range's only day. When the range reaches the newest ink (the present), today and
referenced days up to 90 days ahead show above it (`feedSkeleton` `ahead`), so a deadline written
last week shows as its own day at the top. Newest first, the feed opens on TODAY (its ink, or
its empty header when nothing is written yet; else the range's newest day), the days ahead above it,
reached by scrolling up: they arrive after the feed opens (refs come from the
scan), so the feed keeps the start pinned until you scroll, click or type (a place returned to, such as
coming back from the Library, is pinned the same way), and scroll events before
then (its own jump, a day's ink loading) never grow the range (`lib/viewer/feed-start-pin.js`; the marks are `stores/feed-empty-days.js`). These headers read no page and change no range, tally or
load: the Dates tab still describes the ink; FeedEnd's "No ink in …" counts only days with ink.

**"Pointed here" opens the Timeline.**

A "Pointed here" row or card (the inline pill and the column) used to open its page in the Library at
the line. It now stays on the Timeline: the day the line was written, scrolled to and outlining that
page's sitting (`stores/pointed-here.js` `openPointedSitting`). The sitting is found at the click with
one page read, `lib/pointed-here.js` `writtenStartTime()`: the line's earliest linked ink on that day,
else the page's earliest ink that day. Before moving, the click checks the Timeline's filtered index (`filteredInkOnDay()`): the page must
have ink that day under the current filters (notebook, type, and the tags' blocks), so personal ink
never validates a day while viewing Work. Otherwise the view does not move and a short toast says no
strokes exist for that day ("with the current filters" when only the filters hide it). The jump is its own Back entry
(`pushCurrentView()`, as a date mark's), so Back returns to the day that was pointed at. A page the
filters hide is offered "Show it this time" by the feed, as for any focused sitting.

**Whole-page tags show their page; Text | Ink on a tag's Blocks.** A page tagged with a name written
nowhere on it (a poem tagged `poem`, a calc page tagged with its job) was one "Whole page (name not
written)" row with no text, so the tag's page showed nothing of it. A special case for `poem` was
rejected: the scope rule already says such a tag covers the whole page, only the display dropped the
lines. `lib/tag-scope.js` `blocksOf()` now fills a whole-page entry's `children` with every line of the
page (depth from its shallowest line), so the Blocks list and PRELIMINARY's To assign list show it with
their usual 12-line cut and "… N more". Nothing that reads scope (`wholePage`, `covered`) changed.
For ink, the Blocks heading has a Text | Ink switch (`stores/tag-ink.js` `tagBlocksView`, session
only). Ink replaces each block's lines in place with its handwriting, in the same groups and order:
`TagBlockInk` draws it with the Timeline's own `FeedPart` (strips around the block's ink, the rest of
the page grey, click for the whole page), from every day the block was written, not one sitting.
Which strokes are a block's is `lib/timeline-tags.js` `blockInk()`, built on `strokesInBlocks()`, the
rule `scopedStrokes()` (the Timeline's tag filter) now also uses, so the two never disagree. The block
is found again in the doc's own lines (`scopeLinesOf`, with hand corrections) by its root index; a
whole-page entry, untrusted links or a block no longer at that line draw the whole page, with
ScopeNote saying why ('changed' is new). Pages are read only while a card is near the screen, through
one `feed-pages` loader for the list (never the reader's page cache), and let go when far; a page
write (`lastPageWrite`) starts a new loader and the cards read again. Rejected: jumping to the
Timeline with the tag filter on (tried first in this release): it left the tag page and showed only
the ink written on each day, not a block's whole ink. Each group of the Blocks list (a day under
Last written, a page under Page order) folds from its heading, with Collapse all / Expand all; session
only, cleared on another tag. A folded group draws nothing, so in Ink its pages are never read.

## v4.9.0 — Send a sketch to LogSeq from a tag page (December 2026)

Josh asked for a quick way to put a sketch line into LogSeq, and asked whether the `sketch` page tag's page should
get a toggle for transcript sketches. No toggle: every tag page already has the Sketches strip (sketch lines in the
tag's blocks; for a topic like `sketch`, the sketch lines on its pages), and a page tag can't say which strokes are the
drawing. So the strip got the button instead, and the project pages and the `sketch` page get it from one place.

Each card in the strip has a **+** (on hover, only while a LogSeq graph folder is set). It sends only the strokes
linked to that sketch line (`lib/storage/sketch-graph-send.js`, never textless ink) through the existing
`exportStoredStrokesToGraphPage`, so it is additive and transcript-free like the Editor's Send to LogSeq. Strokes
already in the asset are skipped by id, so a second click or two sketches that share strokes never double ink.
It also copies the plugin's block, `{{renderer :smartpen-sketch, smartpen/B###/P##, minX, minY, maxX, maxY}}`, with
the sketch's own ink box (rounded outward to 2 decimals), so nothing has to be cropped in the Visualizer. The toast
says what was sent and offers Copy again.

Limits (unchanged from the graph export): an already-sent stroke is never updated (point edits, Pressure ink), a
retimed stroke is sent again under its new id, and deletions never reach the graph. Vol 2+ notebooks are refused
with a reason (the plugin keys assets by NCode book alone). The Editor's Send to LogSeq used to read a volume 2
stroke's book key as a number, get NaN and report the strokes as "no page info"; `groupCanvasStrokesByPage` now keeps
the key, so main refuses them with the same reason.

## v4.8.1 — Closed projects hidden in the Timeline tag filter (December 2026)

Josh asked for v4.7.1's closed-project toggle in the Timeline filter's Tags column too. Projects marked Active: No
are left out of the column unless **Show closed (N)** in its heading is on. It is the same preference as the Library's
Tags sidebar (`showClosedProjects`), not a second one, so the two lists never disagree about whether closed projects
are shown. A ticked tag always stays listed (`withoutClosedProjects` now takes a Set to keep), so a filter in force is
never hidden from the column that clears it. A shown closed project reads muted with a "closed" pill in the popup's
own greys. When every tag in range is closed, the column says so rather than "No tagged pages".

Not changed: the filter itself. Hiding a closed project's row hides only the row; it never takes the project's pages
out of the Timeline.

## v4.8.0 — "Pointed here" beside each Timeline day (December 2026)

Josh approved a mockup (docs/TIMELINE-REFS-PANEL-MOCKUP.html) for reading the notes that point at a day without
opening the collapsed "N notes pointed here" pill: a column to the right of each day, sticky beside the day while you
scroll through it. The **Pointed here** switch in the Timeline head turns it on (`pointedPanelOn`, localStorage
`smartpen-timeline-pointed-panel`, off at first); with it on, the inline pill hides, so the rows are said in one place.

Same rows as the pill (`pointedHereRows`, every Timeline filter, tag filter by block), so nothing new is parsed and
nothing is read from a page. New is each row's **block**, from the scan record alone (`lib/pointed-here-panel.js`):
the nearest ancestor line (as a task's `heads`), the line with its date words marked, and its deeper lines, at most 4
lines in all, then "+N more". Task boxes come from the record's `tasks` summary joined on `lineIndex` (v4.2.0): TODO,
DONE, WAITING; CANCELLED reads closed (grey box, struck through). They are read-only here; ticking stays in the reader
and Tasks (`changeTask()`). A sketch line shows its label and is never a heading or a task. The chips are the page's
tags whose block scope holds the line (`tagsOnLine`, the Blocks rule), so a two-project page shows only the project the
line is under. Groups: refs written before the day, **Sometime this week** (a week ref shows on every day of its week,
as the pill does) and **Written later** (a ref written after the day, "yesterday" written the next morning). A
past-tense guess keeps "?" and a dashed edge. Each day's column is headed "References Thu Dec 3 · N notes" (Josh
preferred "References" to the mockup's "Pointed at"; the switch keeps the feature's name, Pointed here). A day with no
refs shows nothing in the column, no heading and no message (Josh, after first use: the review's "Nothing written on
other days points at …" line was noise); the column's space stays, so ink cards keep one width. A card opens its page in the Library at the line (`openPointedLine`).

Layout: `FeedDay`'s section becomes a two-column grid only while the panel shows; the column's box is
`position: sticky` below the day heading and scrolls inside itself when taller than the feed (`--tf-view-h`, the
feed's height, set by `TimelineFeed`). `.tf-col` widens from 780 to 1120 px only then, and `pxPerUnit` subtracts the
column (300 px + 22 px gap), so ink cards keep their size. Under 1000 px of pane width the days keep the inline pill
(the switch's tooltip says why). FeedDay's loading / error / placeholder states moved to `FeedDayStatus`, so FeedDay
shrank (365 to about 325 lines) rather than grew.

Not done (the mockup's phase 2): an ink crop of the referencing line on each card; it would cost a page read per row.
A short day with many refs grows to the column's height, since the column lives in the day's grid row.

Also (commit f3839bc, no version bump): a Timeline card's "+N" after its three tag pills (`FeedPartMarks`) is now a button that
expands to every tag and back ("Show less"); the state is per card and session-only.

## v4.7.1 — Tag pages follow the notebook type filter; closed projects hidden (December 2026)

Josh asked that with the notebook type filter on (Work only, …) a tag's page stop linking to pages in the
notebooks it leaves out: a person's **Mentioned, not tagged** listed Study Notes and Printed Grid pages under
Work. Every list on a tag page (and the Untagged view) now reads only the notebooks the filter keeps: Tasks
(including "WAITING that name …"), Blocks, Sketches, Mentioned, not tagged and Pages, and with them the page count and
Print…. One helper, `lib/book-types.js` `inTypeFilter()`, filters anything with a `book` key (scan records, task
rows), the same rule (`matchesTypeFilter`) as the Library home and the Timeline. The heading says "Work notebooks
only · N pages hidden" with **Show all**, which clears the filter, so a short list is never a silent surprise.

The **Tags sidebar** (`TagNav`) counts only those notebooks too (`pageTagsInTypeFilter()` over the page-tag map,
then `tagStats`), and leaves out a tag with no page in them, except the tag whose page is open, which stays at 0.
Untagged counts the same way.

**Closed projects** (a project number whose details say Active: No, `lib/tags.js` `isClosedProject()`) are left out
of the Tags sidebar by default (`withoutClosedProjects()`); Active and Not set always show, and PRELIMINARY, people and
topics are never closed. The Projects heading's **Show closed (N)** / **Hide closed (N)** toggles them
(`showClosedProjects`, localStorage `smartpen-tags-show-closed`, off at first); with every project closed the heading
stays so the toggle is reachable. A shown closed project reads in muted text with a neutral "closed" pill (the shape of
PRELIMINARY's "to assign"), and the open tag always stays listed so marking it Active: No doesn't pull it from under
the reader.

Not filtered, on purpose: PRELIMINARY's To assign list and its sidebar count (hiding blocks still to assign would
hide work); the tag manager and the type-ahead (they name tags, not pages to read).

## v4.7.0 — A tag's details and Merge into… on its own page (December 2026)

Josh asked to see and edit a tag's details (name, aliases, client, …) where he reads the tag, not only in Manage
tags. The tag page now shows them under its heading (`TagPageDetails`): the fields with a value, the aliases as
small pills and the note, then **Edit details…** (**Add details…** when there are none), which opens the Manage tags
Details form in place (`TagDetails` with `bare`: no chip / ✕ header, Cancel in place of Revert, closed after a save
that wrote). One form and one write path (`setTagInfo`), so the rules (a project's type fixed by its number,
PRELIMINARY keeping only aliases and note, capitals kept) are the same in both places. The display name is not
repeated in the summary because the page's chip already shows it. A failed write now says so under the form's
buttons in both places, not only in the Activity Log. Rejected: editing each field in place (click-to-edit), which
would need its own save and conflict rules for one record that the form already handles.

**Merge into…** (`TagMergeButton`, beside Print…) merges the tag whose page is open into another, picked from a
list grouped Projects, People, Topics and named by label (`lib/tag-merge.js`). It is Manage tags' merge
(`mergeTags()`: one `_tags.json` write carrying pages, details and block corrections), so nothing new is written; the
store's `mergeTags` / `renameTag` only gained `{ toast }` so the change shows in the shared toast with Undo, as other
tag changes made outside Manage tags do. The confirm names both tags by label and lists the names the target will
also answer to, read from `renameTagInfo()` itself so it can't disagree with the write. After the merge the page
opens the merged-into tag, replacing the old tag in Back / Forward (`replaceNextView()`), since the old one no longer
exists. A proposal whose details say which job it **Became** lists that job first, on its own: "Became job" is
only a stored note (nothing else reads it), and merging the proposal into its job is how its pages move, with the
P-number kept as an alias of the job so lines that write it stay roots there. Never offered on PRELIMINARY, and PRELIMINARY is never a target (`renameRefused`). Rejected: merging the
other way round (another tag into this one) from the same button: "into" reads unambiguously only one way.

**Project names in the left panel** (`TagNav`): a project number with a Name in its details shows it after the
number, muted and cut short with …, so the list reads "4285-038 Komatsu Sinking Slab". People and topics already
show their display name there.

Limitation: leaving the tag page with the form open and changed discards the changes without asking (the Library's
routes ask only about transcripts).

## v4.6.0 — PRELIMINARY, a placeholder project (December 2026)

Josh writes notes before a job has a proposal or job number, and wants to give them the number later without hunting
for them. Plan and mockup: [PRELIMINARY-TAG-PLAN.html](PRELIMINARY-TAG-PLAN.html) (decisions D1–D8, approved
2 Dec 2026).

**One built-in tag, not a type.** `preliminary` is the only placeholder, always shown as PRELIMINARY (capitals, the
project colour, a dashed amber outline so it never reads as a real number), sorted after the numbers. A general
"placeholder project" type was rejected (D1). It is the one named exception to "a keyword is never a project":
`tagTypeOf()` says project, but `isProjectTag()` stays pattern-only (`isProjectLike()` covers both), so number
parsing, `projectKind`, `projectHint` and number suggestions are untouched. Its info keeps only aliases and a note;
it can't be typed, renamed or merged, and nothing can become it, because an assignment's undo and the To assign list
both rely on its one key.

**Capitals only.** A block's root is PRELIMINARY written in capitals as a whole word, or an alias as written (D2):
Josh's notes use "preliminary options" and "Preliminary Rule-of-Thumb Sizing" in ordinary prose, which must not open
a block. The same capitals suggest the tag (D7), beside the number suggestions, never applied without a click.

**Assigned only by hand, and then forgotten (D3, D4).** Every block still in PRELIMINARY's scope is To assign; a
number written in the block or already tagged on the page only ranks that number first in the picker (Suggested:
tagged on the page, written in the block, and the `####-###` jobs of a 4-digit client number written there, so
"(6014)" offers 6014-###; then Active; then All; a typed well-formed number is offered as a new tag; nothing else can
be typed in). A pick is ONE `_tags.json` patch through the usual `commit()` with the Undo toast: the number on the
page, the block's root line made the number's root (`blocks` add), and the line out of PRELIMINARY (`blocks`
remove), so the block leaves the PRELIMINARY page at once; no history is kept. Two refinements to the plan's wording:
- **The last block takes the tag off the page.** A tag with no roots covers the whole page, so removing the last
  PRELIMINARY root would have made the whole page preliminary. On the page's last block the same patch removes the
  tag from the page (its corrections go with it) and dismisses it as a suggestion there, so the capitals in the ink
  don't offer it again. A page tagged PRELIMINARY that never writes it is one whole-page entry: the number is added
  and PRELIMINARY removed (no dismissal: nothing there would suggest it). An untranscribed tagged page is a whole-page
  entry too, so every tagged page can be assigned.
- **A number that already covers the page is not narrowed.** When the page already carries the number and the number
  has no root there (it covers the whole page), adding the block's line as its root would shrink the number to that
  one block; the plan skips the `blocks` add then, and the block is the number's through the whole-page scope.

The click reads the page once for the root line's id (the list is built from scan text, which has no ids), as
`openScopeLine` does; if that line is no longer a PRELIMINARY root, the pick is refused with "The page changed. Try
again." No PageDoc is read before the click or written at all; older builds read an assignment as an ordinary number
tag with a block correction.

**Tasks follow the block (D6).** PRELIMINARY is in a task row's `projects`, last: `projectOfTask` picks the nearest
root, so a task in a PRELIMINARY block is PRELIMINARY's and, once assigned, the number's; with a number on the page
PRELIMINARY is never the fallback. `electron/task-summary.cjs` needed no change (hints are numbers only).

**Claude reads it, never assigns it (D8).** `list_tags` marks it `placeholder: true`; `list_tasks project:preliminary`
and search's `project:preliminary` work through the usual tag rules. No MCP write tool.

**UI.** `tags/PreliminaryAssignList.svelte` (To assign, shown by TagPages in place of Blocks for this tag only) and
`tags/ProjectPicker.svelte` (a combobox whose list is fixed-position, placed by `lib/menu-placement.js`, and follows
the field on scroll). The tag nav shows "N to assign" (`stores/preliminary.js`, the same list). TagInput offers "Add
PRELIMINARY" from "prel". Manage tags disables Rename and Merge into… for it; Details shows Aliases and Note only.
Not done: the reader's Tag this block… on a PRELIMINARY line does not run the assignment (docs/KNOWN-LIMITATIONS.md).

## v4.5.0 — Date marks on the Timeline (December 2026)

D7 limited the date marks to the Library reader; Josh reads the Timeline more, so the feed's sitting strips now carry
them too (docs/DATE-REFS-SPEC.md D7, revised): the same underline, tone and hover chip, and a click opens that day.

**Cost.** FeedDay already holds each page's whole PageDoc for its strips, so marks need no page read: the page's refs
come from its own lines anchored on the RAW `timelineIndex` entry (never the tag-scoped one), and the marks are worked
out only on a trustworthy page (`lib/viewer/feed-date-marks.js` `feedPageMarks`), memoised per doc, entry and turn. A
page with no date phrase costs one scan of its lines, and when no page of the day has a mark the page map passed to the
cards is the same object, so nothing re-renders. The switch is the reader's (View ▾ → Date marks, now offered on the
Timeline as well).

**Which marks.** A collapsed strip is the sitting, so it marks only dates whose ink is at least half in the sitting's
own strokes (`marksInSitting`; half, so a later correction stroke doesn't drop it, and a date written in another sitting
is never underlined in grey). Expanded to the whole page, every mark shows. A mark is drawn in the first strip that
holds its ink (`marksByView`), so it is focused and tabbed to once. The feed has no "N dates not marked" list.

**Clicks.** A focusable mark can't sit inside a `<button>`, so the strip body (split out of FeedPart as
`FeedStrip.svelte`, which brought FeedPart from ~320 to ~230 lines) is a `div role="button" tabindex="0"`: a click on
the ink, or Enter / Space on the body itself, expands or collapses it; a press that moves more than 4 px is no click. A
mark's click and Enter stop at the mark (DateMarkLayer), so they open the day and never toggle the strip; the cursor
is a pointer over a mark and the zoom glass elsewhere. Each strip's layer has its own hover slot (a shared one was
cleared by the other strips' layers).

**Back / Forward.** `openDateMarkDay` from the Timeline narrows the range to that day (the feed starts at its top).
Every Timeline view shares one history key, so the jump would have overwritten the current entry's place and Back
could not return to the day being read. Now a jump from the Timeline first copies the current entry
(`stores/view-history.js` `pushCurrentView()`, `recordView(…, { push: true })`); the jump writes its place into the
copy and Back restores the old range. Opening the day already shown adds nothing. Back also returns to the day that
was in view: `TimelineFeed` used to go back to a kept place only on mount, so a Back while the Timeline was showing
restored the range but started at its top; it now returns whenever the place matches the new feed (a place only
matches a new feed key when Back / Forward put it there).

## v4.4.0 — Date marks, Phase 3: marks on the ink in the reader (December 2026)

The part of docs/DATE-REFS-SPEC.md Josh cares most about: he reads ink, not transcript text, so the date has to be
marked on the strokes. In the Library reader (Ink and Ink + text; D7: on by default, nowhere else) a thin underline sits
under the strokes of each date phrase: teal for today or later, the muted brown for earlier, dashed for a past-tense
guess (D3). Hover or keyboard focus shows a chip above it ("Fri Oct 30 · written Tue Oct 27", "?" on a guess, "in this
line" when only the line could be found); a click or Enter opens that day on the Timeline (`openDateMarkDay`: through
`navigateTo`, so the unsaved prompt applies). A press that moves is a pan, and the mark's click never reaches
SittingHover (which would open the ink's own day). View ▾ → **Date marks** switches them off (`dateMarksEnabled`,
`lib/safe-storage.js`).

**Finding the phrase's strokes** (`lib/viewer/date-ink.js` `phraseStrokes`, pure): only MyScript lines are stored,
never its word boxes, so the phrase is found in the line's own linked strokes, in the page's reading frame. The spec's
fixed gap threshold was measured first on the real folder (83 trustworthy pages, 124 date phrases on lines with ink):
at its best setting it matched the text's word count on only 28% of lines, since Josh's gaps between letters and between
words overlap. Built instead: split the line at as many widest gaps as the text has word breaks, and trust it
(`words`) only when the gaps taken stand out from the widest one left (`MIN_CONTRAST` 1.25) and every word lands within
8% of the line of where its letters put it (`MAX_MISS`); else the clusters nearest the phrase in proportion (`near`);
else the whole line (`line`, "in this line"). What real pages needed on top, each found on a rendered sample: a wrapped
line's rows (two groups of letter strokes over 1.2 line heights apart) are read end to end; the next line's dashes and
dots linked to this one, a sparse row of its fragments, and a far speck at a row's end are left out as stray; each row
alone is tried too (a date line with the next line's ink linked to it); a dash is read both joined and apart
("schedule-just" written "schedule - just" shifted every later word by one); a line with under 0.45 strokes per letter
gets no mark (most of its ink is linked elsewhere; "Roof Trusses come tomorrow" has 7 strokes for 39 letters).
**Result** on that sample: 119 phrases marked (85 word for word, 34 near), 5 left unmarked; checked by eye, about 108
on the phrase's own ink, 4 partly (a struck-out word beside it, two weekdays written as one "Saturday/Sunday"), about 7
wrong, nearly all on lines whose stored links hold another line's ink (an insertion above, a mis-linked row).

**Drawing**: `DateMarkLayer` renders in a new `<slot {viewBounds}>` inside PageInk's content group, so a mark is in the
stored frame under the same single rotation transform as the ink (`markShapes` turns the reading-frame box back with
`unrotatePoint`). The chip (`DateMarkChip`) is HTML beside PageInk, placed each frame from the hovered mark's screen box
while one is hot, so it follows zoom, pan and turns and stays upright. **Cost**: marks are computed from the doc the
reader already holds (`docDateRefs`: the doc's own lines through `buildTranscriptionText` and `pageDateRefs`, anchored on
the raw index entry), one pass over the strokes for the lines that have a date, nothing for other lines; no page read,
no page-cache access, nothing during pen capture or Mark sketch, never in the Editor. **Untrusted pages** and lines
without enough linked ink: never underlined; the page's foot shows **N dates not marked ▾**, listing each with its day
(a row opens it). **Rejected:** the list in PageHeader (the spec's place; PageHeader and PageSpreadView stay their
size), and the chip on the transcript row in Ink + text (TranscriptLines is at the component guideline; not built).
**Limits:** no page in the data folder is turned, so turned pages were checked by turning one by hand (the marks follow
the ink); a line whose transcript differs from its ink (a struck-out word, an insertion) can mark a neighbour. Phase 4
(D8) would make these exact for new pages. Checked in the app on a copy of the folder with its own profile.

## v4.3.0 — Date marks, Phase 2: "Pointed here" on a Timeline day (December 2026)

The Timeline half of docs/DATE-REFS-SPEC.md: a day lists the notes, written on **other** days, whose dates resolve to
it ("Roof Trusses come tomorrow-install next week", written Thu Nov 5, under Fri Nov 6). Under each day heading a pill
**N notes pointed here**, collapsed to the count, opens to one row per line: how long before it was written ("1 d
before", "9 d", "2 wk", "3 mo"), the line with its date words marked, the page (`pageLabel()`) and the day written.
Week refs ("next week", "EOW") list under **Sometime this week**; a line that names both the day and its week is one
day row. A row opens its page in the Library at that line (`openScopeLine` → `openPageInLibrary`, so the unsaved prompt
and Back apply). **Rules** (`lib/pointed-here.js`, pure, over `refsByDay`): refs written on the day itself are left out
(they add nothing to the day's own sittings); month refs never list (D6, already out of `refsByDay`); a past-tense
guess (D3, "John called Wednesday" → the Wednesday before) stays, after firm rows at the same distance, with **?** and
a tooltip saying it is a guess: the row says when it was written, so a wrong day is visible, and leaving it out would
hide a real note about that day. **Filters**: `refsByDay` already keeps only pages in `timelineIndexFiltered`
(notebooks, type, tag); under a tag filter only lines inside the chosen tags' blocks count (`scopedLineSet`:
`lib/tag-scope.js` `pageScopes` over the scan text, with hand corrections through `scopeLines` when its lines line up
with the text), the same rule, by line, that the Timeline's strokes follow. No page reads; anchors still come from the
raw index. A row shows the day written, not the time: `lineDays` holds a day index, and a clock time would need the
line's strokes (a page read per row). **Rejected:** the pill inside the sticky day heading (FeedDay is already over the
component guideline; the list is its own `PointedHere.svelte` under the heading, two lines in FeedDay). **Limits:** the
feed shows only days with ink in the range, so a day nothing was written on (a future Friday) lists nothing yet; under
a tag filter a day with none of the tags' ink drops out of the feed with its list. Checked in the app on a copy of the
real folder (Nov 3 – Dec 2: 17 of 26 days have notes pointing at them; a row opens the page at its line).

## v4.2.0 — Date marks, Phase 1: a task's When (December 2026)

Josh writes "tomorrow", "Friday", "next week", "12/14" in his notes, and the app knows when the ink was written, so it
can work the day out (docs/DATE-REFS-SPEC.md, decisions D1–D7 settled 2026-12-01). **Phase 1** is the parser, the
anchor and the Tasks view's When; the Timeline's "Pointed here" (Phase 2) and the reader's ink marks (Phase 3) are not
built. **Parser** (`lib/date-refs.js`, pure): a narrow grammar on purpose, since a missed date costs nothing and a wrong
mark costs trust. It reuses `search-query.js`'s month table and date patterns but not its year rule (D4: a date with no
year is the occurrence nearest the day written, not the latest before today). Found on real pages and handled: building
fractions ("3/4 in", "1-1/2", "4/12 pitch": a smaller number over 2, 3, 4, 8, 12, 16, 32 or 64 is not a date), a
two-digit year (`search-query.js` reads "7/27/94" as 2094; here it is the century nearest the anchor) and a citation
("dated 7/27/94": a written date over a year from the day written is no mark). **Anchor**: a page can hold ink from
months apart, so each line is resolved against its own ink. `_timeline.json` entries gain `lineDays`
(`electron/line-days.cjs`, read off the raw text in the same pass as `extractCaptureDays`, cached by mtime + size;
`TIMELINE_VERSION` 3 → 4, so the first start re-reads every page once): per transcript line, the index into the
entry's sorted day keys of its earliest linked stroke. Measured on the real folder (406 pages, 161 with transcripts,
3,569 lines, 2,260 with linked ink): 100.7 KB → 117.8 KB. The renderer uses a line's own day only on a `linked` page
(an untrusted page's links are wrong), else the page's only capture day, else none (found, never resolved). **Rejected:**
a day key per line (bigger file), and anchoring on the filtered index (a tag filter replaces an entry's `days`, so the
indexes would point at the wrong days). The scan's task summary gains `lineIndex` (both mirrors) so a task finds its
line's refs; the spec assumed it was already there. **Tasks**: each row's `when` is the first firm date in its own line
(never its heads, D5; a past-tense guess like "called Friday" never counts, D3), shown as a pill ("Fri Dec 4", hover:
the phrase and the day written), **overdue** on an open task (TODO or WAITING) once the whole day / week / month has
passed, and a new Sort (Date written / When) orders each group. Nothing is stored: editing the text or re-transcribing
moves the When with it. On the real folder 5 of 143 tasks have a When today ("Send IFR set to city Friday", written
Tue Dec 1 → Fri Dec 4). **Limits:** `refsByDay` is built but nothing shows it yet; a page written before Aug 2026 that
spans several days gets no anchor until it is relinked.

## v4.1.0 — Search tab in the left panel; Ctrl K from any one-line field (December 2026)

Josh asked for Ctrl K into the search bar and whether Transcripts → Search could fold into it. **Ctrl K** already
existed (package E) but stood down in every text field; it now works from one-line inputs and selects (Ctrl K means
nothing there) and still stands down in a textarea / contenteditable, mid-IME, under a modal and with a transcript in
edit mode. **Search tab** (`search/PanelSearch.svelte`, mockup approved before building): the header dropdown and
Transcripts → Search already shared their matching, so a toggle between them would have switched nothing. What the
panel had and the dropdown lacked was a list that stays beside the page and isn't capped at 30. The dropdown's last
row ("See all N pages in the panel", Ctrl Enter) now opens a left-panel Search tab, in any destination, with the
query: pages only (decision), best match first (decision; a date-only query lists by ink, a facet-only one newest
first), the same `runSearch` over one shared `stores/search-context.js` with `limits: { pages: Infinity }` (new
`pagesTotal` on the result). A modal was rejected: it closes on a pick and hides the page, the dropdown's problem.
The tab joins the destination's tabs only while open (`panelSearch.open`) and leaves on Close, so the Library and
Timeline keep their heading. Transcripts is review only; Ctrl+Shift+F and its link open the Search tab.
`TranscriptSearch` and `SearchResultCard` are gone (the old card dated a page by its file write time; the new one
uses capture days). No data change.

## v4.0.3 — Tag pills open the tag page; Blocks expand and follow the sort (December 2026)

Three asks from Josh's testing. **Timeline pills**: a card's tag pill is a link-style `TagChip` (`onOpen`, no
aria-pressed) that goes through `openLibraryView({ kind: 'tag' })`, the route search and Manage tags use, so
Back / Forward and the unsaved prompt apply. **"… N more lines"** on a tag page is a button that opens the block to
every line, then "Show less" (session-only state; `tagBlockEntries` takes `maxChildren`, default 12, the list
passes Infinity and cuts with `lib/tag-block-groups.js` `visibleChildren`). Still scan text only, no page reads.
Print… prints whole pages, so it never truncated blocks and needed no change. **Layout follows the sort**: Last
written groups blocks under a day heading (newest first) with each block's notebook · page as a link line above it;
Page order groups under a notebook · page heading (a link) with the days beside it (`groupBlocks`). The old footer
is gone. Tasks panel unchanged. The Tags list in the left panel is larger (TagNav fonts and row padding). No data
change.

## v4.0.2 — After a save, the scan and the capture-date index read only the pages it wrote (December 2026)

Josh asked whether `_timeline.json` would last as the library grows. The file will (about 250 bytes a page: 100 KB at
406 pages, about 2.5 MB at 10,000; reading it takes milliseconds), but its refresh after every save listed the folder
and stat-ed every page file one at a time: 77–307 ms at 406 pages, several seconds at thousands. **Now** `refreshAfterSave(pages)`
passes its pages, and main (`electron/timeline-pages.cjs`) re-reads only those over the cached index, dropping a page whose
file is gone (a volume move's emptied source). The full pass still runs at startup, on Rescan, when the Timeline or Dates
tab opens, on a refresh without a page list, under `force`, and whenever there is no usable cache, so a file changed
outside the app is still picked up there. Main runs passes one at a time (`withTimelineLock`): each reads, merges and
writes the file. **Also fixed:** `loadTimeline()` dropped a call made while a pass was running (`loadInFlight`), so a
save during the startup pass could leave its page's dates stale until the next refresh; calls made meanwhile now merge
into one next pass (`lib/timeline.js` `mergeTimelineRequests`: a full pass covers any page list, lists join, force wins)
that they all wait for. **The scan too:** `refreshAfterSave` used to run the full scan, which reads every page file
(0.9–1.6 s at 406 pages, 216 MB, so 10 s or more at a few thousand). It now calls `scan.js` `refreshScanPages(pages)`:
main's `storage:listNamedPages` reads only the written pages (`readPageMeta`, the one record builder the full scan uses
too), and `patchScanRecords()` replaces their records in place, inserts a new page in scan order and drops one whose
file is gone; a page that exists but can't be read keeps its old record. The small sidecars (aliases, rotations, tags,
notebook types, retimed ids) still reload as before. An empty list, no scan yet, a scan still running after 5 s, or a
failed read all take the full scan. **Limit:** a change made outside the app (or by a writer that skips
`refreshAfterSave`) now shows only at the next full scan or full index pass (startup, Rescan, a data-folder change,
opening the Timeline / Dates tab for the dates), no longer at the next save.

## v4.0.1 — A task's project is its innermost project block (December 2026)

Josh's P187: both tasks under "15:00 P2026-071 Onsite Meeting" filed under 2002-105, a number written on a *sibling*
line. Causes: (1) `projectHint` came from text alone (P2026-071), which isn't a tag on the page, so `buildTaskRows()`
fell back to the page's first project tag; (2) merging a project that had no details into another dropped the merge
(`renameTagInfo` returned early without a source record), so the number was never an alias; (3) project scope
ignored aliases. **Rule now:** `projectOfTask()` walks the task's line then its `heads` nearest first and takes the page
project tag whose root comes first; a line is a root by naming the number or an alias, or by a hand add, unless removed
by hand. Siblings and earlier non-ancestor lines never decide. `buildTaskSummary()` (both mirrors) no longer falls back to
the last number on any earlier line. Merging a detail-less project now leaves its number as an alias. Hand corrections are
resolved in the renderer (`blocks`), so the scan summary is unchanged in shape. Limit: `heads` keeps the nearest three
ancestors, so a root four levels up is missed (falls back to the hint, then the first tag). Rescan to refresh hints.

## v4.0.0 — The v4 UI/UX cleanup: structure (November 2026)

Six read-only area reviews (25 Nov 2026) found 99 issues, merged into 28 cleanups in three waves, with five decisions
Josh accepted: **D1** keep the LogSeq export as "Send to LogSeq"; **D2** one page name, "JPI Dotted · P42" (+ "Vol 2"),
the raw key in tooltips only; **D3** align Library Edit with the Edit dialog now, merge the engines after 4.0; **D4** the
Timeline remembers excluded notebooks but always shows its filters as chips; **D5** Settings becomes a sectioned
modal. **Wave 1** (v3.31.0) fixed what lost work or misled: the data-folder box applied every keystroke, editors closed
without asking, dead controls, Create Page's Overwrite, suffixed pages, pen memory deletes, tag-scoped loads, a tag ×
that dropped block corrections, MyScript batches that kept sending after a 401 / 429, filters hiding ink at launch,
and two Tasks panels that disagreed. **Wave 2** (v3.32.0) gave every concept one word. **Wave 3** (this release,
`docs/v4-review/wave-3-report.md`) changes how things are organised. None of it touches the PageDoc format, the save
path or a sidecar's schema, and nothing the MCP returns to Claude changed.

- **One dialog shell and one confirm** (V4-14). `dialog/Dialog.svelte` (title, ✕, body, footer, `aria-modal`) closes
  the same way everywhere: Escape only for the topmost dialog and never when a menu inside already took it, mid-IME or
  while busy; the backdrop only when nothing would be lost. Eight dialogs moved onto it, which brought each under ~300
  lines (Manage pen memory 756 → 199), with `SelectAllBar` for their select lines. Every `window.confirm` and `alert`
  is gone (Manage tags, the Timeline's large load, the page unload, SavedTranscriptEditor, the notebook name).
  Rejected: keeping each dialog's own backdrop code with a shared CSS class; the Escape and busy rules were where they
  disagreed.
- **Feedback where it happened** (V4-15). One toast (`stores/toast.js`, AppToast) for tasks, Claude's edits (Open),
  tags, the pen import (Save… / Show in Editor), Editor edits (Undo / Save…) and re-transcribe (Undo); it pauses on
  hover and takes Ctrl Z for its Undo. TaskToast and McpEditToast are gone. Test keys and Verify answer under their
  button, the pen chip says why a connect failed, a failed save keeps the editor open with the reason inline, a red
  dot on ⚙ marks errors since the log was last opened, and the log keeps 300 entries.
- **Settings is a sectioned modal** (V4-16, D5): Pen · Notebooks · Data folder · Handwriting · LogSeq export · Claude ·
  Display · Maintenance · Activity log, each with its status. A half-typed folder survives section switches and stops a
  backdrop click from closing it. Claude's switch has its own section; Pressure ink style is under Display; starting a
  volume is a button that asks, not a dropdown option that applied on pick.
- **One Transcript ⋯ and one Page ⋯** (V4-17, D3). The reader and the Editor's Pages cards share one Transcript menu
  (Edit lines… · Relink… · Re-transcribe… · Mark sketch · Copy as markdown), each with a "when to use" line or the
  reason it is off (`lib/transcript-menu.js`); the page header's pencil and one-item ⋯ became one Page ⋯.
  Re-transcribe goes through one action with Undo on all four paths. Library Edit takes the dialog's keys, Undo /
  Redo and Split; both editors show the task glyph.
- **Editor toolbars** (V4-18): selection actions in a fixed order on top, the same full list on right-click and More
  ▾ (`lib/selection-actions.js`), view controls only at the bottom, Close all pages in Pages ▾. StrokeCanvas went from
  2,794 to 2,007 lines.
- **One undo stack** (V4-19). Every edit that waits for Save (delete marks, Pressure ink, Not text, Set time, volume
  moves, point edits) is undoable with Ctrl Z / Ctrl Y until the next save; the old Undo covered deletions only.
  Entries find strokes by book / page / start time and record absent keys too, so the in-memory markers the save
  reads (`retimedFrom`, `movedFrom`, `pointsEdited`, `textlessFrom`) come back exactly; an entry whose strokes changed
  since (a save, Transcribe, a page write) is refused rather than applied to something else. Rejected: replaying
  inverse operations, which can't tell a stroke Transcribe has since linked. Actions that write at once carry ⤓. Ctrl S
  opens the save dialog, Escape clears the selection, Backspace deletes, Ctrl+click toggles.
- **A data-loss bug fixed on the way**: a page load re-sorts the canvas, so a deletion mark made earlier could point at
  a different stroke and delete it at the next save. Deletion marks and the selection now follow their strokes
  (`lib/index-remap.js`).
- **The save dialog reads as a sentence** (V4-20): only the non-zero kinds, rows in the same words, Pressure ink and
  Not text counted apart (sub-lists in both `pendingChanges` and `computePageChangesFolder()`, still six buckets), the
  point-rewrite warning red, "Save 3 pages".
- **One set of status marks** (V4-21): ✓ transcribed, ↻ to relink, a tag-shaped badge for a suggestion, one task glyph
  set everywhere, "↻ N to relink · Relink all…" per notebook, and the relink note at the top of the transcript in
  plain words.
- **On canvas** (V4-22): the Editor's first tab (id `strokes`) lists pages with show / hide, unsaved badges, tags,
  Load missing strokes and Remove, and their strokes with time, points and flags; the unload confirm counts moves and
  retimes. Canvas page labels show notebook names.
- **Header and panels** (V4-23): where (‹ › Library · Timeline · Editor · Tasks) · find · do; a one-tab panel shows a
  heading; Print never adds the Editor selection on its own.
- **Keys** (V4-24): `?` opens a shortcuts sheet built from one list (`lib/shortcuts.js`), Ctrl 1/2/3 switch
  destinations, the reader has G, + − 0 and E.
- **The Timeline keeps your place** (V4-25): Back returns to the day and outlines the card you opened, a Library ink
  click lands on its sitting (with "Show it this time" when a filter hides it), a grown range says so, and a first run
  shows Connect pen / Import from pen. The filter menu has Reset all (TL-03).
- **Tag pages lead with Tasks and Blocks** (V4-26), then folding Sketches, Mentioned and Pages, remembered per type.
- **Line actions** (V4-27): the line ⋯ has Task and Tags groups; OverflowMenu gained headings, separators and hints,
  and opens above its button when there's no room below (it was cut off at the window bottom on a task near the end
  of a long transcript).
- **Relink review** (V4-28): counts as chips, a segmented leftover control with a searchable Add to… (suggestion
  first), Link / Don't link on matched rows, one sketch label, and Save with a summary.
- **Pen memory** asks the pen for its page list (message type 49 is the SDK's page list, not the transfer's response
  as v3.31.0 assumed), guarded to Manage pen memory on protocol 2 with a timeout; unverified on a real pen.
- **UI refusals name the page** ("JPI Dotted · P12"): `pageGuardState()` gives `name` beside the raw `label`, which
  the MCP's `editRefusal` still prints.

What is partial or deferred is listed per item in the Wave 3 report and in KNOWN-LIMITATIONS.

### Deferred items done before release (docs/v4-review/deferred-report.md)

- **Undo stack gaps closed.** Duplicate, deleting copies and Decorative are on the Editor's stack (copies by key, so a
  moved copy still undoes; Decorative restores the selection, and its toast says "Deselected 14 decorative strokes (9
  boxes, 5 underlines)" with Undo, ED-12). A partial save drops only the saved pages' entries. An undo that returns to
  the saved state clears the amber dot, decided by a clean point the stack forgets whenever anything else marked the
  canvas unsaved (`storage.js` `unsavedMarkCount`). The old deletion-only `canUndo` / `undoLastDeletion` /
  `deleteSelectedStrokes` are gone.
- **Connect: Stop connecting.** The picker's Cancel (and ✕ / Escape) works while connecting: `cancelPenConnect()`
  rejects the run as a cancel, disconnects the device being connected, never starts a connect not yet begun, and
  releases a late success. Main had already handed the device over, so its part is the existing state reset.
  Unverified on a real pen.
- **Import from pen toast** counts new vs already saved (one page read per page the run touched) and offers Show new
  pages and Transcribe new.
- **Save PDF** ends with "Saved PDF of 4 pages · name.pdf" and Open folder (main reveals only the file it just wrote;
  `print:showSavedPdf`).
- **Mark sketch** works in the reader's Ink view (Page ⋯) and from the Text view in one click (it shows the ink, then the
  box); an Editor Pages card's Mark sketch opens the page in the reader with the box up (LIB-05).
- **Re-transcribe row** is three steps with Transcribe this page (TR-14).
- **Timeline**: "Load N strokes into Editor" (TL-07); every load ends with what came in beside what was already there
  and Show only these pages (TL-08); every card has one sitting header with its ⋯, and "sitting" is explained on hover
  (TL-10); the strip shows its gestures once and the spy line is blue with ▾ (TL-13); the Days panel's chips open the
  page, a filter line, the feed's wording (TL-14); cards show page tags and open tasks.
- **Shell**: search shows its facets as clickable examples and one page name in results (SHELL-15); several task
  changes under one toast offer "Undo N"; ◐ Ink roles in the Editor colours ink by what Transcribe does with it (ED-10).
- **RelinkDialog** is on the Dialog shell. Components split with no behaviour change: PointEditPanel, CanvasSearch,
  SketchStyleSettings, TranscriptEditorLine, TranscriptStrokePreview, TranscriptionEditorModal (partly),
  TranscriptionView, TimelineFeed (partly), BookViewer, PageCard, StrokeCanvas (partly).
- Library Edit's per-keystroke undo inside a field is the browser's own (the pane leaves Ctrl Z to a focused field);
  nothing was added.

## v3.32.0 — One vocabulary: the v4.0 review's Wave 2 (November 2026)

The six area reviews found the same concept under up to nine names: a page was "JPI Dotted · P42", "Field notes /
Page 12", "B388/P12", "S3/O1012/B388/P12" and "p.42"; re-transcribing was Reset, ↺ Reset, Reset transcript and
Re-transcribe; the LogSeq export had five names and one message pointed to a Settings section that didn't exist. A
user can't learn an app whose words change from panel to panel, and a wrong name sends them to the wrong control.
This release (V4-13) applies the proposal's merged vocabulary table, labels only. No id, stored value, store,
localStorage key, file name or sidecar changes, and no control moves (that is Wave 3, v4.0.0). Task markers stay
TODO / DONE / WAITING / CANCELLED.

- **One page name** (decision D2): every view, dialog title, toast and Activity Log line names a page through
  `utils/formatting.js` `pageLabel()` ("JPI Dotted · P42"); the raw key (`pageKeyLabel()`, "B388v2/P12b") only in
  tooltips. Code outside components uses `stores/book-aliases.js` `pageNameNow()`. A notebook is named by the new
  `notebookName()`: "Vol N" for volume 2 and later, and **Vol 1 whenever the notebook has a Vol 2**, so the two
  volumes never read as one notebook and an unlabelled one. The formatter learns which notebooks have volumes from
  `knownBookIds` (`setKnownVolumes()`), and a change hands `bookAliases` a fresh copy so every label redraws.
  `formatBookName()` is unchanged because the MCP uses it, and every string the MCP returns to Claude keeps its
  `B3017/P180` keys (`stores/mcp-edits.js` names pages only in the app's toast and log; `stores/page-guards.js`'s
  refusal label feeds both sides, so it keeps the raw key). The Editor's drawn page labels use the formatter
  without names ("B388 · Vol 2 · P12"): the renderer has no aliases, and giving it some is a Wave 3 job.
- **Notebook, never Book**; **Vol N**, never Volume 2, v2 or 📚.
- **Canvas verbs**: one page goes on with **Open in Editor**, a notebook with **Load all…**, the Timeline keeps
  **Load day / sitting / range into Editor**; a page comes off with **Remove from canvas**, all of them with **Close
  all pages** (was Clear, which read as deleting); the page selector's filter reads **Show:**. The pen transfer is
  **Import from pen** everywhere.
- **Transcript verbs**: **Re-transcribe…** (was Reset; "removes block associations" is gone, a LogSeq-era phrase),
  **Edit…** for the dialog, titled "Edit transcript · <page>". Its commit button says what it does: **Save** where it
  writes the page (SavedTranscriptEditor) and **Apply** where it only stages the Review card (`confirmLabel`; "Confirm"
  meant both). **Not text (never sent to MyScript)** / **Transcribe again** for a deleted line's ink (Relink's "Leave
  unlinked" is the same choice and now says so); on the canvas **Mark as Not text** / **Clear Not text**.
- **Sketches**: Make sketch (the action), Mark sketch (the reader's mode), Remove sketch, **Remove N** (was Take out N),
  **Leave in #N** / **Take into sketch**. The UI no longer shows the scan text's `[sketch] label` form.
- **Pressure ink is one checkbox** (with **Pressure ink style…** beside it): ticked when every selected stroke is
  Pressure ink, indeterminate when mixed. It calls the same mark / unmark functions as the old "✏️ Pressure ink" and
  "✒️ Unmark" buttons, so nothing about the stored `sketch` flag changes. ✏️ is retired for it; the save dialog's
  modifications row reads "Pressure ink / Not text", since that bucket counts both flags.
- **Smaller ones**: Duplicate makes **copies** (Save copies as page…, Discard copies); **Undo delete** (it only ever
  undid deletes); view modes **Ink + text · Ink · Text**, default first (stored `inktext / strokes / transcript`
  unchanged; Print's choices follow); **Mark TODO** for every way back to TODO; the line ⋯ menu is "Line actions";
  block scope reads **Where on this page**, **whole page (name not written)** and **Not Tom's block**; **Select all ·
  Select none** and the tag grid's **Select pages**; **Recently opened** (the home row) vs **Last written** (the sort,
  which was "Recent"; the tag page's sort is "Page order / Last written", not the "Notebook / Last edited" the v3.11.0
  entry names); the **Days panel**; **Rescan data folder** (was 🔄 Refresh and Retry on the Pages tab).
- **Send to LogSeq** (decision D1: kept, one name). Its Settings section is **LogSeq export**, its status the graph
  folder's name or "not set", and every message that needs the folder points there.
- **Transcribe** says what it will send: "Transcribe 3 strokes", or "Transcribe selection (3)" with a selection. With
  nothing left it stays a disabled **Transcribe** with a tooltip instead of "Transcribed ✓", which read like a status
  rather than a button. One small behaviour change came with it: a selection with nothing untranscribed now disables
  the button too (it used to click through to an "already transcribed" log line).
- **Dialog style**: sentence-case titles, no emoji in titles, "…" never "...", one close glyph ✕ (aria "Close"), and
  destructive buttons on `--destructive` (pen memory, confirm host, Delete line / Remove sketch prompts, Manage tags'
  Delete, Clean up duplicate strokes).
- **Review card leftovers** (TR-13): the chars and "indented" stats and "Detected Commands" are gone. `myscript-api.js`
  still fills `commands`, but they were LogSeq-era `[word]` detection that nothing acted on (even "[x]" showed as a
  command); the data is untouched.
- Task search also matches "P142", since rows now show that form.

Kept on purpose: internal keys (`B{book}/P{page}` maps, canvasPageKeys, file names, SVG export file names); the
clipboard markdown's "Name (B388)" heading (pasted data, not a label); "P42" alone where the notebook is already
the context (Pages tab cards, Contents, tiles); "Retry" in the Timeline and Days panel, which re-read the
capture-date index or a day's pages rather than scan the data folder; "Duplicate" as the verb (Ctrl D).

## v3.31.0 — Fix first: the v4.0 review's Wave 1 (November 2026)

Six area reviews of the UI (docs/v4-review/, 99 findings, merged into 28 cleanups) found twelve things that lose
work, change the disk without the user knowing, or show a control that does nothing. Josh accepted the proposal and
its five decisions on 2026-11-25; this release is its Wave 1 (V4-01 to V4-12), before the vocabulary pass (Wave 2,
v3.32.0) and the structural one (Wave 3, v4.0.0). Nothing here changes the PageDoc or a sidecar's schema.

- **The data-folder box no longer changes the live folder as you type** (V4-01, `lib/folder-draft.js`,
  `settings/FolderPathField.svelte`). It was bound straight to the persisted `dataRoot`, so every half-typed path was
  the data folder for anything that saved meanwhile (an import finishing, a task tick, a Claude edit). The box now
  edits a draft; Enter, Use or Browse… verify the folder first and only then set the store and call
  `resetForDataFolder()`. "Not applied yet" shows while the draft differs; Escape puts the live path back. The graph
  folder box works the same way. Rejected: verifying on every keystroke (a request per key, and still a live folder
  mid-word).
- **One in-app confirm for dropping edits** (V4-02, `stores/confirm.js`, `dialog/ConfirmHost.svelte`). The native
  OK / Cancel made OK the button that destroyed the work, in three wordings. `confirmDiscard()` has **Keep editing**
  (focused, so Enter keeps) and **Discard edits**. It replaces `window.confirm` on every discard route; since it is
  asynchronous, `navigateTo()` and the other routes return a Promise while it is asked (`afterConfirm`), and callers
  that read the result `await` it; a synchronous `confirm` injected by tests still gets a synchronous answer. Escape,
  the backdrop and ✕ now ask once something changed in Edit Transcription (its ✕ didn't), Relink (none of them did;
  "changed" = any decision off its default, `decisionsChanged`), Make sketch and Tag details (also before another
  row's Details replaces the form); Cancel stays immediate. Clear canvas uses `confirmAction()`. Kept small on
  purpose: Wave 3's dialog shell builds on it.
- **"Unsaved" leads to the unsaved work** (V4-03). A Library draft alone brought up the capture bar, whose only button
  saves the canvas, so a disabled Save sat beside an "Unsaved" that couldn't be clicked. The bar no longer shows for a
  draft alone (`shouldShowCaptureBar`); "Unsaved" is a button naming the work ("Unsaved: JPI Dotted · P42
  transcript ›", `unsavedWork()`), which opens the draft's page or the Editor. Outside the Editor the canvas button
  reads **Save canvas**.
- **Dead controls removed** (V4-04): the Review cards' ticks and Select All (`selectedPagesForImport` was read only by
  the controls that set it; the Save dialog picks the pages), and the Filtered Decorative Strokes panel with
  `stores/filtered-strokes.js` and `showFilteredStrokes` (nothing set it since Deselect Decorative only deselects).
- **Save copies as a page** (V4-05, `lib/create-page.js`). "Overwrite" called the append-only save and replaced
  nothing; both buttons only differed in where the copies went. The choice is now named by placement (at the top left
  / below the existing ink), the notebook and page fields take `388v2` and `151b` (they were number inputs), and the
  strokes are "copies" throughout. Only the new copies are passed to the save (the old Append re-sent the stored
  strokes, deduped away, with a made-up force). The copies are written to disk only, never put back on the canvas (which would remap
  them to the active volume and read them as unsaved); a toast names the page and opens it.
- **Suffixed pages named by their id** (V4-06). P151 and P151b were both "Page 151" on the Pages tab and P151b's Edit
  dialog said "B388/P151". The card and the dialog title use the page id. Checking Reset found it did target the
  wrong page: on P151b it read P151's sketch lines and unlinked the canvas ink of page 151 (whichever of the two was
  loaded), and the next Transcribe + Save would have replaced P151's transcript. Reset is now refused on a suffixed
  page (`RESET_SUFFIXED`), pointing to Relink or Edit.
- **Pen dialogs name notebooks and say what is saved** (V4-07, `lib/pen-memory.js`). Both listed "Book 3017 · Section 3
  / Owner 1012", and Manage pen memory could delete the only copy of a notebook with one confirm. Notebooks are now
  named as elsewhere (every volume of the NCode book), the id underneath; each says how many of its pages are in the
  data folder, and one with none, or with new strokes from it unsaved on the canvas, needs its own "Delete anyway"
  tick (Select all takes only saved ones). The pen's own page list is not read: its message shares type 49 with the
  transfer's response, which pen-sdk.js already treats specially, and that path can't be checked without hardware.
  So "saved" means "has pages in the data folder", not "every pen page is there". One verb, **Import from pen**, and
  a result toast when it ends.
- **Timeline loads keep to the tag's blocks** (V4-08). Under a tag filter the cards and counts showed only the tagged
  blocks, but Load sitting / day / range brought in every stroke of the time window as live ink. They now pass the
  filter's block scope (`timelineLoadScope()`, the same `scopedStrokes`): only strokes in the window AND the blocks
  arrive live, the rest of each page as context ink (`splitWindow`), and a toast says so.
- **Every page-tag change undoable where it is made** (V4-09, `lib/tag-change.js`, `stores/toast.js`). A chip's × could
  drop a page's block corrections with the Undo only in Manage tags; bulk add, Tag all and Dismiss all had none, and
  counts included pages that already had the tag. Every page-tag change now gets an Undo label shown in a shared toast
  (Undo, Ctrl Z), naming the corrections a removed tag takes; counts are of pages that changed ("Added Tom to 2 pages ·
  3 already had it"); the queue's left-out pages come back after Tag all. The toast is one shared component
  (AppToast); TaskToast and McpEditToast join it in Wave 3.
- **MyScript failures in plain words, and batches stop** (V4-10, `lib/myscript-errors.js`). With bad keys or the monthly
  limit spent, Transcribe and the bulk Relink sent one request per page and logged raw JSON. Failures are now
  `MyScriptError`s with a sentence and the status; a batch stops on 401 / 403 / 429 or no connection and says how many
  pages were not sent; a 5xx or a page's own refusal lets it go on. A banner (MyScriptBanner) shows the failure in the
  Transcripts tab and both Relink dialogs; the bulk run lists failed pages apart from skipped ones. A local count of
  this machine's requests per month (localStorage, never the data folder) sits beside "2,000 a month".
- **Timeline filters always visible** (V4-11, decision D4, `lib/timeline-filters.js`). The app opens on the Timeline,
  and a notebook or type filter kept from last time hid ink behind a button reading "All books". The button reads
  "Filter (n)"; every active filter is a chip with × under the head, with one Clear filters (also in the empty
  message). Notebook exclusions are still remembered (D4). The default day is now picked after the type filter too
  (it could open on a day the type emptied), and again once the types load.
- **One Tasks panel on every tag page** (V4-12, `tagTaskRows`). Projects took tasks by project hint, topics every task on
  their pages, people their blocks (TODO + WAITING only, no chips), while the Blocks list below always used block
  scope. Every tag page now picks rows by block scope, plus a project's hint rows (so it stays a superset of the Tasks
  view's group), with the same chips and Copy agenda; a person's WAITING tasks that name them elsewhere are listed
  apart. The chips read TODO / WAITING / DONE / CANCELLED (ids unchanged; Reset → Open only), and "open" means
  TODO + WAITING everywhere: the header badge, its tooltip and the card.
- Docs: CLAUDE.md's "15-minute undo window" for deletion marks never existed (20 marks, cleared on save); the stale
  KNOWN-LIMITATIONS lines (range set in two places, one tile per page on its first day) and a few comments are fixed.

## v3.30.1 — Fix: editing a saved page turned its sketches into text (November 2026)

Josh, 2026-11-25: B3017/P132's "Screens Details" sketch showed as a plain line in the reader and both editors. The
Edit Transcription dialog for a SAVED page (the Pages tab's Edit, and since v3.30.0 the Transcripts tab's ✎ Edit,
one path: `SavedTranscriptEditor`) built its lines with its own mapping, which left out `kind` and `bounds`. The
sketch showed as text there, and the save wrote it back as a text line (its ink still linked, `yBounds: null`).
P132 and P134 lost a sketch this way that day. The dialog now loads lines through `savedLinesForEditor()`, the Review
tab's helper, which carries `kindFields()`. Pages already flattened are not repaired automatically: a text line with
`yBounds: null` and linked ink is the trace.

## v3.30.0 — Relink: edit new lines in the review; Edit in the Transcripts tab (November 2026)

Josh, on B3017/P133 (2026-11-25): the untranscribed part of a page (a meeting added after the first transcription)
came back from Relink as seven "ink left over" rows. Each needed the select changed to Add as new line, and the new
lines then had to be fixed (text, indent, a row MyScript split in two) in another editor after the save. The
Transcripts tab also had only Re-transcribe; Edit meant finding the page in the Pages tab.

- **+ at the end of a leftover's reading** adds it as a new line in one click (the select still has every choice).
- **A new line is edited in the review** (`dialog/RelinkNewLine.svelte`, state in the review's decisions:
  `newText`, `newIndent`, `mergeUp`; `lib/relink.js` `addedGroups()` / `setNewText()` / `setNewIndent()` /
  `setMergeUp()`): its text (MyScript's reading to start; empty = the reading), its indent (Tab / Shift+Tab or ⇤ ⇥,
  shown where the save puts it, at most one deeper than the line before), and ⤒ Merge into the new line just above
  (one line, readings joined, both MyScript lines' ink and bounds; Split undoes it, giving back the merged words
  when the text above was typed). Typed text is kept across a merge.
- **The save** (`relink-plan.js`): `add` entries may be `{ ms: [j…], text, indent }`; bare indices (older specs)
  still work. The text is read for a task box as before; an indent is clamped and the new line's parent is the
  nearest line above with a smaller indent. Existing lines are never changed; the placement rule is unchanged when no
  indent is set. The review shows each new line at the indent the save will give it (`newLinePreview`, the save's
  own placement from the spec).
- Rejected: merging a new line into a STORED line from the review. "Add to #N" already gives a stored line the ink,
  with word fixes offered; changing a stored line's text further stays Library Edit's job.
- **Transcripts tab: ✎ Edit beside ↺ Re-transcribe.** It opens the saved transcript in the Edit Transcription dialog,
  the Pages tab's own path, now one component (`saved-pages/SavedTranscriptEditor.svelte`, moved out of PageCard, so
  both write the same way and hold the page from Claude's edits). Off while the page is reset (the next Transcribe
  replaces the transcript) and when several saved variants (P151 / P151b) share the page number.

## v3.29.0 — Mark sketch stroke by stroke; Make sketch on the Editor's bar (November 2026)

Josh, on Study Notes 3 P17 (2026-11-25): the reader's Mark sketch was one box, all or nothing per line, and showed
nothing on the page, so the granola bowl couldn't be taken without part of "Thank You!", and "5 strokes are in line
#3" gave no way to see which 5. He also wanted to see the strokes when confirming.

- **The pick is shown on the page** (`lib/viewer/sketch-pick.js` `pickMarks`, PageInk `marks`): the page greys, the
  strokes going into the sketch are drawn orange, those left in their line blue; in Add / Remove strokes… the
  sketch's own ink stays in ink.
- **Refined stroke by stroke.** The box stays up after the first pick: a plain drag starts again, Ctrl-drag adds a
  box, Shift-drag takes one away (as in the Editor), and a click on a stroke takes it or drops it (`strokeAt`,
  6 px). A click is a deliberate pick, so an in-line stroke clicked is taken. Per line, Leave / Take still move the
  line's picked strokes at once; a row reads "11 strokes, 1 taken" for a mix. The middle button pans while the box
  is up; the panel opens on the half of the pane away from the box (▲ / ▼ moves it).
- **Fixed: strokes taken in the reader were dropped by the dialog.** The dialog re-split the ids per line with
  Leave as the default, so "Take them" in the reader then Make sketch wrote only the free strokes unless the line was
  taken again. From the reader (`openMakeSketch(…, { decided: true })`) the dialog now starts with those lines taken.
- **The dialog's preview is the page** (`page-svg.js` `generatePickSVG` + `pickFrame`): the whole page greyed with
  the sketch's strokes orange and ink left in its line blue, beside a close-up of the pick. It follows Leave / Take.
  It used to draw only the picked strokes on their own, where a stray letter was hard to tell from the drawing.
- **Make sketch… is on the Editor's toolbar**, where Duplicate was; Duplicate moved into the selection ⋯ (Ctrl+D
  unchanged). Nothing about the write changed: every sketch still goes through `saveSketchLine()`.
- Rejected: a lasso in the reader (box + click covers it with less code; the Editor has the full selection tools).

## v3.28.0 — Relink: add leftover ink to any line (November 2026)

Josh's review of B553/P1 (2026-11-25): two stored lines (#27, #28) came back with no ink while their readings sat
just below as ink left over, with nothing to add them to ("Add to #N" offered only the LINKED line above); and a
lone "replaced" offered "Add to #13" when it belonged to #14 below.

- **"Add to" any stored text line.** A leftover row's menu lists every stored line in page order under "Add to line"
  (`decisions.joinTo[ms]`); none is pulled to the top (Josh: a suggested line above the list confused). The line takes the ink beside its own; a no-ink line, or a confirm
  row on Don't link, takes only the added ink and becomes linked. Several leftovers may go to one line (union of
  bounds, as for a line merged by hand). The leftover row reads "→ added to #N", the line "✓ ink added".
- **Its text is kept unless a word fix is taken.** `reviewRows(model, decisions)` gives the rows as reviewed: a line
  with added ink reads MyScript's lines joined (⏎ between), and its word fixes are measured on that reading, each
  offered with Use. `buildRelinkSpec` reads the same rows. A change of target keeps a taken fix only where the same
  fix is still offered (`setLeftoverChoice`).
- **The suggestion** (`joinSuggestion`): the stored rows above back to the nearest linked one (at most 5) and the
  next 2 below; the one holding the largest share of the leftover's words wins (a no-ink line on a tie), else the
  row above. Changed rule: previously only a linked predecessor, and a Don't-link target dropped the ink.
- Left as is: a MyScript line that glues two written lines together (B553/P1 #16 read with #15's tail) can only go
  to one line; Relink never splits a reading. Merging two STORED lines stays Library Edit's Merge (Relink never
  changes line ids).
- **Counts and footer follow the choices** (`reviewCounts`, `reviewSummary`): "to confirm (N not linked)", no ink
  counts Don't-link lines and drops lines given ink ("N given ink"), "ink left over (N unlinked)" is amber only while
  some stay unlinked; the footer adds leftovers added to lines, the sketch (it used to omit Make sketch) and Don't
  link. Save's "links nothing" check reads the same counts.

## v3.27.0 — Pages still to relink; Relink's ink preview (November 2026)

Josh asked (2026-11-24) for a visual cue of how much is left to relink, and for a way to see, while reviewing a
Relink, which ink goes with which line: underlines and drawings MyScript reads scramble the transcript, so the
table alone didn't say what would be linked or left alone.

- **Orange = transcribed but not linked to its ink.** A Library page tile's ✓ is orange when
  `isTrustworthyTranscript()` is false, judged on the doc the thumbnail already reads (`lib/viewer/thumbs.js`
  `judge` / `peekTrust`, kept per page beside the SVGs; grey until read), so no extra page read. The left panel's
  Contents dots and counts read a new `linked` field of the capture-date index (`_timeline.json`), computed in main by
  `electron/ink-trust.cjs` (a CommonJS mirror of `isTrustworthyTranscript()`, parity-tested; change both). It reads
  the document shell first, so only pages transcribed since Aug 2026 are parsed in full, and the index caches it by
  mtime + size; `TIMELINE_VERSION` 3 re-reads the index once (under a second on 369 pages). Rejected: the scan
  record (it parses only the shell, every scan) and reading pages from the panel.
- **Relink's review shows the ink.** The dialog has the page's ink beside the table (the reader's `PageInk`):
  hovering a row lights the strokes the save will give that row's MyScript line(s); hovering a count lights every
  row of that kind ("ink left over" = what stays unlinked); hovering the held-back line lights the underlines, boxes
  and circles not sent. `lib/relink-plan.js` `relinkInk()` computes it by the save's own rule: `planRelink` and the
  preview share `relinkCandidates` and `storage/line-match.js` `bestLineOfStrokes` / `strokesInTranscriptionFrame`
  (moved there from save-page.js, which re-exports it), so the preview can't disagree with what is written.
- **Workflow.** Mark drawings as sketches first (reader's Mark sketch, Editor's Make sketch): sketch-line ink is
  never sent, so it can't garble the reading. Decorative ink is already held back; what still slips through shows
  as ink left over, now visible on hover, and can become a sketch from the row's menu.
- Left as is: `mergeTranscript` and `applyEditorLines` in save-page.js keep their own best-overlap loops (the core
  save path; they assign per record as they go).

## v3.26.0 — Timeline narrowed to tagged blocks; topic block scope (November 2026)

Josh asked (2026-11-24) that a tag-filtered Timeline show only the part of each page that belongs to the tag (the
project's block, Isaiah's block, the dream entry), and that the rest of a page's ink never adds days to the activity.
Decisions (asked the same day): topics get block scope by name everywhere; pages whose ink links can't be trusted show
the whole sitting with a note; other ink in a strip stays grey.

- **Topics have block scope** (`lib/tag-scope.js`): a line naming the topic's key (hyphens as spaces), display name or
  an alias roots a block, **any case**, plural or possessive allowed ("Dreams last night" roots `dream`; "reframing"
  does not root `framing`). People stay case-sensitive (decision 4 is about names). No line names it = the whole
  page, as for the other types. So Tag this block… offers topics, a line's ⋯ says "Not this topic", the strip's
  Block scope lists topics (grey bar), a topic's tag page lists its blocks, and sketches by topic follow the block.
- **Which ink is a block's** (`lib/timeline-tags.js` `scopedStrokes`): ink linked to a covered line; unlinked ink
  (not yet transcribed, Not text, a dangling link) when its centre is inside a block's linked-ink box padded by
  `SCOPE_PAD` (3 Ncode units: an underline goes with its heading). Box, not band, so a turned page needs no frame
  maths. Not narrowed (every stroke) when a tag is named nowhere on the page, there is no transcript, or
  `isTrustworthyTranscript()` is false.
- **The activity counts only scoped ink.** Under a tag filter `timelineIndexFiltered` replaces each tagged page's day
  histogram with its scoped one (`scopeIndex`), so the grid, tallies, day list, feed days and date search agree. The
  store reads each tagged page once with `getPage()` (four at a time, never the reader's page cache), keeps only the
  histogram, and caches it by page key while the file (`mtimeMs` + `size`), the page's chosen tags, their info and the
  page's block corrections are unchanged. While pages are read they are **left out** rather than shown at page level
  (the button says "narrowing…"), so a page-wide day never flashes in. An unreadable page keeps its page-level days.
- **The cards** (`FeedDay` → `narrowDayPages`): sittings are built from the scoped strokes only, so a strip is cut
  around the tagged block; the rest of the page stays grey context ("Grey: outside the tagged blocks, or other
  times"). A page not narrowed for want of links or a transcript says so on its strip.
- Measured on the data folder: Isaiah's page goes from 714 strokes on 3 days to 137 on 2. Most project pages are
  still pre-fix transcriptions (29 of 45 for 9999-110, 6 of 7 for 2327-018) and show whole until relinked; the 14
  `sketch` pages are untranscribed.
- Left as they were: the tag column's counts are pages at page level; Load range / day / sitting into Editor loads the
  page's ink for the dates (editing wants the page).

## v3.25.0 — Timeline tag filter (November 2026)

Josh asked (2026-11-24) to filter the Timeline by tag as well as by notebook and type, with the tags offered narrowed
to the chosen notebooks so no filter can match nothing.

- **A side column in the book filter** (`TagFilterColumn` beside the book rows; the menu is 520 px wide, each column
  scrolls on its own). Ticked tags keep pages with **any** of them (a page usually carries one project, so "all of"
  would mostly empty the feed); none ticked = no tag filter ("Any" clears it). Each row has the tag's type colour,
  its label, the pages with ink in the range (dimmed at 0) and "Only". A search box appears above 8 tags.
- **No dead filters**: the rows are tags on pages of the book-and-type-filtered index (`timelineTags`), so a tag
  found only in left-out notebooks is not offered. A ticked tag whose notebook is then left out stays listed at 0,
  so it can still be unticked rather than filtering invisibly.
- **One shared filter, as before**: `timelineIndexFiltered` applies books, then tags, so the feed, the Dates grid
  and tallies, date search results and a load into the Editor agree. The book counts ignore the tag filter (they
  say what a book change would do); the tag list depends on the books, never the other way.
- **Session-only**, unlike the book exclusions: tags are added after writing, so a remembered tag filter would hide
  today's new, untagged ink on the next launch. A data-folder change clears it.
- The button reads e.g. "Work · All books · 2327-018" (one tag) or "· 3 tags"; the feed's end notes say "this
  filter" instead of "these books".

## v3.24.0 — Sketch lines (November 2026)

Phase E of [TRANSCRIPT-STRUCTURE-SPEC.md](TRANSCRIPT-STRUCTURE-SPEC.md), built to the mockup Josh approved on
2026-11-20. A drawing becomes a **sketch line** in the transcript: a placeholder with a label, so a transcript shows
that a page has a sketch, its ink is never sent to MyScript again, and sketches can be found by project, person or
label. Behind it: on the 41 trustworthy JPI Dotted pages, 4,147 of 47,136 strokes were in no line, and because ink
is matched to lines by height only, a drawing among notes ends up inside one or two text lines (3017/124: lines
11-12 took 891 strokes).

- **Format** (`lib/line-kinds.js`): a transcript line with `kind: "sketch"`, its label as `text` ("Sketch" when none),
  `bounds` (the Ncode box of its linked strokes, recomputed on every save), `yBounds: null`, `checked: null`, no
  `marker`; its strokes linked by `lineId`. `PAGE_DOC_VERSION` stays "2.0": an older build shows the label as a plain
  line. Any other `kind` is treated the same way (E.7): shown, kept, never matched to MyScript, never edited as text.
- **One write path**, `lib/viewer/sketch-lines.js` `saveSketchLine()`: make, rename, add / remove strokes, remove.
  Immediate, like a task tick: the page is read, one line and the given strokes' links change, `savePage()`, the
  Editor's copy of the page takes the links (`syncCanvasAfterPageWrite`, so Transcribe skips the ink and nothing reads
  as unsaved), then `refreshAfterSave()`. `lastTranscribed` is never touched (a sketch is no MyScript match, and
  `isTrustworthyTranscript` reads that date). Refused under Relink's guards plus the suffixed-page-on-canvas rule.
- **Make**: the Editor's selection ⋯ (and right-click) → **Make sketch…**: a label, the page's tags as chips that fill
  it, *Also draw with pen pressure* (sets `sketch: true`, off by default), a preview, and where the line will go.
  Unsaved strokes say "Save first"; a selection over several pages makes one sketch per page. In the Library reader
  (Ink + text) **Mark sketch** then drag a box: strokes wholly inside and in no text line are taken; strokes in a
  text line (or another sketch) are offered with a warning naming the line: Leave them in #N / Take them. Relink's
  review offers **Make sketch** for ink left over (every row marked so becomes ONE sketch line, in Relink's own write).
- **Placement**: under the nearest text line above the ink (by that line's linked ink, in the page's reading frame),
  one level deeper, after that line's deeper lines already above the sketch; on a page whose links can't be trusted,
  at the end. Josh moves and indents it like any line.
- **Show**: the reader's sketch row has a thumbnail cropped to the ink (`viewer/thumbs.js`, keyed by page + line id,
  drawn only when on screen), a SKETCH badge, the label, its stroke count and the block it is in; hovering lights its
  ink on any page (a sketch's links are exact). Its ⋯: Rename…, Add strokes…, Remove strokes… (the reader's box),
  **Print this sketch** (approved with the mockup: its ink on its page's paper, through the Print dialog as a
  selection item), Remove sketch… (asks: the line goes, its strokes are never deleted, Not text by default). Library Edit and the
  Edit Transcription dialog show a small thumbnail and an editable label; the row moves and indents, Merge and Split
  never take it, Delete asks first, a cleared label is saved as "Sketch".
- **Every existing path keeps sketch lines**: the transcript merge (kept in place; ink linked to a sketch is never
  matched to a new line), the Edit Transcription result (a cleared label is never the emptied-line delete), Reset +
  replace (Reset now unlinks only text-line ink, reading the page's sketch lines; the new transcript keeps the
  sketches, re-placed by y under the new lines, their ink still linked), Relink (never aligned, never sent), Library
  Edit, the Pages tab's Edit structure. Deleting a sketch only unlinks its ink, never Not text. A stroke taken into a
  sketch loses Not text (a textless stroke is in no line).
- **Exports**: markdown and copy write `- [sketch: Floor plan]`; JSON keeps the fields; print shows the label behind a
  SKETCH tag in the transcript column. Not in the LogSeq graph export (E.8).
- **Scan and search**: main's scan adds `sketches: [{ id, label, lineIndex }]` per page (at most 20) next to `tasks`,
  and `transcriptionText` writes a sketch as `[sketch] label` (both mirrored in `electron/task-summary.cjs` and
  `lib/line-kinds.js`). The header search takes **`has:sketch`**: pages with a sketch, and a **Sketches** group first
  (crop thumbnail, label, page, date, line, tags); `has:sketch 6226-001`, `has:sketch person:isaiah` and
  `has:sketch weld` work; words alone that match a label bring their sketches up too. A sketch's tags come from block
  scope (Phase D) over the scan text, topics from the page (`lib/sketch-search.js`). Tag pages get a **Sketches**
  strip above Blocks.
- **Task summaries skip sketch lines** in both builders (never a task, a head or a project hint).
- **Claude**: `get_transcript` prints `#17 [sketch] Floor plan (412 strokes)`; new **`list_sketches`** `{project, tag,
  person, book, from, to}`; `render_page {line}` crops to one line's ink; `check_transcript` leaves sketch lines out
  of the comparison and names Make sketch for ink in no line; `search` takes `has:sketch`. `edit_transcript` may
  rename and move a sketch, never delete or insert one.
- **Pressure ink** (E.9): the stroke flag stored as `sketch: true` is labelled Pressure ink in the canvas header, its
  style popover, the save dialog and Settings, so it isn't confused with sketch lines. The stored name stays.
- **Review fixes** (Josh and the coordinator, 2026-11-23): Remove sketch and deleting a sketch row in either editor give
  its ink the same choice as a deleted line, **Not text by default** (first built as "only unlinked", which left the
  drawing to be sent on the next Transcribe); the Editor's Make sketch warns about selected strokes already in a text
  line or another sketch, per line, like the reader's box (Leave in #N by default); a Reset whose page can't be read is
  refused instead of unlinking sketch ink blind; strokes marked for deletion are never taken; the reader's sketch
  wiring moved into `ReaderInk` (stores `readerSketches` / `sketchHover`) so PageSpreadView and TranscriptPane are back
  to their size.
- Rejected: a separate sketch store outside the PageDoc (the line must move and indent with the transcript and travel
  with it); one sketch per leftover row in Relink (a drawing is usually read as several lines).

## v3.23.0 — Block scope, Person pages, people on tasks (November 2026)

Phase D of [TRANSCRIPT-STRUCTURE-SPEC.md](TRANSCRIPT-STRUCTURE-SPEC.md). A Person or Project tag added by hand to a
page now covers the **blocks** that name it, the way a project number heads a meeting block, so each person gets a
running list of items, like a standing meeting.

- **Block scope** (`lib/tag-scope.js`, pure): roots are the lines naming the tag (a project by `findProjectNumbers()`;
  a person by display name or alias as a whole word, **case-sensitive** per decision 4, so "Rich update" names Rich and
  "rich mix" does not, possessives allowed); a block is the root and every following deeper line; a nested root
  ("TODO schedule coord. meeting w/ Tom") covers only itself and its children; a tag named nowhere on the page covers
  the whole page. Topics have none. Scope is computed only for tags on the page: text alone never puts a page under a
  person (decision 5).
- **Hand corrections**: `_tags.json` gains `blocks` (per page and tag, `add` / `remove` line ids), in the same patch and
  lock as pages and info (`tags-sidecar.cjs` checks the shape; `lib/tags.js` owns the rules). Optimistic with per-page
  rollback, carried by rename / merge (lists joined) / delete and by volume moves, and restored by Undo, each in the
  same write as the pages. The reader's line ⋯ menu gains **Tag this block…** (one write: the page's tag, a new
  person's type and the root) and, on a root, **Not this person** / **Not this project**.
- **No page reads for scope**: scope comes from the scan records' `transcriptionText` (two spaces per level; tested equal
  to scope from the lines). Corrections name lines by id, which the text lacks, so `stores/tag-scope.js` reads only the
  pages that have a `blocks` entry (with `getPage()`, never the reader's page cache) and keeps their `{ id, text,
  indentLevel }` until the page is written again. On the real data folder (367 pages): task people in 7 ms, a tag's
  blocks in 3 ms, mentions in about 2 ms per name.
- **Person page** (the tag's Library page): **Open items** (open tasks in the person's blocks on any page, plus WAITING
  tasks anywhere whose text names them; ticked through `changeTask()`), **Copy agenda** (TODO / WAITING as markdown,
  under each project's `[[number]]`; clipboard only), **Blocks** newest first (root, children, page, days; a click opens
  the reader at that line, reading the page for its id), the Pages grid, **Print…** (every tag page has it now: the
  usual Print dialog), and **Mentioned, not tagged** (pages naming the person without the tag, each with *Tag page*).
  Project tag pages get Blocks too.
- **Tasks and people**: the scan's task summary adds `heads` (the nearest 3 ancestor lines by indent, id and text up to
  80 characters), in both `lib/tasks.js` and `electron/task-summary.cjs`; `buildTaskRows()` rows gain `people`; the
  Tasks view has **Group by → Person** (a task in two people's blocks shows under both) and `person:` / `project:` in
  its find box; task rows show their people's chips. MCP `list_tasks` takes `person` and `group_by: person`, and each
  row lists its people. A task's `project` is unchanged.
- **Reader**: the tag strip lists the page's Person and Project tags under **Block scope** with their block counts (or
  "named nowhere: whole page"); picking one marks the lines it covers with a faint bar in the tag's colour.
- **A tag leaving a page drops its corrections there** (Josh, at review): the chip ×, `setPageTagList()` or a bulk
  `removeTagFromPages()` that takes a tag off a page also drops that page's `blocks` entry for the tag, in the same patch
  (`dropBlocksForUntagged`, applied by `commit()` to every change, so a rename or volume carry, whose entries have
  already moved, loses nothing). Such a removal becomes the change Manage tags' Undo puts back (pages and corrections);
  a removal with no corrections stays not undoable, as before. Rejected: keeping them for a later re-add (stale
  corrections would come back on a page whose transcript has changed since).
- **`transcriptionText` drops a line's own leading spaces** (main `buildTranscriptionText`, mirrored by
  `lib/tag-scope.js` `buildTranscriptionText()`, which the renderer's record refresh and the MCP scan now call;
  parity-tested): a line typed with leading spaces in Library Edit read back one level deeper, so a block could end
  one line off between the Person page / Tasks and the reader. Search and snippets are unaffected.
- A person with no display name answers to its key **capitalised** (`isaiah` → "Isaiah"): keys are lowercase, and a
  case-sensitive match on the key would miss the name as written. The one Person tag in the data folder today has no
  display name.
- Rejected: storing line ids in the scan records (every page's ids for the few corrected pages); counting removed ids
  against text matches to guess the whole-page fallback without a read (wrong once a removed line is deleted);
  global name discovery (decision 5).

## v3.22.0 — Tag types and details (November 2026)

Phase C of [TRANSCRIPT-STRUCTURE-SPEC.md](TRANSCRIPT-STRUCTURE-SPEC.md). Every tag is now a **Project**, a **Person**
or a **Topic** (decision 3: no Company or Personal type), with a few details, so Phase D can give a person's tag a
block scope and a page of its own.

- **Types**: a project is the pattern alone (job `####-###`, proposal `P####-###`), never stored and never retyped; a
  keyword is a Topic unless its info says `type: "person"`, and can never become a project. The four existing keywords
  stay Topics with no change on disk. Job vs proposal is still not a type, but the UI and search tell them apart
  (`projectKind`: the tag page reads Job or Proposal; `is:job`, `is:proposal`).
- **Storage**: `_tags.json` gains `info` beside `pages` and `dismissed`, keyed by the normalized tag; the version
  stays 1. Same file, same lock: `storage:patchTags` takes `info: { tag: record | null }` and applies it in the same
  read-merge-write as the page lists, so rename, merge and delete move or drop a tag's details in one write. Main
  checks only the shape (`checkInfo`: plain fields, `type` only `"person"`, never on a project number);
  `lib/tags.js` `normalizeTagInfo()` owns the fields. A 3.21 build writing tags keeps `info` (unknown top-level fields
  were already kept); a patch without `info` leaves it untouched. Capitals live only in `label` and `aliases`: Phase D
  matches people case-sensitively (decision 4), so "Rich" and "rich" are distinct aliases.
- **Merge**: the target keeps its own fields and gains the source's names as aliases: its display name, its aliases
  and, for a person, its key unless a target name already reads the same, so merging `thomas` ("Thomas") into `tom`
  still finds Tom by "Thomas" (coordinator QA). A rename is a merge whenever the target is on a page or has info of
  its own (`renameIsMerge`), and the tag manager's confirm uses the same rule.
- **Tags on no page**: a tag removed from its last page keeps its details (the person is remembered); Manage tags
  lists it with 0 pages (`withInfoOnlyTags`) so it can be edited, renamed or deleted.
- **Store**: `stores/tags.js` `commit()` now diffs pages, dismissals and info together, applies them optimistically,
  and on a failed write rolls back per page and per tag, only where nothing changed since (`rollbackInfoPatch`).
  Undo of a manager change restores info too.
- **UI**: Manage tags has a Type column (sortable) and **Details** (a panel beside the table, `TagDetails`): a
  project shows its type as fixed and has name, client, Active and (a proposal) the job it became; a keyword switches
  Person / Topic and has a display name, aliases, company (person) and a note. Every chip (`TagChip`, which reads
  `tagInfo` itself) shows the label in its type's colour: teal project, violet person, grey topic. The tag home and
  the left panel's Tags list group **Projects, People, Topics**; `collapsedTagGroups` is keyed by type and a stored
  "keywords" reads as Topics. The tag input offers **Add as Topic** (Enter) and **Add as Person** for a new keyword;
  the person's label is the text as typed, and the page's tag and the person are **one write**: TagInput passes
  `onAdd(tag, typeAs)` and each host hands `{ typeAs }` to `setPageTagList()` / `addTagToPages()` (QA: two writes
  could leave a Person on no page, or a Topic). Its type-ahead also finds a tag by its label or an alias.
- **Search**: `person:`, `topic:`, `project:` (a value matches a tag's key, label or alias, case-insensitively,
  within that type), `type:person|project|topic`, `is:job`, `is:proposal`; quoted values take spaces. Facets keep the
  pages carrying a named tag (several: each must hold), narrow word and date results, and alone list those pages
  newest first, untranscribed pages included. A bare word equal to a label or alias still finds its tag. Unknown
  values stay words.
- **MCP**: `list_tags` returns `type`, `label` and aliases per tag, takes `type`, and with `tag` (key, label or alias)
  prints the tag's details; `search` takes the facets and labels its tags. Read-only: no tool sets a type.
- Nothing is typed without a click (decision 5's spirit for Phase D's name suggestions).

## v3.21.0 — Relink old transcripts (November 2026)

Phase B of [TRANSCRIPT-STRUCTURE-SPEC.md](TRANSCRIPT-STRUCTURE-SPEC.md). 99 transcribed pages (84 JPI Dotted, 8 JPI
Ruled, 6 Study Notes, 1 Printed Grid on 2026-11-19; the spec counted 100) were saved before the Aug 2026 line
matching, so `isTrustworthyTranscript()` rejects their links and Ink + text can't light a line's ink. The 3.17 Reset
fixes a page by re-transcribing and **replacing** the transcript, which throws away Josh's corrections and carries
task state by text only. Relink keeps the transcript and takes only geometry from a new MyScript reading.

- **One page**: the Library header shows **Relink…** on such a page. The dialog asks before sending (one request of
  the 2,000 a month), then sends the page's ink, read from disk (no canvas needed), turned upright as Transcribe does
  (`rotateCanvasStrokes`), minus textless strokes and strokes linked to a line with a `kind`.
- **Align**: `alignLines()` moved from `mcp/core/transcript-check.js` to `src/lib/line-align.js` (the MCP re-exports
  it), and compares text with the task marker stripped, so MyScript's `☑ order steel` matches a DONE line. Each stored
  line is **matched** (≥ 0.85), **to confirm** (0.60–0.85: Link / Don't link) or **no ink** (kept as it is); a
  reading with no partner is **ink left over**: Leave unlinked (default), Add as new line (MyScript's text, a new id,
  placed by y), or Not text (Phase A's flag). Make sketch joins these in Phase E.
- **Word fixes** (decision 2): where a pair differs in a word, MyScript's word shows in amber with **Use**. Nothing
  changes unless clicked; a taken fix replaces the word's letters (its punctuation stays) in the same save.
- **The write** is a plan kind of its own, `planTranscript(…, { relink })` (`lib/relink-plan.js`), saved through
  `savePageToFolder({ relink })` and then `refreshAfterSave()`: linked lines' `yBounds`, every sent stroke's `lineId`
  (the line whose MyScript line covers it most, by `strokesIntersectingLine` with the run's batch origin, now in
  `storage/line-match.js`), `lastTranscribed`, `lastUpdated`, and the fixes and added lines. Never line ids, other
  text, order, indent, `parentId`, `checked`, `marker`, kind lines, points or flags, so no task state needs carrying.
  Every MyScript line competes for strokes, so leftover ink keeps its own rather than handing it to a neighbour
  through the 1-unit tolerance. A copy of the page on the Editor's canvas takes the new links, or its next save would
  put the old ones back.
- **Bulk**: Settings → Maintenance → **Relink old transcripts…**, preview first like Convert task boxes (pages per
  notebook with line and task counts). Run goes page by page, newest ink first; a page where every line matched and
  no ink is left over is saved at once, the rest wait in a review queue (session-only). Stop finishes the page in hand.
- **Cache**: each MyScript run is kept in `<userData>/relink-cache/<bookKey>/<pageId>.json` with the page's
  `metadata.lastUpdated` (`electron/relink-cache.cjs`, IPC `relink:cache`), never in the data folder, so a second Run
  or reopening the dialog costs nothing. A page written since is sent again; the save itself re-checks the revision
  and refuses a stale run.
- **Guards**: the same four refusals as Claude's edits (a Library draft, any transcript editor open, a pending Editor
  transcription, a re-transcribe reset), now read by one function, `stores/page-guards.js` `pageGuardState()`, for
  both; plus an already trustworthy page, no text lines, no ink to send. The dialog holds the page like an editor
  while reviewing.
- **MCP**: `get_transcript` and `color_by_line` name Relink where they said links are unreliable; the
  check-transcription skill suggests it for old pages before checking links.
- **Moved lines** (Josh, 2026-11-19): after the in-order pass, a no-ink line pairs with leftover ink elsewhere on the
  page whose text matches (`movedPairs`, moved from the MCP into `line-align.js` with a threshold and a filter;
  Relink pairs at `CONFIRM_AT` and only readings with bounds). Such a pair is a **confirm row marked "moved"**,
  starting on Link. Linking it changes only its `yBounds` and ink, never its order, indent, `parentId` or text, so
  3017/180's meeting (written mid-page, stored at the end) keeps its place in the transcript and gets its ink. A page
  with moved lines always waits for review. Confirm rows start on Link and word fixes stay substitutions only
  (Josh's answers).
- **Lines merged by hand** (Josh tried a real page, 2026-11-19): his #8, one line merged from two written rows, came
  back from MyScript as two lines, so it paired with the first at ~70% and the rest was ink left over. The alignment
  now lets one stored line take 2–3 **consecutive** MyScript lines whose joined text matches it
  (`line-align.js` `alignLinesJoined`, same `similarity` on the joined text, less a join cost per extra line, so a
  plain one-to-one pair still wins when it reads better and a stray mark after a line isn't joined on). The pair
  classifies by the joined similarity (#8: matched, 100%, no leftover). Its `yBounds` are the union of its MyScript
  lines', each MyScript line still competes per stroke and all of them give their strokes to that line; a link now
  names a list of MyScript lines. The dialog shows the joined reading with a ⏎ where the next line starts. The MCP
  keeps `alignLines` for now.
- **"Add to #N"** for ink left over: the stored line above it (its predecessor in the alignment, when matched or a
  confirm row on Link) takes the ink and its bounds widen; its text never changes. Within a run of unpaired rows the
  no-ink lines are listed first, so "above" never skips one.
- **Relink again**: a page already linked (a saved relink makes it trustworthy) can be relinked from the reader's ⋯
  next to the header's print menu, after a confirm ("This page's ink is already linked. Relink it again? Lines and
  task state are kept."). Every other guard still applies; the bulk run still lists untrustworthy pages only.
- **Fixes from Josh's run on B3017/P123**: the dialog stayed on "Saving…" after a successful save (close() refused
  while saving). The save's outcome is now decided by `afterRelinkSave()` (pure: done / ask again / back to review,
  never saving), set in a `finally`, and `trySaveRelink()` turns a save that throws into `ok: false`. Word fixes are
  offered only for a plausible misreading (`plausibleMisreading`: lengths within 2×, at most half the longer word's
  letters different, rounded up); MyScript had glued line 26's ink onto line 27 and offered a 55-letter run-on as
  the fix for "We'll".
- **Split while touching**: SettingsDropdown 395 → 303 lines (`settings/MaintenanceSettings`, dialogs in
  `settings/MaintenanceDialogs`). New components stay under 300 (RelinkDialog, RelinkRows, RelinkOldDialog).
- Not run against real pages or in the running app yet (MyScript requests wait for Josh's OK); unit tests mock
  MyScript.
- **Review fixes** (coordinator QA): the canvas copy is synced through Phase A's `syncCanvasAfterPageWrite`, which
  now takes `links` (the line each sent stroke was written with) and refreshes the on-disk index, so leftover ink
  saved as Not text no longer leaves the Editor's page looking unsaved (the separate `syncCanvasLinks` is gone). A
  letter-suffixed page is refused while its page number is on the canvas: the Editor keys strokes by the integer
  page, so P151b's canvas copy can't be told from P151's and would have written its old links back. A relink that
  links no line is refused (Save disabled in the dialog, `saveRelink` and the save refuse too): it made the page read
  as trustworthy with all its ink unlinked and dropped it from the list for good. A text line left unlinked is
  written with `yBounds: null` instead of keeping its pre-fix bounds.
- **Decorative ink held back** (Josh's run on B3017/P125, 2026-11-19: underlines and a two-column table's rules made
  MyScript misread whole lines, giving garbage readings, "no ink" rows and ink left over). Before sending, the reader's
  Relink…, Relink again and the bulk run run Deselect Decorative's detector (`lib/stroke-filter.js`, unchanged: never
  a task box, strike-throughs left) on the strokes **as sent**, the turned copies, so an underline is horizontal
  (`lib/relink.js` `holdBackDecorative`). Those strokes are not sent and are recorded in the run as `heldBack`
  (cached with it, with their counts). The review shows "N underlines / boxes / circles not sent" with **Mark them Not
  text**, ticked by default (the bulk run uses the default). Ticked, the save writes them `textless: true`,
  `lineId: null`; unticked, `lineId: null`. Either way a held-back stroke never keeps its old link: those links are
  the pre-fix ones and the page reads as trustworthy after. A cache entry without `heldBack` predates the filter and
  is sent again. Not added: holding back is all or nothing per run; to send one of them, use Relink selection.
- **Relink selection…** (Josh's choice for hard pages): the Editor's selection ⋯ (and the right-click menu, which is
  the same menu, `SelectionTranscriptMenu`) sends only the selected strokes of **one** page through the same dialog
  (`stores/relink.js` `openRelinkSelection`). A selection over several pages is refused with the reason in the log
  (simpler than running page by page, and one review per page is what the dialog shows). Also refused: a page with
  unsaved canvas changes ("save first": Relink writes from the disk), and every Relink guard but "already linked"
  (a deliberate pass, like Relink again). A partly loaded page is fine: only the selection is sent and the save treats
  every other stroke on disk alike, loaded or not. Selected Not text and kind-line strokes are still never sent;
  nothing is held back (the selection is Josh's choice; Deselect Decorative is one click away) and nothing is cached.
  Every run needs the dialog's Send click.
- **Several passes** (a table relinked a column at a time): only the strokes sent get new links. Ink not sent is
  unlinked when the page was not trustworthy before the save (its links are pre-fix) and keeps its links when it was;
  a stored line this pass doesn't link gets `yBounds: null` on the first, and on the second keeps its `yBounds` while
  some kept ink still links to it (otherwise null, so a line left with no ink never shows a stale position). The save
  decides from the page on disk (`isTrustworthyTranscript(onDisk)`, passed to `planRelink` as `trusted`). On a
  linked page the dialog calls such rows "not in this selection" instead of "no ink". The "no stored line linked"
  refusal applies to each pass. The reader's Relink sends all ink but textless, kind-line and held-back strokes, so
  for it nothing changes.

## v3.20.0 — Delete lines in Edit Transcription; "Not text" ink (November 2026)

Phase A of [TRANSCRIPT-STRUCTURE-SPEC.md](TRANSCRIPT-STRUCTURE-SPEC.md). The Edit Transcription dialog had merge,
split, indent and move but no delete: a scribble, an underline or a box read as words could only be merged into a
neighbour, or emptied (which deleted it on save, though nobody would guess). Either way the line's strokes lost their
link, so the next Transcribe sent the same ink again and the deleted line came back.

- **Delete in the dialog**: a toolbar button, `Ctrl+Shift+K`, and Backspace on an empty line. It acts on the ticked
  lines, else the focused one (`lib/delete-lines.js`). A line with children asks **Delete line** (its children move up
  one level) or **Delete block** (they go too); ticked lines are each deleted alone. Deleting a task asks first and
  names it ("Delete the task 'schedule coord. meeting w/ Tom'?"), the same rule as Claude's `task_ok`: its state goes
  with it. Undo / Redo cover it: the history now holds the deleted lines beside the lines
  (`editor-lines.js` `startHistory` / `pushHistory` / `stepHistory`), so an undone delete is no longer reported to the
  save.
- **The ink**: while any deleted line had ink, the footer asks *Ink of deleted lines:* (•) **Not text, never transcribe
  it** ( ) Transcribe it again next time. Not text is the default (decision 1: most deleted lines are a scribble or a
  box). The choice applies to every deleted line in that save. A saved line has ink; so does a line of a run not saved
  yet (its strokes were sent): the save matches its strokes the way it matches a new line's, and a stroke it shares
  with a kept line goes to the one it overlaps most, a tie to the kept line.
- **Library Edit** gets the same three: Delete block, the task confirm and the ink choice (counted over saved lines the
  draft deleted, not merged). Its single-line delete stays (the toolbar and Backspace act on the focused line).
- **`textless: true`**, a new optional stroke field, omitted when false like `sketch`. A textless stroke has
  `lineId: null`, is never sent by Transcribe (`groupStrokesForTranscription`, and the toolbar's untranscribed count)
  and is never matched to a line by a save (left out of the save's matching strokes, Reset's replace included).
  `strokeToStored()` adds it to its fixed key list. `planTranscript()` returns `textlessIds` (and `deletedInkIds`);
  the save applies them beside `lineIdAssignments` in the same write, and returns them so the canvas copies follow
  (`stores/textless.js` `applySavedDeletedInk`, not an unsaved edit). Library Edit and the Pages tab's Edit structure
  settle the ink through `lib/deleted-ink.js` `relinkAfterEdit()`. No stroke is ever deleted.
- **Leave out of transcripts / Include in transcripts** for the Editor's selection, from a new ⋯ in the toolbar's
  selection group and from a right-click on the canvas (`canvas/SelectionTranscriptMenu.svelte`). The spec named
  "the context menu and the selection toolbar's ⋯"; neither existed, so both were added. A toggle on a stored stroke
  is a **modification** in both `pendingChanges` and `computePageChangesFolder()`.
- **Three-way on the canvas.** A loaded stroke carries `textless: true` only when stored so; Leave out sets `true`,
  Include sets `false`, and only an explicit `true` / `false` is saved or counted as a change. Rejected: syncing it
  two-way like `sketch`. Library Edit can flag ink while the same page is loaded in the Editor, and that stale copy's
  next save would have silently cleared the flag.
- **Emptying the transcript in the dialog** (every line deleted) now saves as an empty transcript
  (`hasTranscriptToPlan`); before, a confirmed result with no lines was skipped as "no transcription".
- **MCP**: `check_transcript` stops counting textless ink as ink in no line: the diff says "N stroke(s) linked to no
  line (not counting M left out as Not text)", the rows reply names the count, rows of textless ink are not
  "not transcribed", and the PARTLY TRANSCRIBED warning and `list_pages`' `partly` leave it out of the total.
  `color_by_line` says how many of the dark strokes are Not text. Claude's own deletes (`edit_transcript`) still only
  unlink: Claude never sets ink flags.
- Library Ink + text draws textless ink like other unlinked ink (no change needed: it has no `lineId`).
- **Splits while touching**: TranscriptionEditorModal 624 → 493 lines (TranscriptEditorHeader, TranscriptEditorFooter,
  shared DeleteLinesPrompt and DeletedInkChoice), TranscriptPane 353 → 319 (TranscriptEditList), StrokeCanvas
  2,882 → 2,810 (SketchActions), TranscriptionView 755 → 720 (its line merge helpers moved to `lib/editor-lines.js`).

- **Review fixes** (coordinator QA): a deleted line of an unsaved run flags only strokes that were in its batch
  (`sentStrokeIds()`, from the in-memory `transcribedStrokeIds`; the match is by Y alone, so a sketch beside the line
  was flagged too), and only unlinks when the batch is unknown. Library Edit and the Pages tab bring a page loaded on
  the canvas in line after their writes (`syncCanvasAfterPageWrite`; `relinkAfterEdit` reports the strokes it
  unlinked), and the Editor's save never syncs a canvas link that isn't a line of the transcript written (a stale copy
  pointing at a deleted or merged line used to write it back, or wipe the live link). Leave out keeps the link in
  memory (`textlessFrom`) so Include before a save restores it (it used to stay null while the disk had it, and
  Transcribe sent the ink again). Library Edit's ink choice counts only deleted lines with linked ink (from the
  reader's cached doc). `copyMarkdown` moved to `lib/clipboard.js`.

- **An emptied line is a Delete** (Josh, 2026-11-19). At Confirm, a line left empty in the dialog is deleted like
  one deleted with Delete (only itself: its children move up a level): a task asks first, naming it by its text when
  the dialog opened, and its ink follows the footer's choice, which shows while an emptied line has ink. Before, an
  emptied line was dropped on save with its strokes only unlinked (the Pages tab even kept it as an empty line).
  Library Edit never removed emptied lines (it saves them as empty lines), so it is unchanged.
- Not text ink is drawn like any other ink in the Editor, on purpose (Josh, 2026-11-19).

Not in this release (later phases): Relink (B) skips textless strokes when it is built.

### Also in v3.20.0: audit and cleanup (2026-11-13)

A code audit, area by area, released with 3.20.0 (it was listed as Unreleased).

**Selected strokes in the print list.** The Editor's selected strokes join the print list beside whole pages, one
item per pen page ("JPI Dotted — P42 · 12 selected strokes"), printed from memory, so freshly imported ink prints
without being saved first. The header's Print adds the selection when opened from the Editor with strokes selected
(the same selection is added once: an item's key names its strokes, `selectionItems()`); the Print dialog's left
panel lists it first as **Selected strokes** (`P42 · 12` chips, Add all), toggled like the notebooks' pages, and the
list reorders and removes them like pages. A selection item prints as ink on its page's full paper whatever the
Strokes / Transcript / Both choice (`inkOnly` in print-html.js; a hint says so). This replaces the separate
Print selection mode (its own `selectionPrint` store, `PrintSelectionPages`, the Export ▾ → Print selection… item):
one dialog, one job path (`buildJob` loads each item from disk or memory).

**Zoomable activity strip.** The Timeline's strip used to fit all the ink into its width, bucketing days to keep
columns 4 px wide, so it got coarser every year: at five years a column was about 9 days, one day half a pixel, a
one-day range drew as a 16-day window, and the buckets counted from the first day with ink, so the book filter
regrouped them. Now the strip is a view over the ink: the mouse wheel zooms between 14 days and all of it, anchored on
the middle of the month under the pointer (shaded while hovered) so that month stays put, or on the pointer when
zoomed closer than a month; a thin native scroll bar under it pans (6 px, hidden when nothing is off screen; the
track lost 4 px to pay for it, so the strip is 2 px taller than before). Columns follow the calendar (days while a
day gets 3 px, then Monday weeks, then months) and the labels step from days to weeks, months, quarters and years.
The view opens fitted to the range (about six times its length, at least 90 days), follows the range only when ‹ ›,
Today, Range ▾ or the feed moves it out of sight (slid just far enough, widened for a longer range), and is
session-only like the Library's place; dragging the window near an end scrolls it. Rejected after a mockup: an
overview line above the strip and All / Year / Quarter buttons (a second row of controls on top of the feed).

**Fixes**

- After a save, the unsaved dot stays lit while any page the save dialog listed with changes was left unticked
  (`leftUnsaved`). `recordSuccessfulSave()` no longer clears the dot per page (it went out after the first page
  written); the save clears it once, at the end, only when nothing is left.
- Clear asks first when the canvas has unsaved changes (the dot, or any stroke `hasPendingChanges` says is not on disk). In the Edit Transcription dialog, a backdrop click or Escape
  asks before discarding edits (Cancel still closes at once).
- A corrupt `_aliases.json` or `_volumes.json` reads as empty instead of failing notebook names and volume routing;
  the next write first copies it aside as `<file>.corrupt-<ms>` (`readSidecarJson()` in `electron/page-store.cjs`).
- A save settled every deletion mark, even on unticked or failed pages, so those deletions never reached disk. Only
  marks on pages that were written are settled now (`settledDeletionIndices()`).
- After a save, point-edit mode exits and `filteredStrokes` clears. `isSaving` no longer sticks when nothing was
  written. Clear drops pending transcriptions and resets, and exits point edit.
- Ctrl+Shift+Z redoes in the Edit Transcription dialog.
- The save dialog's Escape cancels; it shows compute errors and ignores stale runs.
- Volume keys sort by `compareBookKeys()` in Review, the Editor text view and the stroke list (they sorted as NaN).
- Cancelling a page resize restores the page. Escape closes the Layout and Export menus and cancels a page drag.
  The SketchStylePopover's Escape no longer also clears the selection.
- Atomic writes: temp names are random, a failed temp is removed, and writes to one path are serialised (overlapping
  renames raised EPERM on Windows). Alias and active-volume writes take a lock like the sidecars. The serializer
  wrote invalid JSON for an empty shell.
- A typed data folder now resets the views. Settings closes on Escape. CreatePageDialog's Escape handler no longer
  runs (or calls `preventDefault()`) while closed. Export SVG closes on Escape.
- The Reader says "Could not read this page" instead of showing blank ink.
- Claude edits: a log failure after the save is a warning, not an error. `expect` accepts a task's own label and
  `set_text` drops it. `get_transcript` numbers lines `#n`. The write tools return tool errors for a bad book or page.
  Edit-log file names are lowercased.

**Cleanup**

- Line counts: ActionBar 1100 → 405 (Save in `stores/canvas-save.js`, Transcribe in `stores/canvas-transcribe.js`,
  popups in CaptureProgress), TranscriptionEditorModal 1186 → 617, SaveConfirmDialog 838 → 575, TranscriptPane
  448 → 353, TimelineFeed 450 → 402, `main.cjs` 1604 → 1383 (the page store is `electron/page-store.cjs`).
- Shared gesture teardown in StrokeCanvas. `console.*` → `debug()`. Dead code removed (the single-result
  transcription store functions, `printRefOf`, TranscriptionPreview's edit mode). A11y labels added; the build has
  no a11y warnings.

**Docs**

- The v1 / LogSeq-era docs and the built-feature mockups moved to `docs/Archive/`. The inventories in
  ARCHITECTURE and TESTING were checked against `src/` (89 test files, 1,869 tests).

## v3.19.0 — Tag pages from the Editor (November 2026)

The Editor could tag a page only from a Transcripts card (after a MyScript run this session) or the Edit
Transcription dialog's footer, so a saved page loaded onto the canvas had nowhere to be tagged. This finishes the
"tags everywhere a page appears" item from the tags and tasks UX review (gap G15; "tags on the Editor canvas
header", listed there as Later).

- **🏷 Tags on the canvas toolbar**, beside Layout ▾ (`canvas/CanvasPageTags.svelte`). It opens a popover with one
  `PageTagsInline` row per page: the selection's pages when strokes are selected, else every page shown, at most
  six (`lib/canvas-page-targets.js` `tagTargetPages`). The button shows how many distinct tags those pages carry,
  as a plain grey count with a tooltip: the first build's coloured dot read as a notification.
  It sits in the fixed Tools group rather than the scrolling strip: at ordinary window widths the strip already
  scrolls, and a button at its end was the first thing clipped. Rotate's rule (one page: the selection's, else the
  only page shown) moved into the same file (`singlePageTarget`) so the two can't drift.
- Suggestions come from the page's scan record (`transcriptionText`, no page read) plus any unsaved MyScript lines
  for it (`suggestionLinesFor`); still never applied without a click.
- **Keys stay in the popover.** It stops keydown propagation, so Delete or Backspace on a focused chip can't reach
  the canvas and delete the selected strokes. Escape closes an open tag list first (TagInput), then the popover,
  with preventDefault so the canvas's Escape doesn't also clear the selection.
- **Pages tab cards** get a compact tag row under the header (`PageTagsInline` `compact`), suggesting from the
  card's saved transcript text, **only while that page is on the canvas**: a row under every card in a notebook
  was noise (Josh, 2026-11-12).
- **A press outside a tag field closes its list and leaves the field** (`TagInput`, window `pointerdown` in the
  capture phase). Blur alone missed the Editor canvas, which preventDefaults its mousedown, so focus and the list
  stayed put. Applies to every tag field (reader strip, tiles, bulk bar). `PageTagsInline` also takes a `heading` (the popover's B/P labels).
- The page selector's chips list a page's tags in their tooltip (read-only).
- Same storage rules as v3.1.0: `_tags.json` only, written at once, never an unsaved edit or a PageDoc write.
- Letter-suffixed pages are not handled specially: the canvas tracks integer pages, and suffixed pages are an old
  carryover (Josh, 2026-11-12).

## v3.18.0 — Claude edits transcripts through the running app; duplicate stroke ids (November 2026)

### Claude's transcript edits (option C, [MCP-WRITE-SPEC.md](MCP-WRITE-SPEC.md))

The check-transcription skill's first run (3017/180–186) produced about 25 corrections that Josh then had to retype.
Three ways to let Claude apply them were weighed: (A) the MCP writes the PageDoc itself, (B) a proposal sidecar the
app applies, (C) a local endpoint in the running app. A is a second writer: the app's copies (scan records, reader
cache, thumbnails, the open reader's `doc`) go stale, an open Library Edit draft saves every line verbatim and would
silently revert the edit, and it would need its own copy of the task / parent / `lineId` rules and the atomic write.
B was rejected in v3.16.0. **C** keeps the one write path and the app's guards, at the cost of the app having to be open.

- **Path.** `edit_transcript` (MCP) → `mcp/core/app-client.js` → `POST 127.0.0.1:<port>/transcript-edit` with a bearer
  token → `electron/mcp-endpoint.cjs` (main: checks the token and the shape only) → IPC with a request id →
  `stores/mcp-edits.js` (guards, `lib/mcp-edits.js` plan, `saveTranscriptLines(…, { base })`, `refreshAfterSave()`) →
  the answer back. Main answers 503 while the renderer isn't listening and 504 after **30 s** (Josh, over the spec's 15 s,
  for a minimised window; the reply says an edit may still have landed).
- **Addressing.** `#n` (as `check_transcript` prints it) plus `expect`, the exact text there; every number means the
  transcript before the call, resolved to ids first, so an insert never shifts a later op. All-or-nothing, ≤ 60 ops.
  Dry run by default; applying needs the dry run's `revision` (`metadata.lastUpdated`). A line sits at most one level
  under the line above wherever an op changed something nearby (the move or outdent that strands a child is caught too).
- **Never ink or task state.** Inserted lines get no ink; a delete's ink is unlinked by the save's scrub; a deleted task
  needs `task_ok`; `WAITING` / `CANCELLED` / `DOING` / `NOW` / `LATER` can't start a line. A typed box on a plain line
  makes it a task, as Library Edit does. Untouched lines are compared field by field before and after the save.
- **Guards** (also on dry runs): data folder set and the same as the MCP's; no Library draft; **no transcript editor
  open** on the page (Library Edit or the Pages tab's dialog, dirty or not — a clean Edit still holds the old lines
  and would save them back, so `isViewerPageDirty` alone wasn't enough: `transcriptEditorHold()` in `stores/viewer.js`);
  no pending Editor transcription; not reset for re-transcription.
- **Undo** `undo_transcript_edit`: the previous `transcript` and the scrubbed links go to
  `<userData>/mcp-edits/<book>-<page>.jsonl` before the save (dropped if it fails, stamped with the new revision when
  it lands; 20 per page). Undo restores it verbatim through `savePage()` only while the page is still at that revision.
- **Opt-in in both places** (Josh): the MCP registers the two tools only with `SMARTPEN_MCP_WRITES=1`, and the app runs
  the endpoint only while Settings → Data folder → "Allow Claude to edit transcripts" is on (default off). The endpoint
  file `<userData>/mcp-endpoint.json` (port, token, pid) is written owner-only and removed on quit or when turned off.
- **Notice:** a toast plus the Activity Log line for each applied edit or undo (Josh); dry runs show nothing.
- **Reader refresh.** `refreshAfterSave()` dropped the cache but an open reader page kept its own `doc`, so an Editor
  save (or now a Claude edit) wasn't shown until a page turn. It now signals `lastPageWrite`, and `PageSpreadView` reads
  the page again without blanking.
- Checked by hand on a scratch copy of 3017/180–181 in a separate profile over CDP: `IOP II` → `LOP II` and
  `LOP II` → `LOP III` (the "continued use" line) on 180; `2,500ps:` → `2,500psi` and the dropped name "Jason
  Thompson" inserted on 181. Dry run left the file alone; the open reader and the search followed the save; a clean
  open Edit refused the edit; a stale revision was refused; undo brought both pages back identical except `lastUpdated`.

Not done: a "Claude edits" list with Undo in Settings (optional in the spec), linking inserted lines to ink, task-state
edits, multi-page calls.

### Duplicate stroke ids: warning and cleanup

Found on B1211/P20 (2026-11-11): two strokes with the same id `s1794350059087`. Not a copy: 9 and 8 points with
different shapes and end times, saved in one go from the canvas. Their point timestamps overlap, which one pen
can't do, so one of them came in with a wrong start time (cause not pinned down; Josh had been snapping points on
that ink). Two causes on our side let it reach disk and stay hidden:

- **The save's append loop** checked each new id against the disk only, not against the other new strokes, so both
  were written. `existingIds` now grows as strokes land: an exact second copy is dropped, and a different stroke that
  shares the time is real ink and lands on the next free millisecond (start, end and point timestamps shift together,
  as Set time… does; 1 ms changes no visible date). Only strokes new to the page take part; one already on disk keeps
  its id. The save result counts these (`reIded`) and the Activity Log says so.
- **The Editor's load** (`mergeCanvasStrokes`) keeps the first stroke per id, so the second copy can't be seen or
  selected there, while a delete or point edit by id would hit both on disk. Loading such a page now logs a warning.

**Warning.** Main's capture-date pass already reads every `startTime`, so it counts `duplicateStrokes` per page (the
id IS the time); `TIMELINE_VERSION` went to 2 so existing caches are re-read once. `stores/duplicate-strokes.js`
reads the index: Settings → Maintenance shows the count in its heading and on the button, and a new set is logged
once as a warning (the Activity Log badge).

**Cleanup** (Settings → Maintenance → Clean up duplicate strokes…, `lib/storage/duplicate-strokes.js`): preview
first. The first stroke in file order keeps the id; an exact copy is removed; a different stroke is kept under a new
id unless its Remove box is ticked. Each page is re-read and a copy whose stroke changed since the preview is skipped.
Rejected: removing every later copy (B1211/P20's pair is two pieces of ink), and fixing duplicates silently on any
save (the user asked to choose).

## v3.17.0 — Re-transcribe a saved page; move transcript lines as a group; check_transcript fixes (November 2026)

From Josh's first full run of the check-transcription skill (3017/180–186).

- **Re-transcribe a saved page.** The Reset that existed (Pages tab, inside an expanded card) only cleared the
  in-memory links, and Josh couldn't find it once a page was saved and reloaded. It also didn't work: the save
  skipped any stroke already linked on disk ("already linked — leave it alone"), so the new lines got no ink, and the
  append-merge kept the old lines beside the new ones (or dropped a new line as a duplicate of an old one). Now
  the Editor's Transcripts tab lists the loaded pages with links under "Re-transcribe a saved page"; ↺ Re-transcribe
  (and the two older Reset buttons) marks the page, and its next transcription carries `replace`. That save writes
  the new run as the whole transcript, relinks every stroke of the page from it (so a drawing left out of the batch
  ends up unlinked, the 3017/182 fix), and carries task state from the old lines by text, the newly read box winning
  where it disagrees on open/closed. Re-saving the same run is a no-op (ids kept). Refused while the page is only
  partly loaded (a by-date load), since the replacement would have no lines for the rest. Undo restores the links
  until the save. Rejected: deleting the old transcript at Reset time (a write before anything replaces it).
- **Move ticked lines together** (`lib/move-lines.js`). Library Edit had per-line Alt+↑ / Alt+↓; the Edit
  Transcription dialog had no move at all. Both now move the ticked lines (the dialog: else the focused line) one
  step or to the Top / Bottom, keeping gaps between them. For 3017/180's 11/6 meeting, stored at the end: tick four
  lines, Top. The dialog path (`applyEditorLines`) used to keep a line's `parentId` unless its indent changed; a
  line whose parent is no longer above it is now reparented from indents.
- **check_transcript:** lines out of order were reported as missing on both sides (4 + 4 on 180) and are now paired
  as `MOVED`; spacing-only differences no longer count as wording (180 read 15.7% words different, mostly order and
  `IBC 2024` / `IBC2024`); a page with most of its ink in no line is flagged `PARTLY TRANSCRIBED?` with its rows
  marked `not transcribed`, and `list_pages` adds `partly` (186 was `transcribed: true` at 16%). Across the data folder
  that flags 7 pages (3017/142, 148, 186; 553/4, 5, 12; 390v2/2).

## v3.16.0 — MCP: check a transcription against its ink; the check-transcription skill (November 2026)

Josh has about 25 untranscribed JPI Dotted pages to transcribe and tag, and asked what it would take for the MCP to
send a page's strokes (after Deselect Decorative) to MyScript and compare the result with the ink.

- **Transcription stays in the app; the MCP only checks.** The Editor already transcribes many pages in one go (one
  MyScript call per page, untranscribed strokes only, sideways pages sent upright, lines matched to strokes on save).
  Rejected after a review: MyScript calls from the MCP (keys in plain text in the Claude config, quota spent out of
  sight, the batch origin and rotation would have to travel with a proposal, the "never calls MyScript" promise
  broken), in-memory proposals keyed by id (lost on every restart), and a `_proposed/` staging folder with a review
  queue in the app (a second write path; Edit Transcription already replaces a whole transcript safely).
- **Two `render_page` options, still nine read-only tools.** `color_by_line` colours ink by stored `lineId` with a text
  key (8 colours cycling in transcript order; around 15 distinct colours can't be told apart at 1000 px), only where
  `isTrustworthyTranscript()` allows. `show_decorative` draws in red what `detectDecorativeIndices()` would take, so
  a task box the detector would drop is visible before transcribing. No font is bundled: colour names in the key do
  the labelling.
- First real page (3017/178) showed what it is for: three lines with no ink linked, their ink drawn in a neighbouring
  line's colour.
- **Claude reads the page blind, then diffs.** Tried first: Claude's reading of three pages it hadn't seen (146,
  169, 176) matched Josh's corrected transcripts line for line (94 / 94) with ~3% of words different, mostly
  cosmetic; on raw MyScript output (180, 181, transcribed for the test) ~6% differed, every indent agreed, and the
  diff found a speaker's name whose text MyScript dropped while keeping its ink. The indent disagreements on the
  edited pages all sided with the ink. MyScript stays the step that makes the line links (Josh's call): linking
  strokes to Claude's lines by row geometry agreed with MyScript's links for 87–95% of strokes, and some of the
  disagreements were MyScript's mislinks, so it is a possible later fallback, not built.
- **`check_transcript`, the tenth read-only tool.** Without a reference it returns the written rows measured from
  the ink (left margin → indent column, a `wrap?` hint) and deliberately no transcript text, so it can be read
  before a blind reading. With `reference` (Claude's reading as markdown bullets) it aligns the stored lines with it
  in order and lists wording, indent, task-state and missing-line differences with each line's stroke count.
  Geometry can't tell a wrapped sentence from a sub-item (both start deeper under a full row; a "wrap" rule was
  wrong about half the time on 184), so rows only carry a hint and the text decides. The column step (4.6 mm) is
  measured on JPI Dotted.
- **The process is a project skill**, `.claude/skills/check-transcription/SKILL.md`: find pages, check
  decorative strokes, Josh transcribes in the app (by page, not by date: a by-date load left 180's 11/6 block out),
  Claude reads blind, diffs, checks the links, and reports corrections by stored line number. Its reading rules
  were settled in the tests: one bullet per item, level from the column capped at parent + 1, write what is on the
  page (Josh's abbreviations kept), struck text left out, sketches left out.
- **A drawing in the batch breaks the links below it.** On 182 MyScript's text was nearly perfect, but its box for
  the line above a sketch stretched over the drawing (yBounds 37–130 mm) and every later line's box came back
  shifted, so that line got 479 strokes and the five below it none. `check_transcript` now flags a line with more
  than 4× the median line's strokes (`LINKS BROKEN?`; 4 of the 33 trustworthy JPI Dotted pages), and the skill asks
  for drawings between text to be deselected before Transcribe, and for a broken page to be reset and re-transcribed
  before any text corrections. Not built: excluding sketches automatically (Deselect Decorative doesn't detect them).

## v3.15.0 — Notebook types and a type filter; the reader opens on Ink + text (November 2026)

Josh asked to tag notebooks by type (Work, Personal, …) and show only one type, "within settings or as an option in
the book filter drop down", and for a notebook's pages to open in Ink + text.

- **One type per notebook, in `pages/_book-types.json`** (`{ version: 1, books: { "<bookKey>": "Work" } }`). Not in
  `_aliases.json`: every reader of that file (the app's `formatBookName`, the MCP's `readAliases`, graph export)
  expects string values. A separate sidecar keeps the alias format untouched. Written like a tag change: at once,
  optimistic with rollback (`stores/book-types.js`), main applies one book per call under its own lock
  (`electron/book-types-sidecar.cjs`, same missing / corrupt / newer rules as `_tags.json`). Never in a PageDoc.
- **Free text, not a fixed list.** Types are compared without case and a new spelling that differs only in case joins
  the existing type (`canonicalType`), so "work" can't split Work in two. Rejected: several types per notebook; that
  is what page tags are for, and one type keeps the filter a single choice.
- **A volume inherits volume 1's type** until it gets its own (`bookTypeOf`), so starting Volume 2 of a work notebook
  doesn't drop it out of the Work filter. The Books tab shows the inherited type as the placeholder ("Work (from v1)").
- **Set in Settings → Notebooks** (BookTypeField on each volume row, suggestions from the types in use). Shown as a
  chip on the Library's notebook cards.
- **One filter, `bookTypeFilter` (localStorage, per viewer), for every notebook list:** the Library home (Notebook
  grouping) and its left Contents list, and the date features through `timelineIndexFiltered` (Days tab, Timeline
  feed, date loads into the Editor). It is picked from the Library header or from the book filter ▾'s "Notebook type"
  row (BookTypeFilterSelect, the same store). It is kept apart from the per-book exclusions
  (`timelineTypeExcludedBooks`), so "All types" restores exactly what the type hid and a new notebook of the chosen
  type appears without a click. The per-book filter still never hides a Library card; the type filter, a deliberate
  "show me only work", does. "No type" lists untyped notebooks. A filter naming a type nobody has any more stays
  listed as "(none)" so it can be seen and cleared. The open page's notebook stays in Contents whatever its type.
- Not filtered by type: Tasks, tag pages and search, which work across notebooks by design.
- **The reader opens on Ink + text** (was Strokes): the content mode's starting value in App.svelte / BookViewer.
  Still session-only; View ▾ changes it until the next launch.

## v3.14.0 — UX review after v3.13: one header, a left panel that follows the Library, quieter grids (November 2026)

Josh asked for another UI/UX review once Back / Forward, task chips and tag-page tasks had landed, and approved every
item (U1–U14 in [UX-REVIEW-V3.13.html](Archive/2026-11-built-feature-mockups/UX-REVIEW-V3.13.html), with mockups). Each was checked in the built app on a
copy of the data folder at a 1586×937 window.

- **One header in every view (U1).** In the Editor the header gained Save, Delete, Undo, Clear and Transcribe, 14
  buttons in all: at 1586 px the page scrolled sideways (1637 px wide), the Settings gear went off-screen and search
  shrank to "Search notes,". ActionBar stays mounted in the header (it owns the save dialog and in-flight handlers),
  but in the Editor its row is moved into the Editor pane's title row (`stores/editor-actions.js`: StrokeCanvas marks
  the slot with `use:editorActionsHost`, ActionBar moves itself with `use:placeIn`, and back when the Editor
  unmounts; a moved node keeps its handlers). In the pane the order is Undo, Clear, Delete, Transcribe, Save last.
  Outside the Editor the bar still shows whenever lib/capture-bar.js says so (pen connected, unsaved, busy), but as
  **Save only**: Delete, Undo, Clear and Transcribe act on the canvas. Rejected: shrinking labels to icons, which only
  moves the overflow to the next narrower window.
- **The active Library tab goes home (U2).** On a tag page, Tasks or a notebook, clicking Library did nothing
  (`navigateTo` returns `'same'`). It now calls BookViewer's `goHome()`, the breadcrumb's route (same unsaved prompt).
- **One place for the Timeline's range (U3).** The left Dates tab repeated the feed head's range menu (From / To, ‹ ›,
  presets) with an explanation box. The tab is now **Days**: a line saying which range it lists, then the day list.
  The range is set from the date ▾ at the top of the feed. "Latest day" reads "Latest day with ink" beside Today.
- **Transcripts is the Editor's tab (U4).** Outside the Editor its Review half was always empty and its Search half
  repeats the header search (same matching). `CONTEXT_TABS`: Library → Contents, Timeline → Days. The global search's
  "Browse every transcript in Transcripts → Search" shows in the Editor only; Ctrl+Shift+F was already canvas-only.
- **The Library's left panel follows its view (U5, `components/library-nav/`).** `libraryNavKind()` (lib/left-panel.js):
  beside Tasks, **Groups** (TaskGroupNav: the groups on screen with counts; a click scrolls to one); beside a tag's
  page, Untagged, Manage tags or Suggestions, **Tags** (TagNav: projects, keywords, Untagged, the open one marked; a
  click opens that tag's page); otherwise **Contents**. An open page always reads beside Contents, even one opened
  from a tag. The Tasks view's find box and its groups moved into stores (`taskQuery`, `shownTaskGroups`) so the view
  and the panel list the same groups.
- **A tag filter in one row (U6).** A notebook's FILTER box held 53 chips over 5 rows. TagFilterRow shows the 8 tags
  written most recently in this grid (`rankFilterChoices`: newest page carrying the tag, then count, then name), then
  "+N tags ▾", which lists the rest A to Z with a find box (Enter picks a single match). Chosen tags always show.
  Up to 10 chips are shown outright, since "+2" saves nothing.
- **A tag's page shows the other tags (U7).** Its own tag was the first filter chip (matching every page) and on every
  tile, pushing the co-tags into "+1 / +3". PageGrid's `hideTag` leaves it out of the filter, now labelled **Also
  tagged**, and off the tile labels (the tile's tag editor still lists it).
- **Task chips without All (U8).** All toggled every state on, then back to the default when all were on, which was
  hard to predict. The four chips stay; a **Reset** link appears only while the choice is not Open + Waiting
  (`isDefaultShown()`, `resetTaskStates()`); a state with no tasks is dimmed in place so the chips don't shift.
- **One name per sort (U9).** "Recently written", "Recent" and "Last edited" were the same sort: it is **Recent**
  everywhere ("Last edited" also suggested a file-write time, the `lastUpdated` trap). "Notebook" and "Page ↑ / ↓"
  are **Page order** (↑ ↓ where both directions exist).
- **Reader breadcrumb (U10).** "P179–P192 of 131" read as a page range (P180–P191 don't exist) followed by a count.
  `pagePosition()` now returns `names` ("P179 · P192") and `where` ("130–131 of 131"); the breadcrumb mutes the
  position (`pageCrumbParts()`). Not done: opening a page from a Recent grid in Single view (the review's "consider");
  the spread partner is still the next page in the notebook.
- **Rotation out of sight (U11).** Each reader page's ↺ Portrait ▾ ↻ sat on the page at 55% opacity. It is now hidden
  until the page is hovered, a small ⟳ then, and the full control when the ⟳ is hovered or focused (collapsed with
  `clip-path`, not `display: none`, so Tab still reaches it). A turned page keeps a faint ⟳.
- **An Editor that starts empty (U12).** With nothing loaded the tool rows, hint line and bottom bar hide, and
  EditorEmptyState offers Load a day from the Timeline, Pick pages… (left panel → Pages) and Connect pen. "Stroke
  Preview" is **Editor**; "Page Resets ▾" is **Layout ▾** (Reset Layout, Reset Sizes); the Strokes tab's empty text is
  one line.
- **Settings by use (U13).** Folding sections (SettingsSection, open state kept per viewer, a one-line status beside
  each heading): Pen, Notebooks, Data folder (with Rescan), Publish to LogSeq, Handwriting recognition (MyScript keys,
  open only until they are set; MyScriptSettings.svelte), Maintenance (Activity Log, Convert task boxes…). Emoji
  dropped from the folder buttons. SettingsDropdown went from 555 to 354 lines.
- **Library home head (U14).** Rescan moved into a ⋯ menu (`lib/storage/rescan.js` `rescanLibrary()`, also in
  Settings → Data folder); Manage tags shows only in Tag grouping.

## v3.13.0 — Back / Forward between views (November 2026)

Josh asked for global back and forward buttons, e.g. to check a page's strokes from a project's tag page and come back
to the project.

- **‹ › in the header**, right of the search field (straight up from the work area) (`HistoryButtons.svelte`), plus Alt+← / Alt+→ and a mouse's
  side buttons. Tooltips name where each goes ("Back to Tag: 2237-011").
- **The history watches the navigation stores** (`stores/view-history.js`: `destination`, `libraryNotebook`,
  `libraryView`, `viewerSelection`) instead of hooking every route, so tabs, tiles, crumbs, search, task links and
  Escape are all recorded without each caller knowing. Changes made in one handler settle into one entry (recorded in
  a microtask). An entry also carries `readerSequence` / `readerOrder`, so Back to a page opened from a tag keeps Tag
  order. Rules (`lib/view-history.js`): the same view refreshes the current entry, a new one drops forward, 50 kept.
- **A page turn replaces the current entry** (`replaceNextView()` in BookViewer's `turn()`), so Back from a page goes to
  where the reading started, not through every page turned. Go to page… and pages opened from grids, search or links
  are new entries.
- **Unsaved transcript drafts:** Back / Forward off a page with a draft asks `DISCARD_PROMPT`; No leaves the history
  where it was. Session-only; a data-folder change clears it (`resetForDataFolder`).
- Not restored: scroll positions, the Timeline's day, the Editor's canvas contents (the Editor is one view).

## v3.12.0 — Task chips toggle; a tag's page lists its tasks (November 2026)

Josh asked for the Tasks view's state pills to show or hide a state instead of picking one, so open and waiting items
sit together under each project; for a project heading to open that tag's page; and for a tag's page to list its tasks.

- **The chips are toggles** (`TaskStateChips.svelte`, `taskStatesShown`, lib `TASK_STATE_CHIPS`, `toggleShownState()`,
  `rowsInStates()`). Each of Open / Waiting / Done / Cancelled turns its state on or off; the default is Open + Waiting
  (`DEFAULT_SHOWN_STATES`). All turns every state on, and when all are on it goes back to the default. Every chip off
  is allowed and says so. One choice, session-only, shared by the Tasks view and the tag page. The single-state
  `filterTaskRows()` / `TASK_FILTERS` stay for the MCP server's `list_tasks`.
- **The Tasks view's head is sticky**: the chips, search and Group by stay at the top while the list scrolls.
- **A project heading in the Tasks view opens the tag's page** (`openLibraryView({ kind: 'tag', tag })`).
- **A tag's page lists its tasks right of the grid** (`TagTasksPanel.svelte`; below it when the pane is narrow; absent
  when the tag has no tasks). Which tasks: `taskRowsForTag()`. A project tag takes the rows whose `project` is that tag,
  exactly its Tasks view group, so a page tagged with two projects splits its tasks between them as the Tasks view
  does. A keyword tag takes every task on its pages. Same `TaskRow` (tick, ⋯, page link to the line), from the scan.

## v3.11.0 — Tag home: collapsible groups, Cards | Pills; a tag's pages sort by Last edited (November 2026)

Josh asked to fold the tag type headers so the tags under them are easier to reach, for a compact display with no
thumbnails, and to sort a tag's pages by notebook › page or by when they were written.

- **Projects and Keywords fold.** Each heading is a button with a caret and its tag count; what is folded is kept per
  viewer (`collapsedTagGroups`, `smartpen-library-tag-collapsed`). The Untagged card has no heading and never folds.
- **Cards | Pills** beside the tag sort chips. Pills (`TagPill.svelte`) show the tag, its pages and notebooks, and load
  no thumbnail, so 50+ project tags fit on one screen. Cards stay the default; the choice is remembered
  (`libraryTagView`, `smartpen-library-tag-view`). Same card data either way (`tagCards()` / `untaggedCard()`).
- **A tag's pages: Notebook | Last edited** (`TAG_PAGE_SORT_ORDERS`, `sortTagPageTiles()`, `tagPageSort`, one choice for
  every tag and Untagged). Notebook is the old order (book key, then page and suffix: `compareRecords`). Last edited
  uses the page's latest stroke (`pageDates().lastMs`, now carried on `pageTiles()` entries as `lastMs`), so a page
  written on several days sorts by its last; ties and pages with no timed ink fall back to notebook order, untimed
  last. Like the notebook grid's sort it orders the grid only: the reader still turns through in notebook order
  (`buildSequence` sorts by `compareRecords`).
- **Page tiles show the days written as a range** ("Sep 24–Oct 30", `tileDateRange()`) in place of the first day and
  "+n", in every page grid. A year other than this one is named once when both days share it, on each side when
  they don't. The day count moved to the tooltip. In a grid across notebooks the notebook name is now its own line
  above "P12", since the longer badge squeezed it out entirely on narrow tiles.

## v3.10.0 — Editor: copy from Review, Dates leaves the Editor; Timeline Today; notebook page sort (November 2026)

Josh asked whether the Editor still needs a Dates tab, why a load lands there, and for the reader's hover copy in
the Editor's Transcripts, to shorten import → transcribe → copy to LogSeq.

- **Dates is the Timeline's tab only.** The Editor's Dates tab (heat grid, tally, Load onto canvas, Order canvas by
  date) repeated the Timeline feed head, which already loads a session, day or range (book filter, large-load
  warning) and opens the Editor. Its Editor half is gone (and `ActivityGrid` with it); the Editor's tabs are Strokes,
  Transcripts, Pages. Kept beside the Timeline: range fields, presets, the day list that jumps the feed.
- **The canvas order moved to the bar below the canvas** (`CanvasControls`, Order: Book | Date). A Timeline load
  still sets Date itself.
- **A load lands on Strokes.** The panel kept whatever tab was active, so a Timeline load opened the Editor on Dates
  (and a reader load could open on Transcripts). The Timeline's loads and `loadPageIntoEditor()` now
  `setActiveTab('strokes')` (not `revealLeftPanel`: a collapsed panel stays so). A Pages-tab Import stays on Pages,
  where you are picking pages; a transcription run still switches to Transcripts.
- **Copy from Review.** Each Review card starts open and shows the run's lines through `TranscriptLines`
  (`ReviewTranscriptLines.svelte`), with the reader's hover copy on top- and second-level lines (that line and its
  children, `subtreeLines`) and a copy button for the whole run in the card header. Read only: no task box or ⋯
  menu, since those write the PageDoc and these lines are not saved yet.
- **Task boxes are read before copying.** An unsaved run still has `☐` / `[ ]` / `TODO` (`☑` / `[x]` / `DONE`) in its
  text; the save is what runs `parseTaskMarker()`. `reviewLinesForCopy()` (`lib/viewer/transcript-markdown.js`) applies
  it to copies, so the paste is `- TODO …` rather than `- ☐ …`; a line that already has a state (an Edit Structure
  result) is kept as it is. The canvas text view's Copy used the raw lines too and now goes through the same helper.
- **The Timeline opens on today** when today has ink on disk, else on the last day with ink as before
  (`defaultTimelineDay()`). The default used to be picked once per session, so a page saved this morning, or the app
  left open overnight, still showed the old day; now each index refresh re-picks it while the range is the app's
  (`timelineRangeIsDefault`). A range the user sets is never moved. Never an empty today on its own: that is what the
  new **Today** button in the feed head is for (`showTimelineToday()`, shows today with or without ink). Ink still on
  the canvas and not saved is not in the index, so it doesn't count.
- **A notebook's pages sort Recent by default** (last written day, newest first; the same day puts the higher page
  first; untimed pages last), with **Page ↑** / **Page ↓** beside the notebook name (`sortPageTiles()`,
  `notebookPageSort`, kept per viewer in localStorage like the home's sort). The grid only: the reader still turns
  through the notebook in page order (`buildSequence` sorts its own keys). Tag grids are unchanged.
- Limitation: Review copies the run, not the saved page (after a partial re-transcribe, only the new lines; Edit
  Structure makes it the whole transcript). The reader still copies the saved page.

## v3.9.0 — Print to PDF / printer, print preview, Snap, a new Deselect Decorative (October–November 2026)

Everything since v3.7.1. The print feature was called 3.8.0 in the docs but never had its own bump or
release: `package.json` went from 3.7.1 straight to 3.9.0. Pen import also switches to the Editor when an
offline import starts (no separate entry).

### Print preview and line width (v3.9.0)

Josh asked to see a print before sending it and to set how heavy the pen lines print.

- **The preview is the PDF.** The Print dialog gained a third column (`PrintPreview.svelte`) showing the job's own PDF:
  main renders the document exactly as Save PDF does (`print:previewPdf`, `renderHtmlToPdf`) and hands the bytes back;
  the renderer draws one sheet at a time with pdf.js (`pdfjs-dist`, loaded on first use; its worker is bundled by Vite
  and runs from `file://` in the packaged app, checked). ‹ › or Page Up / Down step through the sheets; Enlarge gives the
  preview the whole dialog. It redraws 350 ms after the pages or options stop changing, one render at a time, newest
  waiting job next. Pages read for a job are kept while the dialog is open (`stores/print.js` `loaded`, cleared on
  every open and close), so a change of option rebuilds the document without re-reading the disk, and Save / Print use
  the same copies. A page that couldn't be read is not kept. Rejected: drawing the sheets in the dialog from the layout
  maths (no second layout engine: it can't know where Chromium breaks transcript text across columns and sheets), and
  Chromium's built-in PDF viewer (needs `plugins` on the main window and brings its own toolbar). The small sheet
  sketch beside the options went: the preview replaces it.
- **Line width in millimetres on the sheet** (slider 0.2–1.5 mm, step 0.05, default 0.5, Reset). It replaces Fine /
  Normal / Bold, which multiplied the reader's width and so printed thinner whenever a page was shrunk (a Letter page
  in half a sheet came out at ~0.3 mm). Now `inkSvg()` divides by the page's scale (`lineWidthFactor()`), so the
  same setting prints the same line at any size; sketch strokes take the same factor and keep their thick-and-thin. One
  user unit at true size is ~1 mm (Ncode is 2.3707 mm, `NCODE_SCALE` 2.371), so the default matches the reader at
  true size; shrunk pages now print a little heavier than before. A saved Fine / Normal / Bold is read once as 0.35 /
  0.5 / 0.8 mm.
- `vitest.config.js` excludes `.claude/**`: an agent worktree there carries its own copy of the tests, which doubled
  the count and ran other branches' code.

### Print (to PDF or a printer) (v3.8.0)

Josh writes mostly in A5 notebooks (JPI Dotted, Study Notes) but prints on Letter, and wanted pages printable as ink,
transcript or both, with half-size pages side by side on one sheet. Reachable from the printer menu in a reader page's
header and **Print…** in a page grid's Select bar.

- **Print list** (Josh: pages from several notebooks, in his order). A session-only list (`stores/print.js`
  `printList`, like the rest of where you are in the Library) filled from a grid's Select bar (*Add to print list*), a
  reader page's printer menu, and a Timeline sitting's or day's ⋯ menu; the header's **Print list N** button opens it.
  The Print dialog shows its pages in print order for every job (`PrintPageList`): drag or ↑ ↓ to reorder, ✕ to leave
  one out, *Sort by notebook*. A one-off print (one page, a grid selection) edits its own copy; opened on the list, edits
  write through. Not saved across launches: it is a gathering step, not a document. Rejected: selecting across grids
  (selection is per grid visit, and a cross-grid selection would be invisible while you browse elsewhere).
- **Pick pages inside the dialog.** A left panel (`PrintPagePicker`) lists every notebook as an accordion of page chips
  from the scan records (no page reads): click adds to the end of the list, click again removes, *Add all* per
  notebook. With it the header's **Print** button is always shown (a badge counts the list) and opens straight onto it.
- **Print to a printer** (`print:toPrinter`) goes through the Windows print dialog, preset to the job's sheet size and
  orientation (`@page` orientation does not reach a driver by itself, so both are passed explicitly); printer, copies
  and two-sided are chosen there. Silent printing to a chosen printer was tried and rejected: Chromium can't drive the
  "print to file" drivers (Microsoft Print to PDF, Adobe, Bluebeam) without their filename prompt, and the job hung with
  no callback. The print window is owned by the main window so the dialog belongs to this app. While testing, an
  unanswered dialog from a stray test process got in the way of Josh's other Electron apps; the app's own dialog is
  always answered or cancelled by the user. Josh confirmed Save PDF and Print on a real printer (2026-11-02).

- **Main renders it, not the OS print dialog.** The jpi-tools Doc Exporter had to settle for `window.print()` because a
  LogSeq plugin can't reach `webContents.printToPDF`; this app owns its main process, so it can. The renderer builds one
  self-contained HTML document (`lib/print/print-html.js`: inline SVG ink, data-URL backgrounds, no scripts) whose
  `@page` rule is the sheet; main asks where to save, loads it into a hidden window with JavaScript off and calls
  `printToPDF({ preferCSSPageSize: true })`. No driver scaling, no "Fit to page" surprises, selectable text, vector ink.
  The HTML goes through a temp file: a job with backgrounds is far past Chromium's URL length limit for a data: URL.
- **One layout: a flow of items down CSS columns.** A page's ink is a figure exactly one column tall, so it starts a
  column; transcript text flows after it into the next column and on to the next sheet. "2 per sheet" is a landscape
  sheet with two columns, so *Both* on A5 gives ink on the left half and its transcript on the right, and a long
  transcript simply continues. Checked in Electron 40 that Chromium fragments multicol across printed pages and honours
  `column-fill: auto` there (no balancing on the last sheet). Computing sheets in JS was rejected: it would need text
  measurement to know where a transcript overflows.
- **Pages are sized by their paper**, the Neo manifest's frame (grown to take in ink in the crop margin), whether or not
  the background is drawn; one Ncode unit is 8 × 7 / 600 in, so *Actual size* is true size. **Auto** picks 2 per sheet
  when every page prints at 80% or better in a column (A5 on Letter is ~0.87, a College / Letter notebook ~0.6), else 1
  per sheet, landscape when most pages are turned sideways. Display rotation is applied as in the reader.
- Transcripts print with task boxes drawn in SVG (no font needs ☐ / ☑), WAITING named, CANCELLED struck through;
  property and blank lines dropped as in the Markdown copy. Pages are read with `getPage`, not the reader's page cache
  (a whole notebook would evict the open spread). Options are remembered in localStorage.

Not done: no preview of the PDF itself (the dialog sketches the first sheet); 2 per sheet is always side by side, so
sideways A5 pages print small in it (pick 1 per sheet, landscape); no page numbers on sheets. One sheet layout per job: a list that mixes
Letter-size and A5 notebooks prints all of it 1 per sheet under Auto. Reordering by drag is unit-free code checked by
hand only; ↑ ↓ was driven in the app.

**Print selection… in the Editor.** The Editor's Export ▾ menu has **🖨️ Print selection…** beside SVG, enabled only
with strokes selected. It prints just the selected strokes, one print page per pen page, through the same document,
options and Save PDF… / Print… as a page print.

- **From memory, not disk** (`lib/print/print-selection.js`): the selection is grouped by page (book key, then page
  number, `compareBookKeys`) and converted with the save path's own `strokeToStored()` (moved to
  `lib/storage/stroke-format.js`, which has no imports, and re-exported from `save-page.js`), so force and the sketch flag
  survive (width runs print) and in-memory markers never get through. Unsaved strokes print; so do pasted copies once
  they sit on a page. A floating pasted copy has no page, so it is skipped and the dialog says how many.
- **In place on the full paper.** Each page prints on its paper frame (`resolvePagePaper()`, grown by `printFrame()` for
  stray ink), so the selection lands where it was written instead of being cropped and enlarged; without paper, the
  selection's own ink box. Auto therefore lays an A5 selection 2 per sheet like the whole page. The page's rotation
  applies; a letter-suffixed page has collapsed onto its integer page on the canvas, so it prints (and is labelled)
  under the integer page. Labels are notebook — page plus the selection's capture dates.
- **Strokes only.** A saved transcript can't be reliably matched to a selection of ink (stored `lineId`s are unreliable
  before Aug 2026), so Transcript / Both are hidden and the job is forced to Strokes; the remembered choice is left alone.
  `contextInk` can't print: it isn't in `strokes`, so it can't be selected.
- **Its own store.** `selectionPrint` (`stores/print.js`) holds a snapshot of the pages taken when the dialog opens;
  `printDialog` and the print list are never touched. `PrintDialog` reads one or the other: in selection mode it hides
  the notebook picker and page list and shows a read-only per-page summary with stroke counts
  (`PrintSelectionPages.svelte`). The options form moved to `PrintOptions.svelte` to keep the dialog under ~300 lines.

Checked by rendering real B3017 (A5) and B387 (Letter) selections through the same `printToPDF` call main uses: every
ink pixel of a selection print falls on ink of the whole-page print of that page (A5, Letter, and a quarter turn), a
mixed job orders B387 before B3017 with a `175b` selection under P175, and sketch strokes print as width runs. The
dialog was driven in an isolated app instance (select, Export ▾ → Print selection…, Cancel; the header's Print list was
still empty). Save PDF… and Print… were not clicked in the app (no OS dialog or print job from tests).

### Deselect Decorative: rewritten detector

Josh put its hit rate at 40-60%. Running it over the whole data folder (323 pages) showed why: every rule looked at
one stroke and was tuned to ideal shapes. Ovals round dates are ~20 × 5 mm (4:1, over the 3:1 cap) and overshoot their
start by 3-5 mm (over the 2 mm closure). Hand-drawn underlines measure 20-48 × their height (the rule wanted 50) and the
ones under numbers are shorter than 15 mm. Circled verse numbers are ~3 mm with ~20 pen dots (the rule wanted 4 mm and
30). Boxes round project numbers and scripture references are mostly drawn in 2-4 strokes, which nothing looked for. It
also deselected ☑ task boxes, so the line never became DONE. Counted by eye on 8 pages, the old detector caught about 25
of 104 decorations and the new one about 101, with no letter or digit taken (an estimate, not a labelled benchmark:
several of those pages were also used to tune it).

- **Underlines** are measured along their own axis (slope up to 10°, wobble up to 0.8 mm or 4%). 10 mm or longer
  always counts; 5-10 mm only with two letter-sized strokes sitting on it, so hyphens, dashes and t-bars stay.
- **Strike-throughs stay selected** (Josh's call): a line that cuts through more letters than sit on it is left in, so
  MyScript still sees the word crossed out instead of reading it as plain text.
- **Loops** (one stroke): closed with overshoot allowed, ≥ 85% of dots on the convex hull (a size-scaled tolerance;
  a flat 0.8 mm let small letters like g, y, D pass), path 0.85-2.3 × the hull perimeter (a box traced twice is ~1.9),
  and a stroke ≥ 70% inside it. A loop under 5 mm must be filled by its contents, not just hold a stray mark.
- **Multi-stroke boxes** come back, differently from the H+V pairs removed in March 2026: 2-4 strokes drawn within
  8 s, every one of them lying on the bounding box's edge, all four sides traced over ≥ 60% of their length, at least
  4 mm, and something inside. "Every one on the edge" matters: checking the group as a whole let a letter written
  inside straight after the box join it (the A of "Add", the 8 of "75:7-8"). They run before underlines, which would
  otherwise claim a box's top and bottom and leave its sides for MyScript to read as `|` or `1`.
- **Task boxes are never decorative**: ≤ 7.5 mm, square-ish, ink within 0.12 × size of 3-4 corners (a circle never
  gets nearer than 0.21 ×, so circled numbers of the same size still go).
- **Per page.** Pages share Ncode coordinates, so a box could "contain" another page's text. The canvas now detects on
  the visible pages only and maps back through `visibleToFullIndexMap`.

Found in passing: `selectAll(visibleStrokes.length)` (the toolbar's Select All, and Deselect Decorative with nothing
selected) selected full-array positions 0…n−1, the wrong strokes whenever a page was hidden. Both now select
`visibleToFullIndexMap`, as Ctrl+A already did. The "Advanced Filter Settings" panel is gone: its values were never
passed to the detector, and none of its thresholds exist any more.

Left as is: a box left open at a corner and drawn in one stroke is missed (one seen in the data); straight lines inside
sketches are deselected too, which does no harm to transcription; the slowest page takes ~35 ms.

### Snap a stray point to its neighbour

Found on B553 P3 / P4: three strokes still drew a line to the page corner after every other stray was deleted. Each was
a pen tap, one real sample plus the origin dot, and deleting the stray would leave one point, so the point editor
refused (with a warning only in the Activity Log). The tap is real ink (a period, a tick on a sketch).

**Snap** in the Edit Points panel moves the selected points onto their nearest unselected neighbour by index, `SNAP_OFFSET`
(0.05 Ncode, ~0.12 mm) to its right, so the stroke keeps its point count and stays a visible dot rather than a
zero-length line the renderers may drop. Only `x` / `y` change; times, id, force, timestamp and sketch flag are kept,
and it uses the same `pointsEdited` marker and save path as deletion. Full drag-to-move was considered and set aside:
far more canvas code (hit-testing, rotation-aware screen→Ncode, undo) for no extra help with the origin-dot problem.
Verified in the app on the three B553 P3 / P4 strokes (Josh, 2026-10-29).

**Snap is the default.** The panel's filled (green) buttons are now **Snap all** for the suspect points and **📍 Snap
selected**; Delete sits beside each as the quieter alternative, and the Del key still deletes. Snap fixes every origin
dot, a tap's included, and never loses a point, so it is the safer first choice; deletion is for a point that is truly
junk in a stroke with points to spare.

**Change detection had to learn about moves.** Both diffs compared point counts only, since deleting was the only edit;
a snap keeps the count and would have gone unsaved. The save dialog (`page-changes.js`) now also compares coordinates
at their stored 2 decimals. The dirty diff (`computePendingChangesMap`) has only scalar per-stroke state, so it reads
the `pointsEdited` marker instead, which the save already clears; storing coordinates there would make the on-disk
index as heavy as the strokes.

## v3.7.1 — Merge in Library Edit, transcript lines wrap; Make task without ink (October 2026)

### Merge in Library Edit; transcript lines wrap

Prose written across several pen lines (thoughts, not shortcut bullets) is transcribed one line per written line.
Joining them already worked in the Editor's Edit Transcription dialog, but not in the Library, and in both editors a
long line ran off the right of its single-line field.

**Merge in Library Edit.** Each line has a select box; Merge (Ctrl+J) joins the ticked lines, or the focused line and
the next, into the first one's place (`lib/editor-lines.js` `mergeTranscriptLines`). The merged line keeps the first
line's id and indent (Josh indents a paragraph's first line, so the paragraph may need one outdent; kept on purpose
until tested), joins texts with spaces, spans the parts' yBounds and takes the first task's state. The save points the
merged-away lines' strokes at the survivor (in-memory `mergedIds`, never written) instead of scrubbing them, so Ink +
text still finds the paragraph's ink. No hyphen repair at line ends (not needed for Josh's handwriting).

**Wrapping.** Both editors' text fields are one-row textareas that grow to fit (`lib/autosize.js`). A line is still one
line: Enter keeps its old job (new line in Library Edit, nothing in the dialog), and pasted line breaks become spaces
(`oneLine`). The edit row moved to `TranscriptEditRow.svelte` (TranscriptPane was over the size guideline), and Library
Edit's toolbar wraps in a half-width spread page.

### Make task without ink

Review finding T6: a plain line could become a task only by re-writing the ink. Not a task (v3.7.0) covered the
other direction.

**Make task.** In the Library reader, a plain line with text now has the same hover ⋯ menu as a task, with one item:
Make task (TODO). It goes through `setTaskState()` with `allowPlain`, the scan's summary is rebuilt so the line shows in
Tasks at once, and the toast ("Made a task") offers Undo. WAITING etc. are then set from the task's own menu. The menu
is offered only on lines with text, and only where task markers are clickable.

**Typed boxes in Library Edit.** Saving Library Edit now parses a leading `TODO` / `[ ]` / ☐ (or `DONE` / `[x]` / ☑)
on a plain line, as the Editor's dialog and transcription already did; before, it was saved as literal text. Only
new lines or lines whose text the edit changed are parsed, so an unrelated edit never converts a saved line that
happens to start with "TODO". A task's own state is never changed by text, and WAITING / CANCELLED are never read
from it. TranscriptPane's header no longer promises a checkbox control that didn't exist.

## v3.7.0 — tag and task fixes from the UX review; Not a task (October 2026)

From the tags and tasks UX review (`docs/TAGS-TASKS-UX-REVIEW.html`), the fixes that could lose state or catch the
keyboard. Each has a unit test.

**Task state survives every transcript edit.** Merging or splitting lines in the Edit Transcription dialog rebuilt
the lines without `checked` / `marker`, so a merged or split task was saved as a plain line, and a task merged under
a plain line lost its state in `applyEditorLines`. The merge and split now live in `lib/editor-lines.js`: a merged
line takes the state of its first part that is a task, and the first half of a split keeps it. The Editor Transcripts
tab's dialog lines now carry the state too.

**Editor saves no longer write back a stale copy.** The Editor Pages tab's save wrote the snapshot taken when the dialog
opened and never refreshed, so a tick made meanwhile was undone and Tasks kept listing deleted lines. The Library's Edit
mode had the same problem for a task change made after Edit opened (it only locks the page on the first keystroke).
Both now take the disk's state for any line whose state the edit didn't change (`keepDiskTaskState`). The Pages tab
also refuses to save over a Library draft and calls `refreshAfterSave()`. Locking the page from the moment Edit opens
was rejected: an untouched Edit would then trigger the unsaved-changes prompt.

**Undo isn't lost on a locked page.** Undo cleared `taskUndo` before the write, which the draft check then refused, so
the undo was gone without notice. It is now checked first and kept, and the toast's Undo is disabled with the reason.

**Keys.** In a tag field, Enter adds exactly what was typed unless a row was chosen with ↑ ↓. It used to add the
most-used tag starting with the text, so `beam` could become `beam-check`. The exact tag is listed first, and input
that normalizes to nothing lists nothing. Holding Backspace removes one tag, not all of them. Menus (the ⋯
OverflowMenu, the bulk bar's Remove a tag ▾) handle their keys in the window's capture phase and preventDefault them
(`lib/menu-keys.js`). As a result, ←/→ no longer turn the page under an open task menu, Escape no longer also leaves
Select or clears the reader's line highlight, and ↑ ↓ Home End move between items.

**Not a task.** The task ⋯ menu ends with Not a task, which makes the line plain (`checked: null`). It goes through
`setTaskState()` like the other states, the scan record's summary is rebuilt from the written page, and the toast
offers Undo. Only that Undo may turn a plain line back into a task; making a plain line a task by hand is still
open (review finding T6).

## v3.6.2 — MCP server trimmed: wasm renderer, pixel budget, nine tools (October 2026)

A third-party review found the read-only MCP server (`mcp/`) over-built around cost and deployment. This release takes
out what existed only to work around those two problems, and records why so it isn't added back.

**The renderer is `@resvg/resvg-wasm`, not the native `@resvg/resvg-js`.** While Claude Code ran the server, Windows
kept resvg's native `.node` file open, so `npm install` in the checkout failed with EBUSY. The workaround (a second
worktree `../smartpen-mcp` for the server, local `post-merge` / `post-rewrite` git hooks, `scripts/sync-mcp-copy.mjs`
and the `mcp:sync` script) is deleted: the server runs from the development checkout again, and `npm ci` succeeds with
it running (checked). The wasm build gives the same pixels (0 differing RGBA bytes on four real pages of 1,068–1,621
strokes, at 700 and 1000 px) at ~210–350 ms per dense page against ~75–105 ms native; a dense page renders in about
0.5 s end to end. Fonts stay off (the SVGs have no text).

**Images are budgeted by pixels, not bytes.** Claude's cost for an image is ceil(w/28) × ceil(h/28) visual tokens,
whatever its file size, so the `maxBytes` budget, the shrink-the-first-image logic and the custom 4-bit grayscale PNG
encoder (`core/png.js`) bought nothing; resvg's own `asPng()` is used. The rule: at most 4 images per call, each within
a 1,500 px long edge and 2,000 visual tokens (`fitWidth()`), defaults 1000 px (`render_page`) and 700 px
(`render_days`). The long edge alone was not enough: four square `fit: "ink"` crops at 1,500 px would be 11,664 tokens,
past Claude Code's 10,000-token warning for one tool result; with the token ceiling the worst case is 8,000 plus text.

**Tool surface: nine tools, PNG only.** Removed: `get_strokes` (raw coordinates were never needed to read notes, and
were the largest text results); `format: "svg"` (a dense page's SVG is hundreds of KB of path text, many times the
tokens of its PNG, and Claude reads it as text rather than seeing the ink); `render_days` modes `composite` and `by_day` (contact sheets shrink every page to a thumbnail, so they
cost as much as the pages they replace and read worse; with them went the caption fonts and clip-id rewriting); the
`rotation` override and `context: false` (the stored orientation and the grey context are what the app shows). Kept:
`fit: "ink"`, `transcript`, offset paging, the path guard, never-writes / no-network, the search and tasks parity tests.

**Startup line on stderr:** version (read from `package.json`), git commit (`unknown` without git) and the newest page
file's write time, so a stale checkout or a `SMARTPEN_DATA_ROOT` that has drifted from the app's folder setting shows
in Claude Code's MCP log.

## v3.6.1 — A task's project is the nearest project number (October 2026)

**Tasks file under the project they were written under, not just the page's first tag.** A page often holds two
meetings (`8:30 4981-003 …`, then `10:00 5444-006 …`), and tags are sorted, so "the page's first project tag" filed
every task on it under whichever number sorts first. `buildTaskSummary()` (and its mirror in
`electron/task-summary.cjs`) now records each task's `projectHint`: the first project number in the task's own text,
else the nearest one among the lines it sits under (the named parent, then shallower lines), else the last one on any
earlier line. `buildTaskRows()` uses it only when the page is tagged with that number, else falls back to the first
project tag, so an OCR misread or a number mentioned in passing never invents a project; the tag suggestions queue is
still how a number becomes a tag. On the real library 15 of 98 tasks moved, each to the meeting heading it was written
under. The Tasks view and the MCP `list_tasks` both take rows from `buildTaskRows()`, so they change together; the MCP
`tag` filter is unchanged (any tag on the page). `projectHint` is one scalar per task in the scan record, never written
to a PageDoc.

## v3.6.0 — Set time… for selected strokes (October 2026)

**Move the earliest selected stroke to a chosen time; the rest keep their spacing.** Editor → select strokes →
**🕒 Set time…** opens a dialog with the selection's earliest and latest times, a local date + time (seconds) field,
±day / hour / minute nudges, the resulting shift and each page's capture days before → after. Applying is an unsaved
Editor change (amber dot) like a sketch flag or a volume move; nothing is written until Save. Feasibility review and
mockups: [RETIME-MOCKUPS.html](Archive/2026-11-built-feature-mockups/RETIME-MOCKUPS.html).

**The id is the time, so a retime is a delete plus an add.** Stored ids are `s{startTime}` and saves are append-only,
so a retimed stroke saved naively lands under its new id and the old copy stays: every stroke twice, silently. The
fix is the `movedFrom` pattern: `shiftStroke()` stamps an in-memory `retimedFrom: { id }` (the FIRST disk id, so a
second retime before saving still names the stored copy; shifting back to it drops the marker), and the save unions
`getRetimedAwayStrokeIdsForPage()` into the deletion set. Two existing paths had the same blind spot and now read
`strokeDiskId()`: deleting a retimed stroke before saving and moving one to another volume both named the new id and
left the stored copy. A stroke that is both retimed and moved has its old id on the source page, so the move-away
handles it there and its marker lasts until `clearMovedFromMarkers()`.

**Collisions are refused, not nudged silently.** A shifted stroke landing on the exact millisecond of a stroke that
isn't moving (on disk or on the canvas) would be dropped by the dedupe. The dialog reads the affected pages once for
their ids and disables Apply with a "+1 ms" offer. Ids vacated by the selection itself, or by an earlier unsaved
retime, are free.

**The pen still has the old times: `pages/_retimed.json`.** Offline import dedupes by id, so re-importing pen memory
would bring every retimed stroke back at its original time. The save records `{ "<ncodeBook>/<page>": { "s<penId>":
"s<idNow>" } }` (physical page, since volumes share paper and the pen id doesn't depend on the volume) and import
drops those strokes with an Activity Log note. Chains collapse to the pen id (`s1 → s2`, then `s2 → s3` = `s1 → s3`);
a retime back to the pen time removes the entry. Written BEFORE the page: if the page write then fails the old id is
still on disk, and dropping the pen's copy of it loses nothing; a failed sidecar write holds the page save back.
Rejected: only warning to clear pen memory (import is exactly when a bad pen clock shows up), and remapping the
imported stroke to its new time (the retimed copy is already on disk, so dropping is the same result with less code).

**Save dialog** gains a Retiming count and a per-page "🕒 n retimed" chip; the summary row now wraps (nine counts no
longer fit). Checked in the app on a scratch data folder with a separate profile: +2 d 1 h on six strokes → the file
has six strokes at the new times (point timestamps shifted, force kept), `_retimed.json` maps all six; shifting back
restores the original ids and empties the sidecar. Not checked on hardware: the import drop (unit-tested).
Limitations: re-exporting a retimed page to LogSeq adds a second copy there; no separate undo after Apply.

## v3.5.0 — CANCELLED task state (October 2026)

**A fourth state, set by hand like WAITING.** A task that won't be done can be marked CANCELLED from its ⋯ menu (Tasks
view and reader); it is never read from text. It is stored as `marker: 'CANCELLED'` beside `checked: true`, the
mirror of WAITING beside `checked: false`. Rejected: storing it beside `checked: false`, which would make every
older reader (and the LogSeq copy before this version) show a cancelled task as open TODO; beside `true` it reads as
DONE, so it is at worst shown closed. `markerOf()` keeps a marker only on its own side, so a stray
`CANCELLED`-beside-`false` is dropped like a stray WAITING-beside-`true`. A cancelled task is drawn struck through
with a grey ✕ box / ⊘ marker and a CANCELLED chip, has its own Cancelled filter and count (the open badge is
unchanged), and clicking its box reopens it as TODO (the menu's "Restore (back to TODO)"); the menu always offers
the three other states. Copy all writes `- CANCELLED …`, which LogSeq treats as a closed task. Checked in the app on
a copy of the data folder: cancel from the row menu and from the reader, the file changes only that line
(`checked: true`, `marker`) and `lastUpdated`; reopen and Undo; saving from the transcript editor keeps the marker;
Copy all output.

## v3.4.0 — Tasks view, ticking in the reader, WAITING (October 2026)

**A task list built from the scan, not from reading pages.** After v3.3.0 about 98 lines across 120 transcribed
pages carry a TODO / DONE state, almost all under a meeting heading and most on a page with a project tag. Library ›
**Tasks** (`libraryView` `{ kind: 'tasks' }`, from a Tasks card on the Library home and a header button with the
open count) lists them, filtered Open / Waiting / Done / All and grouped by project tag, date written or notebook.
Each scan record carries a small `tasks` summary (id, text, state, parent line's text; text clipped), built in main
next to `transcriptionText` (`electron/task-summary.cjs`, mirroring `lib/tasks.js` `buildTaskSummary()`, with a
shared fixture test so the two can't drift). Rejected: deriving tasks from `transcriptionText` (it has no line ids or
state) and reading PageDocs when the view opens (the scan is metadata-only on purpose). The parent is the line
`parentId` names, else the nearest shallower line, because 12 of the real tasks' `parentId`s point at lines that no
longer exist. The project is the page's first project tag (tags are per page, so every task on a page shares it);
the date is the page's capture days from the timeline index, since stored `lineId`s are unreliable before Aug 2026
and a per-line date would need stroke reads. A page written over several days shows its range and groups under its
first day.

**A tick is a one-line PageDoc write.** `setTaskState()` (`lib/viewer/task-state.js`) reads the page, changes that
one line's `checked` (and `marker`), bumps `metadata.lastUpdated` and writes through `savePage()`. It never touches
`transcript.lastTranscribed`: that date says when MyScript last matched lines to ink, and `isTrustworthyTranscript()`
reads it. Instead of `refreshAfterSave()` (a full rescan and timeline refresh per tick) it updates the copies that
can change: the scan record's summary and `lastUpdated`, the reader's cached doc, and the open reader page, which
patches its doc from `lastTaskWrite` so it follows at once. Thumbnails, search and capture dates don't depend on the
state. It is refused on a page with an unsaved Library transcript draft (the draft's save writes every line verbatim
and would put the old state back), on a line that no longer exists, and on a line that isn't a task; nothing is
written then. The Editor needs no guard: its save starts from disk and keeps existing lines untouched, so a tick
survives it, and re-transcription keeps an existing line's state. `stores/tasks.js` applies a change optimistically,
like a tag change: an override shows it at once, writes to one page run in order, a failed write rolls back only that
task (only if nothing changed it since) and logs why, and the last change can be undone from a toast.

**WAITING is set by hand.** The third state is an optional `marker: 'WAITING'` beside `checked: false`, written only
for WAITING, so `PAGE_DOC_VERSION` stays "2.0" and older code reads the line as an ordinary TODO. TODO and DONE clear
it. It is set and cleared only from a task's ⋯ menu (in the Tasks view and beside a reader line), never read from
text, which is why "☐ waiting on …" lines stay TODO. Every place that copies a line carries it (`markerField()`: the
Library editor's clone and save, the Pages-tab editor; the transcript merge keeps existing lines as they are), and
Copy all writes `- WAITING …`. No DOING / NOW / LATER anywhere.

**Ticking in the reader.** In the Library's read-only transcript the ☐ / ☑ / ◷ marker is a button (DONE ↔ TODO) with
the same ⋯ menu beside it on hover. A task's page link opens the reader with that line marked by id (on any page,
not only trusted ones; its ink lights only where links are trusted) and moves Strokes to Ink + text so the line is
visible. Edit mode is unchanged and keeps `marker`. Not built: the ink snippet on hover from the mockup, and any
LogSeq copy or sync of tasks. Checked on a copy of the real folder after Convert task boxes: 98 tasks (82 open, 16
done); a tick, WAITING, Undo and a reader tick each changed only that line and `metadata.lastUpdated` on disk.

## v3.3.0 — Task boxes become TODO / DONE (October 2026)

**Boxes are a line's state, not its text.** A transcript line has had `checked` (null | false = TODO | true = DONE)
since v2.0, and the Library reader and Copy all already render it, but `mergeTranscript()` set it to null for every
new MyScript line. MyScript returns a drawn box as `☐` and a ticked one as `☑` at the start of the line, so they
stayed in the text and a paste into LogSeq gave `- ☐ Call Troy…` instead of a task. Each new line now goes through
`parseTaskMarker()` (`lib/task-markers.js`): `☐` / `[ ]` / `TODO` → TODO, `☑` / `☒` / `[x]` / `DONE` → DONE, marker
stripped (and a list dash written after the box). In the Oct 2026 data MyScript never read a box as O, D or 0 and
never put one mid-line, so the rule is start-of-line glyphs only. Not markers, on purpose: a bare `✓` (one in the data,
a remark rather than a task); lowercase or mixed-case `todo` ("Todo list for Friday" is a heading, and a typed
marker comes from LogSeq habit, which is capitals); and `WAITING`. Rejected: reading "waiting on …" from the text as
a third state. There were two such lines, and WAITING will be set by hand in the app instead, so those lines stay
TODO (from their box) or plain text (typed `WAITING`). The duplicate check now compares marker-stripped text on both
sides, so re-transcribing a page whose old line still says `☐ Call Troy` does not add a second `Call Troy`. An
existing line's `checked` was already kept through re-transcription, so a DONE is never reset by ink that still
shows an empty box.

**Converting pages transcribed earlier.** Settings → Data Folder → **Convert task boxes…** (`ConvertTaskBoxesDialog`,
planner in `lib/storage/convert-task-boxes.js`) reads only pages whose scan text can hold a marker, lists every line
it would change (page, TODO / DONE, old → new) and writes nothing until Convert. Each page is then read again and
converted from what is on disk at that moment; a line edited since the preview is skipped, not converted from stale
text. Writes go through `savePage()`, then one `refreshAfterSave()`. Only `text` and `checked` change, plus
`metadata.lastUpdated`. `transcript.lastTranscribed` is left alone because nothing was re-recognised, and that keeps
`isTrustworthyTranscript()` giving the same answer (it reads only the date, line ids, yBounds and stroke links).
Conflicts: a line whose `checked` is already set keeps it, because it was set deliberately (v1 migration, a Library
edit) after the ink was read. If the glyph agrees, the glyph is stripped. If it disagrees (`☐` on a DONE), the line
is left exactly as it is and listed as left alone, so the disagreement stays visible instead of being silently
resolved. None of the real data hit this case. Convert is disabled while a Library transcript edit is open, because
its save would write the old text back. On a copy of the real folder: 53 lines on 23 pages (41 TODO, 12 DONE).
Rejected: converting on read (every view and the scan text would need the parser, and the LogSeq copy would
disagree with the file) and converting silently at startup (it rewrites saved files, so it should be visible and
confirmed).

## v3.2.0 — Tag reading order, tag manager in the Library (October 2026)

**Reading a tag's pages as a book.** A tag's grid (or Untagged, or any grid with a tag filter on) only showed
thumbnails; opening one put the reader back in that page's notebook, so ←/→ left the tag at once. Now the grid hands
the reader its pages (`buildSequence`, `lib/viewer/reading-order.js`), sorted notebook then page, and the reader
starts in **Tag** order, with a Book | Tag toggle in the spread toolbar. Rejected: a third Library "mode" with its
own grid → reader route (the reader already exists; only what ←/→ walk changes), and re-evaluating the filter live
while reading (retagging the open page would pull it out from under you mid-read; the sequence is a snapshot of the
click, and pages deleted since are skipped). Tag order applies only while the open page is in the sequence, so a
page opened some other way (search, Contents, a feed card, Recent) reads in Book order and `openPageInLibrary`
drops the sequence. Switching to Tag from a page Book order turned to lands on the next tagged page
(`landingInSequence`). Go to page stays per notebook and switches to Book when the target is not tagged. Each grid's
filter is now kept for the session (`gridFilters`), so the crumb back from the reader finds the grid as it was. A
spread can pair two notebooks' pages: each page header already names its notebook, and the Contents highlight
leaves out the other notebook's page. `ReaderSpread` was split out of BookViewer, which was over the size guideline.

**Tag manager in the Library.** It is about pages, and the Library is where pages and notebooks are managed, so
it moved from the Settings dialog to a Library view (`libraryView` `{ kind: 'tags' }`, **Manage tags** on the
home, `Library › Manage tags`), restyled for the light reading surface; a tag's chip opens its pages, and the
Tag / Pages / Notebooks headers sort the table (click again to reverse; remembered per viewer as
`smartpen-tag-manager-sort`, `sortTagStats()` in `lib/tags.js`). A rename, merge, delete or reset of dismissals
now shows **Undo** in a bar above the table (`tagUndo` / `undoTagChange()` in `stores/tags.js`): a merge forgets
which pages had which tag, so a mistaken one could not otherwise be split again (merged the wrong way round only
needs a rename back). Undo puts back each page the change touched with the same `rollbackPatch` a failed write
uses, in one write. It covers only the last change and ends at the next tag change of any kind, a failed write or
a data-folder change (so nothing can have moved under it), and is session-only: undoing across a restart would
need a stored history, which wasn't worth a second sidecar.
`TagManagerDialog` and the Settings → Tags section are gone.

**The Library opens on its home each launch.** The open page used to be restored from localStorage
(`smartpen-viewer-selection`), so the first Library click of a session dropped you into an old spread. It is now
session-only, like the rest of the Library's place: coming back from the Timeline or Editor still returns to it.
The old key is removed at startup.

## Unreleased — Settings layout (October 2026)

Settings had grown into one long scroll, with the tag table in the middle of it. **Manage Pen Memory** left
Settings for the header's pen chip: it is about the pen, so while one is connected the dot and the pen's name
are a button that opens it (no button when disconnected, since the dialog needs the pen). The **tag manager**
moved into its own dialog behind Settings → Tags → Manage Tags: its table and Rename / Merge into… actions
need more than the dropdown's 400–500 px, and a long tag list pushed every setting below it out of view
(folding it in place was the alternative; a dialog gives it the width). **Notebooks** folds (a `<details>`,
closed by default, the open state kept in localStorage as `settingsNotebooksOpen`), being a row per notebook.

## v3.1.0 — Page tags (October 2026)

Spec: [PAGE-TAGS-SPEC.md](PAGE-TAGS-SPEC.md), with [mockups](TAGS-UI-MOCKUPS.html). Pages can carry
keywords (`beam`, `site-visit`) and project numbers (`P2026-141`, `2327-018`). The Library can be read by tag
as well as by notebook, any page grid filters and bulk-tags, project numbers found in transcripts are
suggested, and Ctrl K finds tags. PageDoc stays `"2.0"`; nothing in a PageDoc changed.

**A sidecar, not a PageDoc field.** Tags live in `pages/_tags.json`, keyed `"<bookKey>/<pageId>"` like
`_orientation.json`, untagged by absence. Putting them in the PageDoc was rejected for the same reasons
rotation was: a tag is not a stroke or transcript edit, and storing it there would route a label through the
append-only save path, `validatePageDoc()`, the SaveConfirmDialog diff and the unsaved-changes marker, and make
every tag change a rewrite of a 250 KB page. A tag change is written at once, is not an unsaved edit, and needs
no `refreshAfterSave()`: every view (grid tiles, tag cards, the queue, the search index, the reader strip)
reads the same store. Bulk edits (tag 40 pages, rename a tag on 300) are one small write instead of hundreds.

**One write handler, the logic in the renderer.** The spec sketched a handler per edit (set, bulk, rename,
merge, delete, dismiss, reset). Instead every edit is a map → map function in `lib/tags.js`, the store applies
it optimistically, and main gets the difference as a per-page patch (`storage:patchTags`:
`{ pages: { key: tags[] | null }, dismissed: {...} }`), applied read-merge-write inside one lock with an atomic
write. So there is one implementation of each edit (tested), main stays a validator (keys through
`requireBookKey` / `requirePageId`, tags must already be in normalized shape, a bad entry rejects the whole
patch), two quick edits to different pages can't overwrite each other, and a failed write rolls back only the
pages it changed, only where nothing has changed them since (the `setPageRotation` rule). Main's half is a
pure module (`electron/tags-sidecar.cjs`) so it is tested from Vitest. A corrupt file reads as empty and is
left alone by reads; the first tag change replaces it and says so. A file from a newer version is read but
never rewritten. Unknown top-level fields survive a write.

**Normalization.** Project numbers are recognised after trimming, removing spaces, dropping `[[ ]]` and
mapping dash types to `-`: `p 2026–141` and `[[P2026-141]]` are `P2026-141`; a job number gets no P.
Keywords are lowercase `a-z 0-9 - _`, whitespace to `-`, accents dropped, at most 40 characters. Page lists
are de-duplicated and sorted, project numbers first.

**Suggestions are pattern-only and never stored.** A number shaped like `P####-###` or `####-###` in a
page's transcript is offered, with the line it came from; ✓ tags that page only, ✕ dismisses it for that
page. Only dismissals are stored, so re-transcribing refreshes suggestions while a dismissal survives.
Validation against LogSeq / BQE was rejected for v1: the app can't see either, and a wrong number costs one
✕. Mapping letters to digits (`O`→`0`, `l`→`1`) was rejected: in real notes it would turn ordinary words and
codes into project numbers. Dates (`2026-10-21`), phone numbers and longer digit runs don't match. On the real
planner (book 3017) the pass finds 43 numbers on 79 pages, `9999-110` (overhead) on 33 of them; Dismiss all
handles that in one click.

**No page reads for suggestions.** The spec's background scanner read each transcribed page through
`getPage()`. The scan records already carry each page's stored transcript as `transcriptionText` (global
search uses it), so the pass reads those instead: no IPC, nothing through the page cache or the thumbnail
cache. Matching 740 transcribed pages takes about 15 ms. It still keeps the spec's shape: it runs when a
Library list view asks and the scan is idle (never during a scan or an offline import), reports progress,
can be cancelled, caches per page by transcript text, and keeps what it found apart from what is pending
(found − tags − dismissals, re-derived on every tag change), so a ✓ or ✕ anywhere updates every view at
once. It first yielded every 40 pages, which on a 1,036-page root left it waiting behind queued thumbnail
reads (2.4 s to re-check); it now yields after 12 ms of work (0.75 s including the queue's re-render). The
reader strip computes from the open page's record the same way.

**UI without growing the big components.** `LibraryBrowse` takes over BookViewer's home / grid branch
(BookViewer 302 → 301 lines with the strip added), `LibraryHomeHead` takes LibraryHome's header (189 → 128),
and `NotebookPages` renders the shared `PageGrid` (125 → 64). `PageGrid` is the generalized page-list source:
a notebook's records, a tag's (`recordsForKeys`) or the Untagged ones, with `TagFilterRow` (tags in this
grid with counts; All offers only tags that still match, so a click can't empty the grid), select mode
(shift-click range) and `BulkTagBar`. The reader's strip sits beside the spread and folds into one bar above
it under 900 px of reader (a container query, so it follows the pane, not the window); in a spread
`P12 | P13` picks the page. Opening anything still goes through `openPageInLibrary` / `openLibraryView`, so
the unsaved-transcript prompt stays in one place. Settings → Tags (`TagManager`) and the Tags group in Ctrl K
(always just above Pages; a project-number-shaped query matches the tag exactly) read `tagStatsList`, rebuilt
per tag change, not per keystroke.

**Volume moves carry tags.** Tags are keyed by page key, so reassigning a page's strokes to another volume
would strand them. `finalizePageMoves()` already decides whether a move emptied its source page into exactly
one target (that is when the transcript follows); it now reports those moves (`emptied`) and ActionBar passes
them to `carryTagsForMoves()`, which moves the source's tags and dismissals onto the target only when the
target has none. A partial move leaves tags where they are. Checked in the app: `390v2/1` reassigned to a new
volume 3 → the emptied source file was removed as before and its tag moved to `390v3/1`.

**Measured on a 1,036-page data root** (the real folder plus the planner copied into six more books, 691 pages
tagged): Group by Tag 150 ms, a 345-page Untagged grid 280 ms, a 173-page tag grid 250 ms, a filter click
about 280 ms, the queue (724 suggestions) 380 ms to open; only on-screen thumbnails load.

**Limitations.**
- Suggestions are pattern-only: no check that a number is a real project, and letters read for digits
  (`P2O26-141`) are missed.
- Tags don't follow a partial volume move.
- Project names aren't shown on chips (storage is unaffected if they are added later).
- No tags on Timeline cards or in the Editor; tags aren't exported to LogSeq.
- Tags on a page deleted later stay in the sidecar: hidden everywhere, but counted in Settings → Tags.
- "Recently written" in tag grouping is the newest capture date under the tag; no tag timestamps are stored.
- `SettingsDropdown` (already over the guideline) grew by six lines for the Tags section; `ActionBar` by four
  for the carry hook.

## v3.0.0 — Reading first (October 2026)

Reading-first UI: [READING-UX-SPEC.md](READING-UX-SPEC.md), packages A–E plus a pre-release
review. The app's frame and navigation changed (Library | Timeline | Editor, Library home,
page reader, global search); data did not: PageDoc stays `"2.0"`, sidecar files and storage
are untouched, and existing data folders open unchanged.

### Pre-release review: refresh after saves, safer keys and storage, cleanup (October 2026)

A review of the whole app before the 3.0.0 bump found loose ends that predate the
reading-first work but show more now that the Library and search keep their own
copies of the data.

**The reading views now follow writes made elsewhere.** The Library, its thumbnails,
the global search and the Timeline read in-memory copies: the scan records, the
reader's page cache, the thumbnail SVG cache and the capture-date index. Nothing
refreshed them after an Editor save, so a new page was missing from the Library and a
re-saved page kept its old ink in the reader until Rescan. Choosing a different data
folder in Settings changed where pages were read from but left the old folder's
notebooks, search index and dates on screen. `lib/storage/refresh.js`:
`refreshAfterSave(pages)` (Editor Save and Create Page: drop those pages' cached
docs and thumbnails, rescan, refresh dates; the scan is metadata-only and the index
incremental) and `resetForDataFolder()` (clear everything from the old folder, then
load the new one as boot does).

**A corrupt preference can no longer stop the app starting.** `page-order.js` and
`page-scale.js` ran `JSON.parse(localStorage…)` at module load, unguarded, so a
corrupt value threw before anything rendered. They read through
`lib/safe-storage.js` now (bad, wrong-shaped or blocked → defaults); the keys are
unchanged.

**Keyboard shortcuts stay out of text fields and dialogs.** The Editor canvas's
window shortcuts did not check where you were typing: Ctrl+A in the canvas search or
the transcript editor selected every stroke (and blocked the field's select-all),
Delete / Backspace could delete pasted strokes or points, and Escape in a dialog also
cleared the canvas's pasted selection. They now stand down while typing, mid-IME,
when the key was already handled, and under a modal (`modalOpen()`: an element with
`aria-modal="true"`, which the transcript editor, save, Create Page and SVG export
dialogs now carry). `[`, Ctrl K and the reader's ← / → also stand down under a modal;
menus and dialogs that close on Escape mark it handled, so it no longer also clears
a search highlight. The transcript editor modal leaves Ctrl+A / Z / Y to its text
fields.

**Smaller fixes.** Clear canvas clears the stroke selection (stale indices would
have selected whatever landed at those positions next). The Electron **Pen** menu is
gone: Connect (Ctrl+B) and Fetch Offline Data (Ctrl+F) sent IPC messages nothing
listened for, and its Ctrl+F shadowed the canvas's find. The main process no longer
logs the MyScript request headers (the application key and HMAC in full) or key
fragments. The window title and Help → About say smartpen-bridge; leftover "Book
View" wording (Transcripts search's **Open in Library**, the Transcripts review empty
state, a pen log line) and "Settings → LogSeq Graph" (the section is **Publish to
LogSeq Graph**) are corrected; the Strokes tab's empty state no longer has a branch
that could not show.

**Cleanup.** Removed what nothing imported: `PenInfo`, `PenControls`,
`TransferProgress`, `AnalysisView`, `SelectionInfo`, `CommandList`, `HierarchyTree`,
`LineDisplay`, `stroke-analyzer.js`, `excalidraw-export.js`, `uuid/bridge-uuid.js`
and the `clipboard` store, plus 47 store and utility exports with no caller (about
2,400 lines). Console tracing in the pen SDK, MyScript client, canvas, stores and
dialogs goes through `lib/debug.js`: on in the dev server, otherwise only with
`localStorage['smartpen-debug'] = '1'`; warnings, errors and the Activity Log are
unchanged. Docs: README rewritten for v3 (it still described the five-tab Book View
app, GitHub Pages and the v1 LogSeq workflow); "Book View" wording, version lines and
the manual checklist in CLAUDE.md, ARCHITECTURE.md and TESTING.md; renamed folders in
LOCAL-STORAGE-PIVOT-SPEC and the SDK notes; QUICK-ARCHITECTURE-REFERENCE marked
historical; the broken relative links (VOLUMES-SPEC, CHANGELOG and others) fixed.

**The Editor is full width too (Josh's call).** Package B lifted the 1600 px cap for the
Library and the Timeline only, so switching to the Editor pulled the frame in on a wide
monitor. The cap is gone everywhere: `.app` has no max width and no `wide` class. The
canvas follows its pane through the existing `ResizeObserver` (zoom and view kept, as
when the left panel toggles); the canvas toolbar keeps its scroll-inside-the-pane
behaviour from B, so a wider pane only shows more of it.

**Repository tidy-up (Josh's call).** `.github/workflows/deploy.yml` is gone: it published a
GitHub Pages web build on every push to `main`, and the app cannot run outside Electron (storage
is IPC). Deleting the workflow does not take down a Pages site that was already published; turn
Pages off in the repository settings for that. The repo-root `debug-logs/` (Dec 2025 offline-import
notes) moved to `docs/Archive/2025-12-offline-import-debug-logs/`, and `editor_import_spec.md`, the
handwriting editor's import formats that the JSON / Markdown exports follow, is now
`docs/EDITOR-IMPORT-SPEC.md`.

**Rejected / deferred**
- *Renaming `productName` / `appId` / the package name to smartpen-bridge.* Electron
  derives the profile folder from the app name, so an installed app would come up
  with no settings (no data folder) after the update. Needs a migration; left as is.
- *Wiring the Pen menu instead of removing it.* Web Bluetooth pairing needs a user
  gesture in the page, so a menu-triggered Connect would fail.
- *Removing test-only helpers* (LogSeq-era `stroke-storage.js` functions,
  `filterDecorativeStrokes`, `eachDay`, `openTranscriptReview`): kept with their tests.

**Limitations**
- An Editor save rescans the whole folder (metadata only, about a second on 306
  pages); a scan already running is waited for, up to 5 s.
- A thumbnail read in flight while its page is saved can still store the old ink
  until the next save or Rescan.
- Checked on hardware by Josh (2026-10-20): loading saved notes from the pen, MyScript
  transcription, live capture and saving. Not yet on hardware: a rotated page with the
  pen or MyScript, and offline import into a second volume. The menu-accelerator removal
  was checked by reading the menu template.

### E. Library home + global search (October 2026)

**The Library opens on your notebooks, not a list of names.** The home was an
accordion of book names (collapsed, so nothing showed until you expanded one, and
expanding read every page in it). It is now one **card per notebook**
(`NotebookCard`): a fan of its three most recently written pages, the name, a
**Vol 2** badge on a volume, page count, "last written 3 days ago", the first–last
written range and a **transcribed** bar. Every number comes from what is already in
memory (`lib/library-home.js`): page count and the `transcribed` flag from the
metadata-only scan, dates from the capture-date index (stroke `startTime`, local
days; never `metadata.lastUpdated`). No page is read for a number. **Sort chips**:
Recently written (notebooks with no dated ink last), Name (numeric-aware, so "Notes
9" before "Notes 10"), Most pages; the choice is a per-viewer convenience in
localStorage (`smartpen-library-sort`, every access in try/catch, anything unknown
means Recently written). A **Recent pages** row shows the pages last opened in the
reader (`recentViews`, which already existed) when there are any. The empty,
scanning and no-data-folder states talk about reading ("No notebooks to read yet",
"Choose the folder your pages are saved in…").

**A notebook opens to its pages** (`NotebookPages`): a thumbnail per page with its
first written day ("Feb 4", "+1" when written on more days) and ✓ when transcribed,
in scan order, so P151b and P151c follow P151 and P152b stands in for a missing
P152. A volume ("390v2", Study Notes 3) is its own notebook with its own pages.
**Go to page** is the pane toolbar's field, as in the reader (`resolveGoToPage`
against that notebook's records). The breadcrumb's **notebook crumb is now a link**
to this grid (left over from C and D); "Library" goes back to the cards. Which
notebook is open is the session store `libraryNotebook`, not persisted.

**Thumbnails without disturbing the reader.** The old home rendered thumbnails
through the reader's 6-entry page cache, so expanding a notebook read every page in
it and pushed the spread you had just left out of the cache. Thumbnails now go
through `lib/viewer/thumbs.js`: a doc the page cache already holds is used without
being bumped (`peekCachedPage`); otherwise the page is read directly, the small SVG
is built and the doc dropped at once; only SVG strings are kept (LRU, 150); at
most two reads run at a time. `PageThumb` asks only when it scrolls into view
(IntersectionObserver, 150 px margin). Measured on the scratch copy (getPage IPC
calls counted in the main process): the home reads **19 pages**, the fans of the 7
cards, and nothing else; opening Study Notes 1 (111 pages) reads **30** (was **111**
at once, through the page cache), 55 after jumping to the end of the grid.

**Global search in the header** (`SearchField`, `SearchResults`). The "Search
notes…" button that opened Transcripts → Search is now a field, and **Ctrl K**
focuses it from any destination. A query can hold:
- *words*, matched exactly as Transcripts → Search matches them (each query word
  as part of any word on the page, ranked by how many match), then whole-word
  matches, then the most recently written;
- *dates*: "Oct 14", "October 14th", "14 Oct 2025", "2026-10-14", "10/14",
  "10/14/26", "today", "yesterday" (`lib/search-query.js`). Numbers are month
  first, as Josh writes them; a date with no year is its latest occurrence on or
  before today; a month alone ("may") or a bare number stays a word;
- *notebook names or keys*: every word found in the name, or "390" / "B390" /
  "390v2" exactly.

Results are grouped **Pages / Notebooks / Days** with the group the query is most
clearly about first (Days for a date alone, Notebooks for an exact name, else
Pages). A page row has a lazy thumbnail, notebook and page, when it was written, and
its best-matching line with the words marked. A date alone lists every page written
that day, transcribed or not; a date with words keeps only that day's pages.
↑ / ↓ choose; **Enter** opens; **Shift+Enter** loads a page into the Editor;
**Esc** closes; the footer still opens Transcripts → Search for browsing.

**Where each result goes, through the existing routes.**
- *Page*, Enter: `openPageInLibrary`, so the discard prompt is asked as for every
  other route. On a page whose links are trustworthy (`isTrustworthyTranscript`)
  the reader lights the matching line's ink, the rest grey, through the same
  highlight path as the Ink + text hover, and in Transcript or Ink + text marks
  the line and scrolls it into view (`readerFocus` in `stores/viewer.js`,
  `matchingLineId` against the doc the reader has loaded anyway). On older pages
  the page just opens. Esc or turning the page clears it.
- *Page*, Shift+Enter: `lib/viewer/load-into-editor.js`, the guarded load the
  reader's page header already used, moved out of `BookViewer` so both share it
  (it also reuses a cached doc without bumping the cache).
- *Notebook*: `openNotebookInLibrary`, its page grid.
- *Day*: `navigateTo('timeline')` → `setTimelineRange(day, day)` →
  `setActiveTab('dates')`, the written-on chip's passive route, so a collapsed panel
  stays collapsed.

**Ctrl K's rule** (`isSearchShortcut`, built on `isTypingTarget`): Ctrl or Cmd + K,
never with Alt or Shift, never in a text field (Go to page, the transcript editor's
inputs, another search), never mid-IME, never when already handled, and never while
a Library transcript is in edit mode (`transcriptEditing`, set by `BookViewer`).
**Ctrl+F** (find a page on the canvas) and **Ctrl+Shift+F** (Transcripts → Search)
are the Editor canvas's own keys and are unchanged. The View ▾ menu's Escape is now
marked handled, so closing it does not also clear a search highlight.

**Search cost.** `searchPages` re-tokenized every transcript on every query. The
header search uses an index built once per scan (`buildSearchIndex`, a derived store
on `savedPages`, so a saved transcript edit updates it), and a keystroke only scans
prepared strings. Over the full corpus (306 pages, 117 transcribed), typing
"concrete beam" one letter at a time: **7–9 ms per keystroke before, 0.3–1.9 ms
after**; building the index takes 17 ms per scan; a date query 0.1 ms. In the app,
last keystroke → results painted: 146–188 ms before (Transcripts → Search, 200 ms
debounce), 57–130 ms after (120 ms debounce). While typing "Rich update" only the 7
visible result thumbnails were read.

**Smaller fixes.** The Contents list highlights **both pages** of a spread
(`readerPages`, set by `BookViewer`), not only the left (left over from D). The
transcript-to-record reflection moved from `BookViewer` to `saved-pages.js`
`applyTranscriptToRecord`, which keeps `BookViewer` at ~300 lines.

**Verified on the real app** (scratch copy of the data, isolated profile, 1600×950,
1280×760, 1920×1080, 1200×800): card numbers match the raw stroke times (Study Notes
3 "Oct 14 – Oct 16, 2026", JPI Ruled "Dec 16, 2025 – Oct 1, 2026", JPI Dotted "Dec 9,
2025 – Oct 19, 2026") and the Timeline (Oct 14 lists Study Notes 3 P1 and JPI
Dotted P170); each chip sorts and is remembered; a card and the breadcrumb crumb
open the grid; Go to page `151b`, `152` (→ P152b) and `999` (marked, stays) in
Study Notes 1, `5` in Study Notes 3; "Rich update" → Enter opens JPI Dotted P170
with that line's ink lit (Strokes) and the line marked and in view (Ink + text),
Esc clears; "obsolete" → P101 (Jun 2026) opens with nothing lit; Shift+Enter
loads P101 into the Editor; "Oct 14" → Day → the Timeline on Oct 14 with Dates
selected; "Study Notes 3" → Notebook first → its grid; "B390" → Study Notes 1;
Ctrl K focuses the field from the Library and the Editor, and does nothing in Go to
page or with a transcript in edit mode; Ctrl+F and Ctrl+Shift+F still focus the
canvas find and Transcripts → Search; with an edited transcript, Enter on another
page's result, Shift+Enter and a Day result each ask once (Cancel stays with the
edit, OK leaves and clears Unsaved). `scrollWidth == innerWidth` on the home, a grid
and with results open at 1280 and 1200, panel expanded and collapsed; the results
list ends at x = 1001 at every size. Regression: Contents → P26, ← / →, the page
header's Load into Editor (no extra read), the Timeline feed.

**Rejected / deferred**
- *A modal command palette.* The field is where people look for search, and the
  results drop under it; a modal would hide the page you are searching from.
- *Reading pages to fill the cards* (a real first line, word counts). The scan and
  the capture-date index already answer everything a card shows.
- *Thumbnails through the page cache with a bigger cache.* It would still evict the
  spread on a large notebook, and keep whole docs resident for a 240 px picture.
- *The Timeline's book filter on the cards.* Leaving a notebook out of the Timeline
  should not blank its Library card, so cards read the unfiltered index; Day results
  read the filtered one so they agree with the Timeline they open.
- *Matching the reader's line by yBounds.* Same reason as D: no stored batch
  origin; the stored `lineId`s on trusted pages are the answer.
- *Searching untranscribed pages' ink.* There is no text to search; dates reach them.
- *A separate "Go to page" in the grid.* The pane toolbar's field is where it is in
  the reader.

**Limitations**
- Only transcribed text is searched; an untranscribed page is found by date or by
  opening its notebook.
- "10/19" in a query is read as a date, so the words around it search that day's
  pages only, not text containing "10/19".
- Even on trusted pages a line's link is per stroke (as in D), so a lit line can
  include part of a neighbour's ink.
- The search field keeps its last query after a result opens (Ctrl K selects it).
- Thumbnails are blank until read, ignore Paper, and a notebook's first visit reads
  pages as you scroll (later visits use the SVG cache, 150 entries).
- The Recent pages row lists only pages opened in the reader (`recentViews`, 8).
- `BookViewer` is at 301 lines.
- Live pen, MyScript and offline import not exercised (no hardware or keys).

### Copy one part of a transcript (October 2026)

**Copy a node and what's under it, not only the whole page.** Josh's pages often
end with a meeting's notes under their own heading line; copying them meant
copying the page and deleting the rest in LogSeq. The Library transcript's
toolbar button is now **Copy all** (same output as before), and every top- and
second-level line has its own copy icon, shown on hover just after its text, which
copies that line and every deeper line after it (`subtreeLines()` in
`transcript-markdown.js`). The branch is re-based so it pastes as a top-level
bullet with its children under it; TODO/DONE markers, tab indents and property
stripping are the same as Copy all. Blank and property lines inside a branch don't
end it. Verified on P170: the "10:00 5444-006 Rich update" icon copied that line
and its four children; "Plan to demo…" (second level) copied itself and its two
children at levels 0 and 1.

**Rejected:** buttons on every level (deeper lines rarely stand alone and the icons
crowd the list); icons always visible (they read as noise down a long transcript).

**Limitations:** a branch is what the transcript's indentation says. Where a date
line and the meeting under it were recognised as siblings (P170's "10/19/26" and
"10:00 …"), copying the date copies only the date; Edit → indent fixes the
structure. Per-node copy is in the read view only, not while editing, and not in
the Editor's transcript views.

### D. Page reader: shared toolbar, position and jump, written-on ribbon, Ink + text (October 2026)

**One toolbar over the spread instead of one per page.** Each page carried its own
zoom, Fit, orientation and Load into Editor, which at 1200 wide clipped "Load into
Editor" (on `main` too). Now the pane toolbar holds the reader's shared controls
(`SpreadToolbar`, in `PaneToolbar`'s slot between the breadcrumb and View ▾):
**Go to page…** and **− % + Fit**, which act on both pages. Zoom stays per page
underneath (each page fits its own paper or ink, so a spread's zooms can differ: the
readout says "62% · 58%" then); the shared buttons call each page's `zoomBy()` /
`fit()`. Wheel zoom and drag-to-pan stay per page. A page now **refits when its pane
changes size** (window, panel toggle, header wrapping) until you zoom or pan it by
hand; before, a resize left the old zoom, which is what overflowed the left page at
1200. Each page has a **header** (`PageHeader`): title, stroke count, when it was
written, and **Load into Editor** as a quiet pencil icon, once per page.
**Rotation** moved to a small control on the page's own corner (`OrientationControl
compact`, faint until the page is hovered); still display-only and still one SVG
`<g transform>` per page.

**Where you are, and moving.** The breadcrumb's page crumb reads "P26–P27 of 13"
(`pagePosition`, paired exactly as BookViewer pairs a spread: the open page plus
the next record, not odd/even). **Go to page…** takes "42", "P42", "151b", "p 151B"
(`resolveGoToPage`): an exact id wins; a bare number whose page exists only as
suffixed variants (P152b with no P152) opens the first of them; an unknown
suffix is not found rather than silently falling back. It works inside the open
book key, so a volume (Study Notes 3 = `390v2`) counts its own pages. **← / →** turn
pages (`pageTurnKey`): never in a text field (`isTypingTarget`, so Go to page and
the transcript editor keep their arrows), never with Ctrl / Alt / Meta / Shift,
never mid-IME, never while a transcript is being edited. Every page change still
goes through BookViewer's `guardNav`.

**Written on.** One day shows as a single date chip in the header; several show
the range ("Feb 5 – Jun 25, 2026") and a chip per day (`writtenLabel`,
`writtenChips`). Hovering a chip draws that day's ink black and the rest grey (the
same path as the hover-to-reveal times: one class on the `<svg>` and `SittingInk`
redrawing only that day's strokes); clicking opens that day in the Timeline through
`navigateTo('timeline')` → `setTimelineRange` → `setActiveTab('dates')`, the passive
route, so a collapsed panel stays collapsed. The days are `pageDayGroups()`, now
built **once per page** in `PageSpreadView` and passed to both the ribbon and
`SittingHover` (which used to build them itself), so chip, highlight and Timeline
day agree.

**Ink + text, the third content mode** (`'inktext'`; `'strokes'` and
`'transcript'` keep their ids). View ▾ → Show offers Strokes | Transcript | Ink +
text, and Times stays offered (`viewOptionsFor`: Times whenever ink is shown). A
single page shows ink left and text right; a spread shows the text under each page.
Hovering a line lights its ink, **only on pages whose links can be trusted**
(`ink-text.js`):
- *The link is the stored `lineId`, not a fresh yBounds match.* The spec asked for
  `yBoundsToNcode` with the stored origin, but no origin is stored: `originNcodeY`
  lives only in the in-memory transcription entry, and a page topped up in several
  batches has several. The `lineId`s are what that exact conversion (real origin,
  `LINE_MATCH_TOLERANCE_NCODE`, most-overlap wins) produced at save time, so on a
  page matched by the fixed code they are the answer.
- *Trustworthy = transcribed in or after Aug 2026, has links, and its links don't
  carry the pre-fix signature.* Before the fix the save compared raw millimetre
  yBounds with Ncode Y ± 5, so on those pages **every** linked stroke overlaps its
  line's raw yBounds ± 5. Measured on the Oct 2026 corpus: exactly 100% on all 56
  older pages with links, 4–67% on the 25 newer ones. A date alone is wrong both ways:
  the fix reached the data on 2026-08-26 (P134/P135 that morning are old-style,
  P136 is fixed), and a transcript edited in Book View gets a fresh
  `lastTranscribed` while keeping its old links. The threshold is 90%; a wrong "no"
  only loses the hover.
- Older pages sit side by side with no linking and a one-line note saying why.

While a transcript is edited in Ink + text the layout is not pinned (the page's ink
is already beside its text); in Strokes and Transcript the `editingSide` /
`slotA` / `slotB` pinning is unchanged. Changing mode still remounts the
transcript pane through `setContentMode` → `guardNav`, as before. Page turns are
off while editing in every mode.

**Transcript empty state.** With MyScript keys: **Transcribe in Editor** (loads the
page into the Editor through the guarded `loadRecordIntoEditor`; Transcribe in the
capture bar does the rest) and **Type one**. Without keys it says where to add them
(Settings → MyScript Configuration) and offers Type one. The button does not start
the transcription itself: `ActionBar` transcribes the canvas's untranscribed strokes
or the selection, which may include other pages already on the canvas, and a run
spends quota.

**Smaller components.** `BookViewer` 505 → 294 lines (home grid out to
`LibraryHome`), `PageSpreadView` 405 → 220 (ink surface out to `PageInk`, header to
`PageHeader`, edge arrows to `PageTurnButtons`), `TranscriptPane` 435 → 395 (display
list and empty state out to `transcription/TranscriptLines`). The arrows now sit
over the ink, so in the stacked Ink + text layout they never cover the transcript's
Edit / Copy.

**Verified on the real app** (scratch copy of the data, isolated profile; 49/49 walk
steps): shared + / Fit on both pages; rotating one page turns only its group and the
hover still hits its ink; ← / → (spread steps two, single one), Alt / Shift + →, →
in Go to page do nothing; Go to 29, 999 (marked, stays), `p151B`, 152 → P152b, and in
the volume book; chip hover lights 176 of 602 paths on P27, click lands on that day
in the Timeline with Dates selected and a collapsed panel still collapsed; Ink + text
on P170 (Oct 2026) lights each hovered line's ink, P101 (Jun 2026) shows the note
and no linking; with a transcript edit open, ← / → and the edge arrows do nothing,
while Go to page, header Timeline, page-header Load into Editor, a ribbon chip and
the breadcrumb each ask once (Cancel stays with the edit, OK leaves and clears it);
Paper toggle. `scrollWidth == innerWidth` at 1600, 1280, 1920 and 1200 in every
mode, panel expanded and collapsed. **Performance** on Study Notes 2 P43 (2,364
strokes): `pageDayGroups` + `buildHitIndex` 3 + 11–14 ms, built once per page in
both versions; page open (click → paths settled, warm) median 137–145 ms before,
128–142 ms after; hover response ~2 frames either way.

**Rejected / deferred**
- *A shared zoom factor for both pages.* Pages fit different boxes (paper vs ink),
  so one number would leave one page mis-fitted; the buttons scale each page instead.
- *Moving ‹ › into the toolbar.* The edge strips are the larger target and were
  already there; the toolbar has Go to page and the keys.
- *A separate toolbar row under the pane toolbar.* About 35 px of reading height for
  controls that fit beside the breadcrumb.
- *A slider for position.* Go to page also reaches suffixed pages by name.
- *Ink → line (hover ink, highlight its line).* Ink hover already means "when was
  this written"; one meaning per gesture.
- *Starting MyScript from the empty state.* See above.
- *Linking older pages by re-deriving the origin from their lines.* 37 of 97 pages
  show several batches, and the old links are the wrong strokes anyway.

**Limitations**
- Even on trusted pages a link is per stroke: a tall stroke belongs to the line it
  overlaps most, so hovering a line can light part of a neighbour's ink and miss
  some of its own (visible on P170). That is the saved data, unchanged here.
- In a spread at 1200 wide with the panel open, a page header with a date range
  wraps to two rows, so the two pages' ink starts at different heights.
- ← / → while a transcript is edited do nothing (no prompt): the spec says the keys
  must not fire while editing, and the edge arrows were already hidden then.
- The contents list still highlights only the left page of a spread. *(Fixed in E.)*
- Live pen, MyScript and offline import not exercised (no hardware or keys); the
  "Transcribe in Editor" button was checked only in its no-keys form.

### C. Navigation spine, View menu, Timeline consolidation, contextual left panel (October 2026)

**Three destinations instead of three tiers of modes.** The header switch is now
**Library | Timeline | Editor**. They are a view over the existing `viewerMode` and
`bookViewMode` (`lib/navigation.js`); no store field was renamed and nothing new is
persisted (neither field ever was). The Editor leaves `bookViewMode` alone, so coming
back from it returns to the last reading view.

**One guarded `navigateTo()`.** `switchView` and `switchBookMode` each had their own
copy of the "Discard transcript edits?" confirm. Every route between destinations now
calls `navigateTo(dest)` (`stores/viewer.js`), whose rule is the old pair merged: ask
when `viewerDirty` and the destination is not the Library. Unsaved strokes never
prompt, as before. Routing everything through it fixed two routes that were wrong:
the Book View ink click (open that day in the Timeline) left without asking, and
while you edit a transcript the strokes slot beside it is clickable, so it could drop
the edit; and a search result's Open set `viewerMode` but not `bookViewMode`, so from
the Timeline it left the feed showing instead of the page. `openPageInLibrary()` is the
one way to open a particular page (feed Open page, search results, the contents list)
and asks before replacing a page with unsaved edits. Verified on the real app: header
(both), breadcrumb, View ▾ (Single, Strokes), Contents and ink click each ask once;
Cancel keeps the page and the edit, OK leaves and clears the marker.

**Pane toolbar: where you are, and View ▾.** The row of toggles over Book View
(Books | Timeline, Paper, Home, Strokes | Transcript, Spread, Times, Newest first) is
now a breadcrumb (Library › notebook › P12–P13; "Library" is the old Home button) and
one **View ▾** popover offering only what applies (`viewOptionsFor`): Strokes |
Transcript, Spread | Single and Times for an open page, Paper wherever a book has
paper, Newest | Oldest in the Timeline. Each drives the same store or `BookViewer`
method as its old button. The Editor has no pane toolbar: nothing in the menu applies
to it.

**Timeline: the range set in the feed, the summary said once.** `TimelineHead`
(extracted from `TimelineFeed`) holds ‹ **Range ▾** › (From / To and Latest day, 1, 7,
30 days, shared with the Dates tab via `lib/timeline-range.js`), the summary, the book
filter and one quiet **Load range into Editor**. Under it, an **activity strip** draws
every day from the first to the last ink (gaps included, bucketed to stay ≥ 4 px a
column) with the range as a window: drag it to slide (length kept), drag an edge to
resize, drag across the strip to pick; ←/→ on the focused window slide a day. The
range is set once, on release, so the feed is not rebuilt for every pixel. A red
marker shows the scroll-spy day. "Change range" (which only opened the Dates tab, via
`revealLeftPanel('dates')`) is gone. Cards show **Open page** and ⋯ (Whole page / Show
only this sitting, Load sitting into Editor); a day's Load moved into a ⋯ on its sticky
header; so "Load into Editor" appears once per level (range, day, card) and never as a
primary button. Day headers were already sticky. Verified that the loads agree with
what the feed shows: a day's ⋯ loaded 1,147 strokes (its heading), a card's 534 (its
meta), the range 5,380 (the summary); jumping from the Dates list put that day at the
top and marked it In view.

**Left panel follows the destination** (`CONTEXT_TABS`, `panelTab`): Library →
**Contents** · Transcripts; Timeline → Dates · Transcripts; Editor → Strokes ·
Transcripts · Pages · Dates. **Contents** (`LibraryContents`) lists notebooks and
their pages from the scan records alone (`buildContents`): a dot per transcribed page,
the open page highlighted, its notebook opened when the page changes; which notebooks
are open is a session store, since the tab is unmounted when collapsed. In the
Timeline the Dates tab keeps From / To, presets and the day list, and drops its heat
grid (Josh's call: the strip replaces it there), tally, book filter and Load (said
once in the feed head). In the Editor, which has no strip, the Dates tab is unchanged,
grid included. The Books tab
moved unchanged to **Settings → Notebooks** (rename and volume routing verified there).
`setActiveTab` ids are unchanged plus `'contents'`; an id outside the current set
(including `'books'`) shows the set's first tab rather than being rewritten, so the
ink click's `setActiveTab('dates')` still lands on Dates once the Timeline is up.

**Rejected / deferred**
- *Persisting a `destination` key.* It would be a second source of truth for
  `viewerMode` / `bookViewMode`; derived is enough.
- *Pages tab removed outright, replaced by Contents everywhere.* Its cards carry
  Import / Import all, Export to graph, Edit structure and Reset transcript, which
  have no other home yet. It stays with the Editor (loading onto the canvas is an
  editing act), Contents takes its place beside the Library.
- *Heat grid in the Timeline's panel as well as the strip.* The spec's open question;
  built first with both, then Josh chose strip only. The grid stays in the Editor's
  Dates tab, where there is no strip.
- *View options for the Editor.* None of them apply (it never draws paper).
- *Setting the range on every pointer move while dragging the strip.* Each change
  rebuilds the feed skeleton and resets its scroll.
- *An absolutely placed ⋯ list.* Cards clip their overflow for the rounded corners;
  the list is `position: fixed` and closes on any scroll.
- *Dates in the Library's panel.* The Library is by notebook; Dates is one click away
  in the Timeline.

**Limitations**
- In the Timeline the range can still be typed in two places: the panel's From / To and
  presets, and Range ▾.
- The breadcrumb's notebook crumb is not a link yet (the per-notebook page grid is
  package E). The contents list highlights the left page of a spread only. *(Both fixed in E.)*
- At 1200 wide the per-page toolbar in a spread clips its "Load into Editor" button,
  as on `main`; the shared spread toolbar is package D. *(Fixed in D.)*
- `openTranscriptReview()` still has no UI caller.
- Not exercised: live pen, MyScript and offline import (no hardware or keys).

### B. Collapsible left panel, width cap, Editor overflow (October 2026)

**The left panel folds to a 48 px rail, so reading can have the whole width.** A chevron
(end of the tab row) or the `[` key collapses it; the state is a per-viewer convenience in
localStorage (`smartpen-left-panel-collapsed`), and a missing, corrupt or blocked value
means expanded, so the panel cannot be stranded hidden. The rail keeps what a hidden panel
would lose: an expand chevron, one icon per tab (click = expand and select) and the
Transcripts count badge. Tab ids are unchanged. Measured on the real app: at 1600 wide the
Timeline / spread pane goes from 1090 to 1492 px with the panel collapsed.

**Nothing opens into a hidden panel.** `revealLeftPanel(tabId?)` (`stores/ui.js`) expands
the panel and optionally selects a tab. The callers where the user *asked* to see the
panel use it: `openTranscriptSearch()` (header search button, canvas Ctrl+Shift+F),
`openTranscriptReview()` and the Timeline's "Change range". The passive ones keep
`setActiveTab()`, so a panel the user collapsed stays collapsed: the Book View ink click
(which also sets the range and opens the Timeline day) and the post-transcription switch to
Transcripts (the rail badge covers it). `openTranscriptSearch()` is now async: tab content
is unmounted while collapsed, and `TranscriptsPanel` takes the focus token's value at mount
as its baseline, so the token is bumped one `tick()` *after* the panel is expanded.
Bumping it at once would be swallowed, and the search input would not be focused.

**Width cap.** `.app` gets a `wide` class in Book View (Books and Timeline) that lifts the
1600 px cap, driven by `$viewerMode`, not a media query. *(Pre-release: the cap is gone in the Editor too.)* The Editor keeps 1600: its canvas is
sized from ink bounds and a stretched toolbar is worse. At 1920 the Book View pane is
1410 px (was 1090).

**Editor overflow at narrow widths, fixed at the cause.** The document scrolled sideways at
1280 and 1200 (scrollWidth 1381) with the Editor open. Measured: hiding the canvas toolbar's
scroll container dropped the `1fr` column from 962 to 840 px. A grid item's minimum width is
its content's min-content, and a nowrap flex row counts a scrolling child at its full
length even with `min-width: 0` on that child, so the toolbar held the column wide and
pushed the page. `.canvas-section { min-width: 0 }` lets the column shrink, and the
toolbar scrolls inside the pane as `StrokeCanvas` always intended (verified `scrollWidth
== innerWidth` at 1280 and 1200, panel expanded and collapsed). Its scrollbar is now dark
instead of the default white bar, which read as a stray control once it appeared.
Collapsing the panel would only have hidden the problem.

**Canvas on toggle.** The existing `ResizeObserver` handles it: toggling resizes the
canvas bitmap to the pane (1048 → 1450 px wide at 1600) with zoom (291%) and the view kept.

**Rejected / deferred**
- *Reusing `sidebarCollapsed` in `ui.js`.* Unused and left over from an earlier layout;
  a new `leftPanelCollapsed` store keeps the persistence and tests in one place.
- *Hiding the panel with `display: none` and keeping its tabs mounted.* A hidden mount
  measures widths as 0 (the heat grid scrolls to "now" on mount, for one), and the focus
  race above disappears only by luck. Unmounting is simple, and state such as the Dates
  range is in stores, not the component.
- *Narrowing the Editor problem by collapsing the panel on small windows.* Hides the
  overflow for one layout and leaves it for the other.
- *A transition on collapse.* The canvas would redraw at every intermediate width.
- *Lifting the cap in the Editor too.* (Reversed before 3.0.0, Josh's call: see the pre-release entry.)

**Limitations**
- The Timeline feed has its own inner max width, so collapsing at wide sizes adds margin
  around the cards rather than larger cards; the spread pages use the extra width.
- `openTranscriptReview()` has no UI caller yet; it is covered by the unit test only.
- The tab row's chevron wraps onto the second row at 1400 and below (the tabs already
  wrap there). Tab padding went from 16 to 11 px so the chevron fits on the first row of
  the 450 px panel.
- Not exercised: live pen, MyScript and offline import (no hardware or keys).
- The `≤1000 px` media query is untouched but unreachable (window minimum is 1200).

### A. Slim header, capture bar on demand, colour roles (October 2026)

**The header is one 44 px row and the capture controls appear only when there is
capture work.** At 1280×760 the old header was 169 px (three rows of mostly disabled
icon buttons); it is now 45 px, which returns about 130 px of reading height there and
about 75 px at 1600×950 (measured on the real app). The row holds the name
("smartpen-bridge"), the Editor | Book View switch, a search entry, an **Unsaved** marker,
the pen chip and a gear. Folder status text is gone from the header: Settings → Data
Folder already showed it, and the gear gets a warning dot only when the data folder is
not ready.

**Capture bar condition** (`lib/capture-bar.js`, `shouldShowCaptureBar`): Editor
showing, pen connected, anything unsaved (`unsavedChanges || viewerDirty`), or a
transcription / offline transfer running. The last clause is not in the spec: the
progress popups hang off the bar, so hiding it mid-job would hide the job.

**Only the rendering moved.** `ActionBar` owns `SaveConfirmDialog`, the transcribe and
transfer popups and the in-flight save / transcribe / fetch handlers, so wrapping it in
`{#if}` would unmount them mid-operation. It stays mounted and takes one `visible` prop
that toggles its button row's `display`; none of its save, transcribe, delete or undo
logic changed. Connect / Disconnect left it for `PenChip.svelte` (same `connectPen` /
`disconnectPen` calls). The unsaved marker lives in `Header`, not the bar, so it shows
from every view with the bar hidden; the `viewerDirty` discard prompt (`switchView`
stays in `App.svelte`, passed to the header through a `nav` slot) and the main-process
close dialog are untouched. Live pen ink still goes through `showEditorForLiveInk()`,
and a connected pen keeps the bar visible anyway.

**Colour roles.** Selected / "on" is a neutral raised fill with a blue underline
(`--selected-*`) on `.view-switch-btn`, `.vg-btn.active`, `.vg-segment .active` and
`.panel-tab`; the bright accent is left for the one primary action (Connect, Transcribe,
Load); dark red (`--destructive`) is for Delete only. Save went from the light green
(white text on `#4ade80`, poor contrast) to `--ok-solid`.

**Copy.** `plural()` (`lib/plural.js`) fixes "1 days" and the other count labels in the
Dates tab and heat-grid tooltips. In Book View the Strokes and Transcripts tabs'
empty states now point at loading pages / reading instead of "Connect pen and write".
The heat grid gained Mon / Wed / Fri labels and dark scrollbars (the grid's and the Dates
tab's), and labels in the Dates tab, heat grid and panel tab badge are at least 0.75 rem.

**Rejected / deferred**
- *Library | Timeline | Editor in the header.* That is package C's navigation spine;
  A moves the existing Editor | Book View switch and leaves Books | Timeline and the other
  per-view toggles in the pane bar (the bar is dropped in the Editor, which has its own
  toolbar).
- *Ctrl K and a real search field.* The search entry is a button into the existing
  Transcripts → Search (what Ctrl+Shift+F does); the field and shortcut are package E.
- *Hiding ActionBar with `{#if}` or `display: none` on a wrapper:* both drop the save
  dialog or its handlers, as above.
- *Fixing `max-height: calc(100vh - 120px)` on the left panel with a new constant:* the
  header's height now varies with the capture bar, so the main grid row is pinned to
  `minmax(0, 1fr)` and the panel fills it.

**Limitations**
- Pen battery shows in the chip but the pen-memory percentage no longer does (Settings →
  Pen Memory still manages it).
- Only reading surfaces got the 0.75 rem floor; Books tab, Settings and the Editor still
  have smaller labels. Other `.active` accents (Transcripts Review | Search, timeline
  feed buttons) still use the red accent.
- Not exercised: live pen ink and Fetch Notes (no hardware), MyScript transcription (no
  keys). The capture bar's pen condition is covered by the unit test only.
- The Editor still overflows horizontally at 1280 wide, as before (fixed in B).

## v2.10.0 — Book View hover times and page rotation (October 2026)

### Hover-to-reveal capture time in Book View (October 2026)

**Hovering ink on a page shows the day it was written; clicking opens that day.** The
stroke under the pointer picks its day; that day's ink draws black, the rest of the
page in the Timeline's context grey, and a label just outside the top-right of that
ink gives the date and first-to-last time ("Wed Sep 30, 2026 · 12:45–12:48 PM ·
Timeline ›"). Clicking the ink sets the Dates range to that one day and switches to
Book View → Timeline. A **Times** toggle in the Book View bar turns it off
(localStorage, default on). Read-only: nothing is written.

**Days, not sittings.** The first version grouped by the Timeline's 20-minute sitting
rule (`daySessions()`'s chaining, factored into `strokeSpan()` + `continuesSitting()`
in `timeline-feed.js`, which the Timeline still uses). Josh tried it and asked for one
group per day: reading a page the question is which day, and the click lands on a
Timeline day. Groups are local calendar days of stroke `startTime` (`dayKey`, the day
the Timeline files the stroke under), cut to this page.

**Click vs pan.** A press used to start a pan at once, which also suspended the hover,
so a click never saw a highlighted group. The page now pans only after the pointer
moves 4 px, and `SittingHover` treats a press that moved ≤ 4 px as a click, hit-testing
the click point itself rather than trusting the hover state. The rejected option,
jumping within the current Dates range when the day is already in it: the feed
ignores a jump request made before it mounts (switching from the page view mounts
it), so a one-day range is the reliable way to land on the day.

**Cheap on dense pages.** Groups, their ink boxes and a uniform grid of stroke
segments (4 Ncode units a cell) are built once per page load; pointer moves are
coalesced to one hit-test per animation frame; and a hover never re-renders the
page's paths. A class on the `<svg>` greys them by CSS and `SittingInk` redraws just
the hovered group on top. Considered: per-group `<g>` wrappers with a class toggle,
rejected because it restructures the page's stroke loop (the rotation work was
changing the same markup at the same time). Pointer → Ncode uses `getScreenCTM()` of
the page's rotated content group (`frameEl`; pointer events stay on the `<svg>` so
blank paper still clears the hover), so zoom, pan and page rotation are handled
without knowing about them, and `SittingInk` sits inside that group so the highlight
turns with the page. Overlapping groups: the nearest stroke wins; hover reach is 6 px
on screen, capped at 3 Ncode units when zoomed out. Ink with no `startTime` belongs to
no group and can't be picked. The highlight is suppressed while dragging to pan.

### Page rotation: pages written sideways are shown upright

**A page can be marked Portrait, Landscape ↻ (90°), Landscape ↺ (270°) or Upside
down (180°)**, and every view shows it upright: Book View (page, spread and home
thumbnails), the Timeline cards and the Editor canvas. The control (↺, a picker, ↻)
sits in each Book View page toolbar and on the Editor's canvas toolbar, where it acts
on the selection's page, or on the only page shown. A turn takes effect at once and
is written straight to disk, so it is not an unsaved edit.

**Display-only, stored in a sidecar.** `pages/_orientation.json` holds
`{ version: 1, pages: { "<bookKey>/<pageId>": 90 | 180 | 270 } }`, portrait by
absence, read and written through IPC like `_aliases.json` (atomic write, book key and
page id validated by `requireBookKey`/`requirePageId` so the key can't be path-like or
non-canonical). Storing it in the PageDoc was rejected: a rotation isn't a stroke
edit, and putting it there would route a display preference through the append-only
save path, `validatePageDoc()` and the SaveConfirmDialog diff for no gain. Stroke
points are never rewritten. A missing or corrupt sidecar means every page is portrait.
Volume books (`388v2/…`) and suffixed pages (`…/151b`) are separate entries.

**One transform per page.** The maths is pure (`lib/page-orientation.js`): a page
turns within a FRAME, its paper (the Neo background's frame, or a nominal sheet), and
the turned frame keeps the same top-left with width and height swapped. The frame is
paper rather than the ink box because the translation part of a turn depends on the
frame: an ink-derived frame would shift every existing stroke whenever new ink grew
the box. Book View and the Timeline wrap paper and ink in one SVG `<g transform>`;
the Editor folds the turn into the per-page affine that every Ncode→screen projection
already goes through (`canvas-renderer.js` `pageProjection()`, resolved once per
stroke rather than per dot, which also made unrotated projection cheaper). Because
selection, lasso, hit-testing, point handles, culling, `centerOnPoint`, Fit and live
pen ink all project through that one function, they all follow the turn; the formula
for an unrotated page is unchanged. `screenToNcode()` is its inverse. The Timeline's
strips are cut in the turned frame, so a strip is a horizontal slice of the upright
page (`indexPageStrokes()` now records each stroke's x extent too, so a turned box
costs four numbers rather than a pass over its points).

**Transcription is sent upright.** Sideways ink sent as-is recognises as vertical
scribble. `ActionBar` sends turned copies of the strokes, so the batch origin
(`batchOriginY`) and the returned yBounds are in the upright frame; the rotation rides
on the in-memory transcription, and `save-page.js` (`strokesInTranscriptionFrame()`)
turns a matching-only copy of the stored points the same way before the yBounds →
stroke match. `TranscriptStrokePreview` draws the page upright so its line band lines
up. Persisted results (stroke `lineId`s) don't depend on the frame.

**A race found in the running app.** Two quick rotations each read the sidecar
before the other wrote it, so the first was lost. Writes in `main.cjs` now go through
one promise chain, the store keeps its own optimistic state rather than adopting each
write's reply (an earlier reply would briefly undo a later click), and the ↺/↻ buttons
step from the store rather than from a `$:` value that updates only at the next flush.

**Limitations.**
- Changing a page's rotation after it was transcribed leaves the transcript
  preview's Y band out of line for those lines (stored `lineId`s are unaffected);
  re-transcribing realigns it.
- On the Editor canvas a letter-suffixed page (P151b) uses its integer page's
  rotation, because the canvas has already merged it onto that page.
- Duplicated/pasted strokes, SVG export and "Export to graph" stay in page
  coordinates (unturned).
- Live pen ink on a rotated page and transcription were verified by unit tests only
  (no pen or MyScript key in the test run).

## Startup on the Timeline and Dates (October 2026)

**The app opens on what you last wrote, not an empty canvas.** The right pane starts
in Book View → Timeline and the left panel on Dates; `loadTimeline()` already
defaulted an unset range to the last day with ink, so the feed opens on that day and
the Dates activity grid is scrolled to its newest week (pinned there as it grows,
unless you've scrolled back). Books ⇄ Timeline is no longer persisted: a saved
"Books" would have overridden the new default on every launch. Feed order still is.

**Live pen ink brings the Editor up** (`showEditorForLiveInk()`, called by
`pen-sdk.js` on the first real dot of each stroke, never per dot). Unsaved
transcript edits in Book View win: switching would unmount them, so the pane stays,
the strokes are still captured, and the log warns once. Offline import is untouched;
it already switches on load.

**Boot ordering.** The feed now mounts before the async data-folder check finishes,
so `TimelineFeed` loads the index reactively once `dataFolderReady` flips (guarded on
`timelineError` so a failure can't retry in a loop), not only in `onMount`.

**A Svelte 4 trap that froze the window.** The grid's first version scrolled with
`scrollEl.scrollLeft = scrollEl.scrollWidth` inside a function called from
`$: if (scrollEl && …)`. Svelte compiles a member assignment as an assignment to
`scrollEl` itself (`$$invalidate(scrollEl)`), so the `$:` re-ran, scrolled again,
and so on: an endless microtask loop that never yielded to the event loop, so no
clicks, no resizing, and DevTools couldn't attach. Unit tests don't render components,
so it surfaced only in `npm run dev`. The fix is `scrollEl.scrollTo({ left })`, a method
call, which Svelte doesn't track. Found by bisecting a second Electron instance
(`--user-data-dir` sidesteps the single-instance lock) against the real data folder.

## Neo page backgrounds in Book View and the Timeline — spike, released in 2.8.0 (September 2026)

**Neo's printed pages are drawn behind the strokes in the two read-only views, and
deliberately not in the Editor.** A planner/notebook page is mostly its printed
structure (ruled lines, dot grid, calendar cells); strokes alone lose it. The
Editor sizes a page from its ink, so a fixed paper frame there would have touched
layout, Fit, the page filter and dragged positions — Book View and the Timeline
fit a page to a pane and lose nothing by using the paper. Josh's call: show
backgrounds where things are *read*, not where they are *edited*.

**Where the images come from.** Neo hosts, per notebook, an `.nproj` (XML: each
page's rectangle and `crop_margin`, in 72-dpi points) and a zip of one JPG per
page, in the same public Firebase bucket `web_pen_sdk` uses (`NoteServer.ts`
`getNoteImage`/`extractMarginInfo` — unused by the app until now). No scanning and
no calibration: Ncode unit = 8×7/600 in = 6.72 pt, the JPG covers the rectangle
inset by `crop_margin`, and the result registers with real ink to the pixel
(verified by overlaying stored strokes on books 387, 388, 390 and 3017). Every
image comes out at ~14 px per Ncode unit (150 dpi).

**Storage.** `scripts/fetch-neo-backgrounds.mjs <data-root> 3_27_388 3_1012_3017`
caches them at `<dataRoot>/pages/_backgrounds/<ncodeBook>/{manifest.json,P<n>.jpg}`
(~21 MB for 388's 144 pages, ~23 MB for 3017's 192). The folder is keyed by **NCode
book number, not book key** — volume 2 is another copy of the same paper — and a
letter-suffixed page (`P151b`) uses its integer page's paper. The `_` prefix keeps
it out of `walkPageFiles`. The script refuses a book whose pages are not all one
frame size or are rotated (all four inspected are uniform). The images are Neo's:
cached for personal display, not for committing or redistributing.

**Rendering.** `stores/backgrounds.js` `resolvePageBackground(book, pageId)` →
`{frame, url}` or null (**never throws** — any failure reads as "no background",
which is how every view behaved before). Manifest per book and object URL per page
are cached for the session and cleared by `refreshBackgrounds()`. `PageSpreadView`
substitutes the printed frame for the ink bounds (`frameToBounds`) so the existing
fit/zoom/pan and `strokeToPathD(stroke, bounds)` projection work unchanged, and
draws the `<image>` first. `FeedPart` does the same through a `frame` (the printed
page, else `{0,0,page.width,page.height}` — identical to the old behaviour), so a
strip is a slice of the sheet and the collapsed/expanded modes both show paper.
A **Paper** toggle in the Book View bar (`backgroundsEnabled`, localStorage) only
appears once any book has backgrounds.

**Side effects to expect.** The printed share/mail/bookmark icons are visible, and
a pen tap on them is recorded as a stray stroke there. Paper width changes how big
handwriting is on a card (388's paper is wider than `PAGE_MIN_WIDTH`, 3017's
narrower). The image resolves asynchronously, so a card paints strokes first and the
paper a beat later.

**What Neo's bucket offers (useful beyond this feature).** The `nproj/` prefix is
publicly *listable* (1,016 notebooks, Sep 2026) and a ranged read of a file's first
2 KB gives its `<title>`, so a notebook's id can be found by name without guessing.
The 2026 planner is `3_1012_3207` ("NEO SMART PLANNER 2026 Pro", 192 pp, A5,
uniform, images present) — found, **deliberately not imported**. Its `.nproj` also
defines 5,089 rectangle symbols whose `param` encodes what they are: `ws_YYYYMMDDHH`
(3,710 hourly writing slots, 08–21h, 2025-12-29→2027-01-01), `ms_YYYYMMDD` (monthly
day cells), `crop`/`share` and `bookmark` icons. A stroke's date and hour is therefore
a rectangle lookup, which is the geometry half of a calendar sync. Not built; see
"Open items" in CLAUDE.md.

**Not done:** Home-grid thumbnails and the Timeline's location glyph don't show
paper; no opacity control; SVG export and the LogSeq graph export are unchanged
(no paper); pages with no Neo image (and books other than 388/3017 until fetched)
render as before; nothing downloads from inside the app — it's the script only;
`FeedDay` heights aren't pre-sized for the paper aspect, so a day can shift a little
as its images arrive.

## v2.9 — Book View Timeline: the Dates range as a scrolling feed (September 2026)

**Book View's second mode shows the Dates range as one scrolling column of ink, a
card per sitting, newest first.** The v2.8 date view could only put a range on the
canvas — right for editing, wrong for reading back through a week. Josh's calls
(from an approved mockup): cards are strips that expand to the whole page, newest
first, and **no transcripts on cards** — stored `lineId`s on pages transcribed
before the August stroke→line fix mostly point at the wrong lines.

**A card is a sitting, not a page.** `daySessions()` chains the day's strokes across
all its pages while each starts within 20 min of the previous one's end. It first
also cut on page changes; that doubled the corpus's card count (738 vs 367) purely
from page turns mid-meeting, so a card now shows a **part** (strip) per page
instead. With the final rule: median 2 cards a day, median sitting 21 min (95th pct
83), 160 of 367 cards span several pages. A part's ink covers a median quarter of
the page height — hence strips, not pages.

**Strips cut out blank paper.** Ticking a TODO at the top of a page and another at the
bottom, seconds apart, made a two-stroke card a page tall. `sessionBands()` drops
any blank stretch over `BAND_MERGE_GAP` (≈3 lines), drawn as a dashed cut.

**Browsing follows the range live; loading is explicit** — a card
(`importSessionFromFolder`, a time window over its pages), a day, or the range. All
three switch to the Editor.

**Endless scroll grows the Dates range itself** (`extendFeedRange()`, next 3 days
with ink), not a feed-private extension, so the grid, tallies and Load range always
match the feed. The feed resets to the top only when its *near* end, order or book
filter changes, and the footer has `overflow-anchor: none` so growth never jumps
the view. It fires only on a user scroll or wheel, so opening the feed never widens
a range you picked.

**Lazy loading.** The outline comes from `_timeline.json`. A `FeedDay` within 1.5
screens reads its pages — a whole day at once, because its cards interleave across
pages — and beyond 4 screens releases them, keeping its measured height. Pages go
through the ref-counted `createFeedPageLoader()`, not the Books LRU. Verified over
30 days of the corpus.

**Also fixed — Fit with dragged pages.** `fitToContent()` centred content as if world
space began at 0, but `applyCustomPositions()` leaves bounds at the dragged offsets,
so any page with a saved position fitted off-screen (383px on one real page).

**Not done:** transcripts on cards; an adjustable pause threshold (`SESSION_GAP_MS`
is a constant); `pageScales` in the feed (cards show paper, not canvas layout).

**Testing note:** over CDP with the window covered, `visibilityState` is `hidden`,
which pauses rAF and IntersectionObserver — the feed looks broken when it isn't.
Launch Electron with `--disable-backgrounding-occluded-windows
--disable-renderer-backgrounding`.

## v2.8 — load the canvas by capture date (September 2026)

**A `Dates` tab that loads a span of days' ink onto the canvas, ordered by day.**
The organising unit everywhere else is the notebook; this cuts across it.

**Capture date needed an index of its own.** Every stroke carries `startTime`,
but nothing at page level records when ink was made. `metadata.lastUpdated` is a
file-write time: across the reference corpus it differs from the page's last
stroke by more than a day on **173 of 289 pages**, worst case 163 days, so it
cannot stand in. The only real source is the strokes, i.e. 162MB of files.

`buildTimeline()` in `electron/main.cjs` caches the answer at
`<dataRoot>/pages/_timeline.json`: one `{day: strokeCount}` histogram per page,
plus mtime+size so a refresh re-reads only what changed. Measured on the real
corpus — **cold 917ms, warm 35ms, 60.5KB on disk**, 307,500 strokes across 179
days. Counts are read by regex off the raw text rather than `JSON.parse`, the
same reason `extractPageMeta` slices the strokes array off. `walkPageFiles()` was
extracted so `listAllPages` and the timeline agree on which files are pages.

**Day keys are LOCAL calendar days**, in main (`dayKeyLocal`), in the renderer
(`timeline.js dayKey`) and in `canvas-renderer.captureDayKey` — all three have to
agree or a canvas row would break on a different boundary than the panel
selected. The user picks "17 Aug" meaning the evening they were writing; UTC
would move that to the 18th.

**Filtering is at stroke level, because date does not line up with pages.**
154 of 289 pages hold ink from more than one day, and **74% of day/page pairs sit
on such a page** — so a page-level date filter would drag in mostly-unrelated
writing. `importDateRangeFromFolder()` splits each touched page on `startTime`.

**The rest of the page comes along as context ink** (`stores/context-ink.js`),
drawn halftoned by `drawContextStroke()`. Without it a day's writing floats with
no page around it and is much harder to read. It is deliberately NOT in the
`strokes` store: the index-keyed stores (`selectedIndices`, `deletedIndices`,
point-edit keys) hold positions into `strokes` alone, and it must never be
selectable, savable, exportable or transcribable. It IS passed to
`calculateBounds()` as a second argument so it counts toward a page's **bounds**
(the tile keeps its real size) but never toward its **capture date**, which is
what orders pages — context ink is out of range by definition, so letting it set
a page's date would file the page under writing the user did not ask to see.

**A partial page is safe to save from**, and that is a property of append-only
rather than anything new: saves are keyed by `s{startTime}`, deletions are
explicit, and the one geometry rewrite is gated on `pointsEdited`. The loader
still primes `noteOnDiskStrokeIds` from the page's **full** stored stroke list,
so the strokes left behind are not reported as pending anything. **Transcription
is the exception** — MyScript only sees what is loaded, so `ActionBar` warns when
a page being transcribed carries context ink.

**Page order became pluggable.** `setPageOrder('date')` sorts pages by the
earliest `startTime` among their *loaded* strokes, and rows break on a change of
day as well as at `pageColumns`, so a range reads as one row per day. The page
label gains the date in that mode — rows group the pages but don't name the day.

**Loading merges, never replaces** — the same rule as "Import Strokes", so a
date load cannot discard unsaved work. Above 12,000 strokes the button asks a
second time (median day ~1,500, median week ~7,900, a busy month ~50,000).

**Phase 1 scope — one tile per page.** A page spanning two selected days appears
once, filed under its first day in range. Splitting it into a tile per day needs
a display-only page key threaded through the renderer without touching
`pageInfo`, which save routing, the page filter and stored page positions all
key on; deferred until this has been used.

## Stroke→line matching — two coordinate spaces, compared as one (August 2026)

**`strokesIntersectingLine()` in `save-page.js` compared a transcript line's
`yBounds` directly against stroke point Y values, which are not in the same
space.** Stroke points are raw Ncode (~2.4mm per unit); `line.yBounds` are
MyScript JIIX **millimetres**, measured from wherever `convertStrokesToMyScript`
put the top of the batch it sent. Across the saved corpus the raw millimetre
values fall outside the page's own stroke bounds on 84 of the 96 transcribed
pages, so the `lineId` written onto each stroke recorded whichever line happened
to collide numerically.

**The fix** converts through `yBoundsToNcode()` (`myscript-api.js`, added for the
transcript editor's stroke preview) before matching. Two things it needed:

- **The origin is the batch's, not the page's.** `yBoundsToNcode` anchors on the
  min Y of the strokes actually *sent* for recognition. The ActionBar sends
  untranscribed strokes only, so a page being topped up has a batch that starts
  partway down and the page's own bounds are the wrong anchor — off by the
  distance between them. **`batchOriginY()` in `myscript-api.js` is the single
  definition of that anchor**: `convertStrokesToMyScript` uses it to build the
  request, and `setPageTranscription` calls it on the strokes it was handed and
  stores the result as `originNcodeY`, so the value is measured once, where it is
  known exactly. `transcriptionOriginY()` prefers that; it re-derives from
  `transcribedStrokeIds` for entries predating the field, and falls back to the
  whole page when there is neither. Measuring at recognition time rather than at
  save time matters because the strokes can change in between — delete or
  point-edit the topmost one and a re-derived anchor slides up the page, taking
  every line's position with it.
- **Ties needed a rule.** With the coordinates right, 56% of matched strokes
  touch more than one line — ascenders, descenders, anything tall. The old code
  let the last line considered win, which on the corpus disagrees with
  "most-overlapping line" 64% of the time. Matching now returns the overlap and
  the largest wins; the value goes negative for a tolerance-only match, so the
  same comparison also means "else nearest".

**Tolerance is `LINE_MATCH_TOLERANCE_NCODE = 1`**, replacing a `tol = 5`
documented as "pen-unit" that was never in any real unit. 5 Ncode units is
~12mm — two lines' worth on either side, on pages whose recognised lines are
2.4–5 units tall. 1 unit matches `TranscriptStrokePreview`'s `Y_TOLERANCE`
deliberately: the preview and the saved link answer the same question and must
not disagree.

**`mergeTranscript`'s duplicate test was left as it stands.** It compares
yBounds to yBounds, so both sides are millimetres and its `3` really is 3mm —
under half a line height, the right order for "the same line, recognised again".
Its blind spot is documented rather than fixed: two batches with different
origins put the same physical line at different millimetre values, so a re-run
over a shifted batch can slip a duplicate past the Y test. Exact text still has
to match, which is what keeps that rare.

**Existing files are left alone — Josh's call, 2026-08-26.** 81% of the 108k
stroke `lineId`s on disk would change under the corrected mapping, but a repair
can only re-derive them where the batch origin is recoverable: 37 of 97 pages
visibly show multiple batches (their line yBounds restart partway down the
list), and pages written before the v2.2 merge-ordering fix had their lines
re-sorted by Y, which *hides* that signal on the other 60. Nothing is at risk in
the meantime — no save path rewrites geometry off a lineId,
`getUntranscribedStrokes()` only checks whether a link *exists*, and LogSeq
export clears them. **Known limitation:** on pages transcribed before this fix,
`TranscriptStrokePreview` highlights the wrong strokes for a line, because it
prefers the stored link over its own (now correct) Y-overlap fallback.
Re-transcribing a page fixes that page.

**The confirming modal's preview uses the real origin** (`TranscriptStrokePreview`
gained a `batchOriginY` prop, threaded through `TranscriptionEditorModal` from the
`pageTranscriptions` entry). It has to be chosen **per line**, not per page: the
editor shows a mix of lines from disk and lines from the batch being confirmed,
and only the latter were measured against it. The flag for that is `fromBatch`,
set in `TranscriptionView.mergeExistingAndNewLines` — deliberately **not**
`syncStatus === 'new'`, which `splitLine` also sets on the second half of a split
whose yBounds it inherited from a disk line. `mergeLines` carries `fromBatch` only
when every merged part had it, since a combined yBounds spanning both sources
belongs to neither origin. A line without it still gets the whole-page guess,
which is all that is available for a saved transcript.

## v2.7 — UI reorganisation: panels, not toolbars (August 2026)

**Every long-lived list got a panel; the canvas toolbar and settings dropdown
stopped being the dumping ground for them.** The toolbar carried twelve controls
across four unrelated concerns; the dropdown had seven sections, two of which
(`BookAliasManager`, `VolumeSettings`) were unbounded lists that grow with every
notebook — the wrong container for a list you scroll.

**Left panel flattened to one tab row.** The outer *Data Explorer / Activity Log*
level went when the log moved to Settings → Troubleshooting, leaving nothing to
switch between. Tabs are now Strokes · Transcripts · Pages · **Books**.

**Books tab** merges aliases and volume routing into one row per NCode book —
they answer the same question. Two things it fixed rather than moved:
- **Volumes are named independently.** Aliases were always keyed by book *key*,
  so `"388"` can be *Site Visits* while `"388v2"` is *Load Calcs*.
  `formatBookName()` falls back to the parent's name + volume suffix only while a
  volume has no name of its own.
- **A volume can be named before it is used.** The old manager listed only
  `knownBookIds` (books with pages on disk), so a notebook you had just made
  active had no row. Volume rows now come from `volumesForBook()`, which includes
  the active volume at zero pages.
- The **destination folder** (`pages/B388v2/`) sits beside the active volume: the
  failure volumes exist to prevent is writing into the wrong notebook.

**Transcripts panel** is Review (incoming MyScript results — the old
`TranscriptionView` unchanged) plus Search (the old modal, unwrapped). Mode lives
in a store so the canvas can route straight to Search and so leaving the tab and
returning keeps your half.

**Canvas split by what each bar acts on.** Top = identity and selection
(Volume ▾ stays there deliberately — it decides which physical notebook a stroke
belongs to and is worth keeping in view). Bottom = rendering, so sketch marking
sits beside the `SketchStylePopover` that tunes it; the popover means the live
preview and the strokes it restyles are finally on screen together, which the
settings dropdown could never manage. Exports folded into one `Export ▾`.

**Two searches, kept separate on purpose** — see "Left panel tabs" above.
`CanvasSearch` matches notebook name, page number and transcript text over loaded
pages only, entirely from memory (fresh MyScript results, else the
`transcriptionText` the metadata-only scan already carries), and **pans** to the
result. It reveals a page hidden by the page filter first, otherwise the view
centres on something not drawn. In text view the term is highlighted on the page
itself via `drawPageText(pageKey, text, highlight)` — word wrapping happens
first, so a phrase broken across a wrap boundary finds the page but marks nothing.

**Unloading one page from the canvas** (hover a page chip in the filter → ✕).
The button was the easy half; the work was index safety — see `stores/canvas.js`
in the Stores section. `adjustDeletionsAfterRemoval()` is the load-bearing part:
an unshifted deletion mark silently deletes a *different* stroke at next save.

**Reset labelling.** "Reset" on the bottom bar read as though it covered page
layout too. It is now **Reset View**, and `⋯` became **Page Resets ▾** with a
hint on each item naming what it acts on.

**Deleted (7):** `SearchTranscriptsDialog`, `TranscriptSearchResult`,
`BookAliasManager`, `VolumeSettings`, `ActivityLog` (the dialog filters entries,
so it renders them itself), and the pre-existing dead `Sidebar` +
`MyScriptSettings` — the latter a near-duplicate of the MyScript block inlined in
`SettingsDropdown`, so editing it appeared to do nothing.
**Known orphan:** `PenInfo.svelte` was only imported by `Sidebar` and is now
unreachable. Left in place pending a decision.

## Volumes — telling apart notebooks that share an NCode book id (August 2026)

**NCode identifies a paper design, not an object.** Two identical Lamy notebooks
report the same `book` id and the same page numbers, so page 12 of the second
merged into `pages/B388/P12.json` alongside page 12 of the first. Nothing was
destroyed (append-only dedupes by `s{startTime}`, and timestamps never collide)
but the two notebooks' strokes were drawn on top of each other, permanently
interleaved, and re-transcribing produced nonsense.

**A volume is a suffix on the book key.** `pages/B388/` is volume 1;
`pages/B388v2/` is volume 2. In memory `pageInfo.book` carries the key as a
**string**; on disk it stays a *number* with an optional `volume` field, omitted
when 1. So `validatePageDoc`'s `typeof book === 'number'` check is unchanged,
`PAGE_DOC_VERSION` stays `"2.0"`, and **every existing file is byte-identical.
There is no migration** — an absent `_volumes.json` means every book is volume 1,
which is exactly how the app behaved before.

**Why the ~30 page-key sites didn't need touching.** They're template literals
(`` `B${pageInfo.book}/P${pageInfo.page}` ``), and a template literal interpolates
a string as happily as a number. What broke was the much smaller set that does
*arithmetic* on `book` or regex-parses a key with `\d+`. Both fail quietly:
- **No match** — `main.cjs`'s directory scan (volume dirs invisible),
  `pending-changes.js`'s lazy backfill (**every volume stroke reports as a new
  addition on every save, forever**), `canvas-renderer`'s page-layout comparator
  (`return 0` against everything → arbitrary left-to-right order).
- **Partial match** — unanchored `/B(\d+)/` matches `B388` *inside* `B388v2` and
  confidently returns 388. A plausible wrong value, which is worse.

`BOOK_KEY_FRAGMENT` in `volumes.js` exists so this can't come back. **Use it;
don't hand-write `\d+` for a book.** A grep sweep after the first round of edits
turned up five more sites than the original inventory — assume any such list is
incomplete.

**Book keys are strings *including* volume 1**, deliberately. A mixed
number/string type would have contained the blast radius, but only by delaying
discovery until volume 2 was actually used — i.e. on the one notebook with the
least redundancy. All-strings makes a missed coercion fail immediately, across
data that's easy to eyeball. (`pageId` was already a string throughout, so this
is an established pattern here, not a new one.)

**Reassignment is a move, not a copy — and that took work.** Selecting strokes
and picking a volume rewrites `pageInfo.book`, which makes them an *addition* to
the target. But under append-only, missing-from-canvas never means
deleted-on-disk, so the source page keeps its copy and the stroke ends up in
**both volumes**, silently — worse than the mis-filing being fixed. The fix is the
in-memory `movedFrom` marker (same shape as `pointsEdited`; `strokeToStored()`
builds from a fixed key list so it can't reach disk).
`getMovedAwayStrokeIdsForPage()` reads it and the caller unions the result into
`deletedStrokeIds` — the same operation, so the existing deletion machinery is
reused rather than extended. Consequences:
- A fourth pending-changes category, `moves`, attributed to the page a stroke
  *left*. It has to synthesise that page's entry: after a whole-page move the
  source has no canvas strokes, so the grouping pass produces nothing for it and
  it would vanish from the save dialog entirely.
- **Move sources are force-included in `SaveConfirmDialog`** (checkbox disabled,
  `required` tag). Saving only the target is exactly the two-volumes failure.
- `startTime`/`endTime` survive so the `s{startTime}` id is stable — the source
  deletion matches on it. `blockUuid` is cleared; it points at a transcript line
  on the source page.

**Whole-page moves work by selecting every stroke** (Josh's call — no separate
page-move tool). Two things strokes don't carry: the **transcript** lives in
`doc.transcript.lines`, and the emptied **file** lingers as a 0-stroke ghost.
`planPageMove()`/`finalizePageMoves()` handle both, running *after* every page
save so they can't race the writes. The transcript is carried only when the
source ends genuinely empty, exactly one target received its strokes, and the
target has no transcript of its own — splitting one by guesswork would be worse
than leaving it put.

**Live preview needed the same remap as capture.** `canvasRenderer.addDot()`
builds its own page-group key from the raw dot, so without it live ink lands in
`B388/P12` while the finalized stroke lands in `B388v2/P12` — two page borders,
ink that jumps on pen-up. Invisible in review, obvious in use. The remap stays
*out* of the transport path (`normalizeBookId`, transfer matching, pen-memory
keys), which must keep the raw NCode id.

**`book` became a path-injection surface.** It used to reach `pagePath()` via
`parseInt` and was inherently safe; as a string it isn't. `requireBookKey()` /
`requirePageId()` in `main.cjs` are what keep page reads and writes inside the
data root.

**Also fixed:** `getAliases()` normalised keys with `Number()` while `main.cjs`
wrote `String(book)` — `Number("388v2")` is `NaN`, so volume aliases would have
been destroyed on every scan. Keys now pass through unchanged (a latent
inconsistency already; `publish-graph.js` hedged around it).

**Known limitation — permanent:** if you write in physical volume 1 while the
active pointer says volume 2, nothing can detect it. The pen cannot tell the
notebooks apart; that's the premise. Reassignment is the remedy, not prevention.

**Verified on hardware (2026-08-07):** live capture with a volume active (ink
stays in one page group through pen-up — the trap where the renderer builds its
own page-group key from the raw dot), volume definition, and canvas reassignment.

**⚠️ Offline import is UNVERIFIED.** Nothing is known broken; it just hasn't been
run against the pen since volumes landed, and it's the riskiest untested path.
The remap was deliberately kept *out* of the transport layer (`normalizeBookId`,
transfer matching, pen-memory keys all still use the raw NCode id) because
multi-book offline import has a history of subtle bugs — see the April 2026
fixes. Check in order: a multi-book batch still imports completely; strokes land
in the active volume; and reassignment works on *imported* strokes (the path
where a copy already exists on disk, so the `movedFrom` deletion actually has to
fire). See docs/VOLUMES-SPEC.md §11.

**Not done:** volume 2+ **LogSeq export is refused** with a readable message
(`requireGraphBook`) — `smartpen-index.json` carries a numeric book and the JPI
Tools plugin needs a matching change. The plugin spec is deliberately deferred
until this has been used against real notebooks. Also deferred: timestamp routing
for offline import (a batch spanning two volumes currently needs manual
reassignment — promote this if it proves annoying), and the per-book selector in
`BookSelectionDialog`.

**See:** [docs/VOLUMES-SPEC.md](VOLUMES-SPEC.md) — full design, plus the
rejected alternatives (arithmetic remap, decimal book ids, volume on the page
suffix) and why each fails.

## Point editing — delete a single stray point from a stroke (August 2026)

**The pen sometimes emits a dot at the Ncode origin partway through an otherwise
sound stroke.** The renderer joins consecutive dots, so one bad sample draws two
long lines out to the page's top-left corner and back, straight through the notes.
The only previous remedy was deleting the whole stroke, losing real handwriting.
The canvas now has an **Edit Points** mode: the selected strokes' individual points
become clickable handles, and single points can be deleted while the rest of the
stroke stays intact.

Note this is a *renderer* artifact of a bad sample, not the SDK's known invalid
pen-down dot — `processDot()` already filters `{x: -1, y: -1}` (see "NeoSmartpen
SDK — Invalid Pen-Down Dot"). These points arrive with plausible-looking data.

**In-canvas, not a modal.** A stray point is identified by *where it sits*
relative to the surrounding writing, and the canvas already has the zoom, pan and
box-select to do that. The numeric half of the job — a point at `0.00, 0.00` is off
in a page corner and easy to miss at fit-to-page zoom — is covered by
`PointEditPanel`, which lists each suspect point with its coordinates and centres
the view on it when clicked.

**Geometry became mutable, in exactly one place.** Everything else about the save
path is unchanged and still append-only:
- `removeStrokePoints()` in `stores/strokes.js` is the sole mutation. It stamps the
  stroke with an in-memory `pointsEdited` marker, and `savePageToFolder()` rewrites
  a stored stroke's `points` **only** for marked strokes. Deliberately *not* keyed
  on "the canvas copy has fewer points than disk": append-only exists so partial
  canvas state cannot destroy stored data, and a count comparison would hand that
  power to any future code path that filters a dotArray for its own purposes. The
  existing test asserting points are never rewritten still passes unchanged —
  which is the point.
- **Identity survives.** `startTime`/`endTime` are preserved even when the first or
  last point goes, so the `s{startTime}` id is stable. Re-deriving it would orphan
  the stroke from its transcript line and re-import it as a duplicate. (The stray
  is usually the pen-down sample, so this is the common case, not an edge one.)
- **Sketch data survives.** Each surviving point keeps its `f` (pen force), so
  `strokeToStored()` re-emits full `[x, y, ts|null, force]` tuples and a flagged
  stroke still tapers. The `_sw` width cache and `_nb` bounds cache are dropped so
  both recompute for the shorter series.
- A stroke can't be reduced below 2 points — there'd be no line to draw. Those
  removals are refused and reported rather than leaving an invisible stroke.

**Reported as its own status.** `additions`/`modifications`/`deletions` gained
`edits`: strokes already on disk whose geometry shrank. Separate from
`modifications` (a sketch-flag toggle) because saving an edit *overwrites captured
data*, so it earns its own amber **Editing** total, a per-page "✎ N edited" stat and
an explicit warning in the save dialog. Every stroke lands in exactly one bucket:
new-and-anything is an addition, edited-and-reflagged is an edit.

**The diff is self-clearing.** `onDiskStrokeIds` entries carry a point *count*
alongside the sketch flag, so an edit is detected by comparing counts and the
post-save index refresh ends the "edited" state on its own — no flag to reset.
`clearPointEditMarkers()` still runs after a successful save to keep the intent
marker honest, guarded by a cheap pre-check so it doesn't republish the strokes
array once per saved page for the common case of no edits.

**Detection is advisory.** `detectStrayPoints()` flags `origin` points (at/near
(0,0), or non-finite) and `jump` points (far from both neighbours). The jump test
needs an absolute floor as well as a relative one: a comma whose points are 0.2mm
apart and whose tail travels 3mm is a 15× jump by the relative measure, and
offering that for deletion would be worse than missing a candidate the user can
still click by hand.

**Known limitation:** a stroke already exported to the LogSeq graph keeps its
uncorrected geometry there. `mergeGraphStrokes()` dedupes by stroke id and lets the
existing published copy win, so a re-export is a no-op. Correcting a published
sketch would need a deliberate overwrite path in `graph-export.js`.

## Pending-changes `modifications` — flag-only edits are reported (August 2026)

**The dirty-state diff grew a third category.** It classified each canvas stroke
as an *addition* or a *deletion*, which was the whole story until sketch strokes
introduced a per-stroke flag the user toggles **after** a stroke is already on
disk. That edit is neither: the stroke count doesn't move, but
`savePageToFolder()` does sync the flag onto the stored stroke, so it is genuinely
unsaved work. It was reported nowhere except the header's amber dot — no `*` on
the canvas page label, no row in the SaveConfirmDialog, undercounted in
`getPendingChangesSummary()`. Data was never at risk (`setStrokesSketch()` calls
`markUnsavedChanges()`, so the beforeunload prompt fired); it was purely a
reporting gap.

**What landed:**
- **`onDiskStrokeIds` now carries state, not just ids** — `pageKey →
  Map<strokeId, {sketch}>` (was `Set<strokeId>`). The perf #3 constraint is
  unchanged and still the reason this index exists: entries are flag-sized
  records, never strokes, so the corpus stays off the heap. `points` is what
  makes strokes expensive and geometry is immutable under append-only, so there
  is nothing to diff there — **keep any future field in this record similarly
  small.** Lazy populate on canvas entry / evict on canvas exit via the
  `canvasPageKeys` subscription is untouched. `noteOnDiskStrokeIds()` keeps its
  signature; both callers (`load-page.js` import, `save-page.js` post-save)
  already held the stored strokes.
- **`computePendingChangesMap()` emits `modifications: number[]`** — stroke
  indices whose id IS on disk but whose sketch flag differs from the stored
  value. **Counted once:** a stroke that is both new and flagged is an addition
  only, since saving writes the stroke and its flag together. A page unknown on
  disk reports no modifications (nothing to differ from), and a stroke marked for
  deletion is excluded from the flag diff. `sketch` is absent rather than `false`
  when off, on disk and on the canvas, so the comparison is boolean-normalised at
  both ends.
- **Threaded through every consumer** — `hasPendingChanges`,
  `getPendingChangesSummary()` (new `totalModifications`; a modification-only page
  now counts toward `pagesWithChanges`), and the `*` label in
  `drawPageBorders()`.
- **`page-changes.js` too** — SaveConfirmDialog does **not** read
  `pendingChanges`; it runs its own diff against the PageDoc on disk via
  `computePageChangesFolder()`. That is a second implementation of the same
  question and needed the same third category, so it returns
  `strokeModifications` (and the error fallback reports `0`). The dialog shows a
  "Restyling: ~N strokes" summary tile and a per-page "✏️ N restyled" stat, and
  its change filter includes modification-only pages so they are selectable and
  actually get saved. `strokeTotal` is unaffected — a flag toggle doesn't change
  how many strokes a page holds.

**Tests:** `pending-changes.test.js` extended (flag on, flag off, absent-vs-false,
matching flag, new-and-flagged counted once, unknown page, deleted stroke,
mixed page, modification-only page enters the map). New `page-changes.test.js`
covers the dialog's diff path, which had no tests at all.

## Sketch strokes — pressure-varying line thickness (August 2026)

**Strokes can be flagged as "sketch" and render with a thickness that follows the
pen force recorded at each point**, rather than one uniform width per stroke.
Handwriting is unaffected and keeps the cheap single-path render.

**The bug this uncovered.** `canvas-renderer.js` assigned `ctx.lineWidth` inside
its `moveTo`/`lineTo` loop. Canvas2D reads `lineWidth` once, at `stroke()` time,
and applies it to the whole path — so the assignment did nothing except leave the
last value in effect, and *every stroke rendered at the width implied by its final
dot's pressure*. The same pattern was in `drawPastedStroke` and
`drawStrokeInternal`. `addDot()` (live capture) stroked each segment separately so
it genuinely did vary, which is why live writing and re-render disagreed. All four
paths now go through explicit, deterministic width handling.

**Storage.** Pressure was previously discarded at the storage boundary
(`strokeToStored` wrote `[x, y, ts]`; load injected a constant). Point tuples are
now `[x, y, ts|null, force]` — variable length, so 2- and 3-element tuples from
existing files still read. Force is written for **every** stroke, not just flagged
ones: flagging happens long after capture, so conditional pressure would make
marking a stroke later silently produce a flat line. `PAGE_DOC_VERSION` stays
`"2.0"` — both additions are backward/forward compatible and bumping it would make
`validatePageDoc()` reject every file on disk. Pages saved before this render at a
constant `flatWidth`; `seriesHasVariation()` detects them (an unvarying force
series is not real data) and `widthsForStrokeSeries()` is the single definition of
that fallback, shared by the canvas and both SVG paths.

**The mapping** (`src/lib/sketch-width.js`, pure, 51 tests) is a pipeline:
normalise against a user-calibrated `pressureFloor`/`pressureCeil` band → smooth →
shape by `gamma` → scale into `minWidth`…`maxWidth` → slew-limit.
- `minWidth`/`maxWidth` are the brush-vs-pen control: a narrow band reads as a
  technical pen, a wide one as a brush.
- `gamma` is the response character: `<1` broadens readily (brush), `>1` stays thin
  until pressed hard (pencil). Exposed in the UI as a Brush↔Pencil slider.
- **Spike suppression** needed its own mechanism. Clamping `maxWidth` only caps how
  fat a jab gets, not how abrupt it is. `smoothSeries()` is a *symmetric* moving
  average (a trailing EMA would make the taper visibly lag the pen path) and
  `limitSlew()` bounds the per-point rate of change, running forward then backward
  so both flanks of a spike are bounded.
- Calibration is user-settable because the pen's real force range is not
  documented anywhere trustworthy — the SDK reads it as a 16-bit short and the
  historical code divided by 500 on what looks like a guess.

**Rendering.** Variable width means splitting the polyline: both Canvas2D and SVG
apply one width per path. `strokeVariableWidth()` (canvas) and
`strokeToWidthRuns()` (SVG) batch consecutive segments whose widths quantise to the
same value into one run; runs share boundary vertices and round caps join them
seamlessly. This collapses a 50-dot stroke from 49 draw calls to a handful. Widths
are cached per stroke, tagged with `profileKey()`, so dragging a slider restyles
the canvas live and anything else reuses. Deleted/decorative sketch strokes fall
back to the uniform path — dash patterns restart per sub-path, so a dashed
variable-width stroke would come out as uneven stipple, and the dash is the more
important signal there.

**Deliberately not done:** no live sketch preview. Strokes aren't flagged until
after they're drawn, so live capture has nothing to consult; it draws at the
uniform handwriting width and flagging changes appearance on the next render.

**Reported as a modification** (was a known gap; closed — see "Pending-changes
`modifications`" below). Toggling the flag on an already-saved stroke is a real
unsaved change that is neither an addition nor a deletion, so the diff grew a
third category rather than mislabelling it as one of the other two.

**Cross-repo:** exported LogSeq assets now carry pressure and the sketch flag
(asserted in `graph-export.test.js`), but the JPI Tools plugin's SVG generator
needs a matching change or graph renders stay flat.

## Copy transcript from the canvas (July 2026)

Copying a transcript for LogSeq used to be possible only in Book View's
`TranscriptPane`, so a page loaded in the Editor had no copy path. The canvas
**text view** (`📝 Show Text`) now offers the same copy:

- **Per-page button** — `renderTranscribedText()` in `StrokeCanvas.svelte` now
  collects `renderer.getPageBoundsScreen(pageKey)` for every page whose text
  actually rendered into `textPageOverlays`, and the markup positions a faint
  `📋 Copy` button (`.page-copy-btn`) in each page's top-right corner. Positions
  are recomputed on every paint, so they follow pan/zoom/page layout; overlays
  are dropped when leaving text view.
- **Header button** — `📋 Copy Transcript` copies every page currently rendered
  in text view (`pagesToLogseqMarkdown`: a single page pastes bare, several nest
  under `- {book} · P{page}` parent bullets).
- **Line source** — MyScript results already carry structured `lines`; saved
  pages are metadata-only records, so `resolveTranscriptLines()` lazily reads the
  PageDoc via `getCachedPage(book, pageId)` (suffix-safe) to get indent levels
  and TODO/DONE state, falling back to `textToTranscriptLines()` on the rendered
  text if neither is available.

## Clear-canvas fixes (July 2026)

Two bugs that only showed up after using **Clear** and then importing again.

- **Stale "In canvas" state.** `importStrokesFromFolder()` stamped
  `syncStatus: 'in-canvas'` onto the `savedPages` record and nothing ever unset it,
  so the badge stayed lit after the canvas was cleared. Canvas membership is now
  derived (`canvasPageKeys` in `stores/strokes.js`) and surfaced by **greying out
  Import Strokes** instead of a badge — the badge pill squeezed the page title out
  of the card header. `SyncStatusBadge.svelte` deleted (no other users);
  `updatePageSyncStatus()` remains for a future `'unsaved'` state but is
  currently uncalled.
- **Pages piled at the origin.** Page layout (`calculateBounds()` → `pageOffsets`)
  is only recomputed by a full-reset render, whose sole trigger in
  `StrokeCanvas.svelte` was `visibleStrokes.length > previousStrokeCount`. Clear
  didn't reset `previousStrokeCount`, so importing a page with fewer strokes than
  were cleared never counted as "strokes added": the renderer kept the cleared
  pages' offsets, the new page had none, and `getScreenCoords()` fell back to
  global bounds — everything drawn on top of everything else until the user hit
  Reset Layout. The reactive block now detects the canvas emptying (via
  `$strokeCount`, so page-filter toggles keep their existing no-repack behaviour),
  full-resets to drop the stale layout, zeroes `previousStrokeCount` so the next
  import is treated as a first load (layout + auto-fit), and clears
  `liveWritingViewSet` so live writing re-anchors on a fresh canvas.

**Known gap:** `handleClearCanvas()` in `ActionBar.svelte` doesn't clear
`selectedIndices`, so a pre-clear selection still holds raw indices that point at
whatever is imported next.

## v2.3.0 — Export to LogSeq: manual, selective, additive (July 2026)

**Replaced auto-publish-on-save with an explicit stroke export.** The graph copy
is no longer a mirror of the notebook — it is a curated *book of sketches*
containing only what the user chose to publish. The bridge's `stroke-data/`
folder remains the complete digital twin.

**Why:** mirroring every save pushed private notes into the graph and offered no
way to publish just a sketch. The user wants to select strokes, send those, and
add more to the same page later.

**What landed:**
- **`graph-export.js` (new)** — the export policy. **Additive**: every export
  merges into the page's existing graph asset, deduplicated by stroke id, so
  sketches accumulate on a page and re-exporting an overlapping selection is a
  no-op. **Transcript-free**: `transcript.lines` is always emptied and every
  `lineId` cleared — recognised text is exactly the private content selective
  export exists to keep out of the graph (the plugin surfaces it via
  `copySmartpenTranscript`). Multi-page selections fan out to one merge+write
  per page; strokes lacking `pageInfo` are counted as orphans, not dropped.
- **`publish-graph.js` (rewritten)** — now transport only: `readGraphPage()` +
  `writeGraphPage()`. Throws on failure (was best-effort/never-throws) because
  export is now a deliberate action, not a background side-effect.
- **`storage:readGraphAsset` IPC (new)** — additive merge needs to *read* the
  published asset; only `readGraphIndex` existed. Book/pageId validation
  extracted into `requireGraphBook`/`requireGraphPageId` and shared with
  `publishToGraph`.
- **Decoupled from save** — the `publishPageToGraph()` call in `local-store.js`
  `savePage()` is gone, along with the `publishToGraph` setting and its toggle.
  `graphRoot` stays as the export target.
- **UI** — "⇪ LogSeq" button in the canvas export toolbar (uses the same
  `$hasSelection ? $selectedStrokes : visibleStrokes` rule as SVG/JSON/MD), and
  a per-page "⇪ LogSeq" button on `PageCard` for whole-page backfill of pages
  saved before this existed. Both disabled until a graph folder is verified.
- **Region cropping stays in LogSeq** — the plugin renders a sub-region from
  bounds in `{{renderer :smartpen-sketch, …, minX, minY, maxX, maxY}}`, chosen in
  the Visualizer where the result is visible. The bridge only decides *which
  strokes exist* in the graph.

**Also fixed:** `selectRange()` in `stores/selection.js` referenced
`removedIndices`/`sorted` — undefined in that scope, so **every Shift+click range
select threw a ReferenceError**. The block was a copy-paste of the tail of
`adjustSelectionAfterDeletion`; `selectRange` now just sets the anchor to the
range end, and the deletion-shift logic was restored to
`adjustSelectionAfterDeletion`, which had been silently leaving
`lastSelectedIndex` stale after a delete.

**Supersedes** the June 2026 "Publish to graph" entry below — the asset/index
file format and the plugin contract are unchanged; only *when* and *what* the
bridge writes changed.

## v2.2.0 — Book View transcript editor: ordering fix + editing UX (July 2026)

**Fixed scrambled transcript order on re-transcribe, plus a batch of Book View
transcript-editor improvements.**

**Transcript merge ordering (bug fix):**
- `mergeTranscript()` in `save-page.js` used to re-sort the **entire** merged
  list (existing + new lines) by `yBounds.minY` after appending. That scrambled
  the established order — new MyScript lines interleaved into the existing
  transcript by vertical page position, and any line missing `yBounds` (→ `0`)
  jumped to the top. Now existing lines keep their order untouched; only the
  **new** lines are sorted among themselves and **appended to the end**. New
  transcription always lands at the bottom, matching the "append" mental model.

**Book View transcript editor (`TranscriptPane.svelte`) UX:**
- **Vertical reordering** — move a line up/down via ↑/↓ row buttons or **Alt+↑ /
  Alt+↓**. `saveTranscriptLines()` → `recomputeParentIds()` keeps the hierarchy
  consistent after a reorder.
- **Strokes shown alongside while editing** — clicking **Edit** on a page's
  transcript makes the companion Book View slot show *that same page's strokes*
  for reference. The editor keeps its slot (draft preserved); only the companion
  slot remounts. Works in Single and Spread modes. Coordinated in
  `BookViewer.svelte` via `editingSide` + slot resolution; `PageSpreadView`
  forwards a `onEditingChange` signal up from `TranscriptPane`.
- **Removed the TODO/DONE toggle** from the editor (existing `checked` state is
  still preserved in data and rendered read-only in display mode).
- **Full-width line inputs** — the per-row action group (reorder/indent) now
  floats over the right edge of the input, revealed on hover / `:focus-within`
  with a feathered white backdrop, so text uses the whole row at rest.
- **Add / Delete block moved to the `.tp-toolbar`** — **Delete** acts on the
  focused line (disabled when nothing selected or only one line remains).
  **Add** is always active: adds a **sibling** after the selected block's whole
  subtree, or **appends to the end** when nothing is selected. Toolbar buttons
  use `on:mousedown|preventDefault` so they don't blur the focused line
  (`activeIndex` tracks it).
- **Page-turn arrows confined to `.tp-body`** — in transcript mode `.pv-nav`
  gets a top offset (`.below-toolbar`) so the prev/next arrows no longer overlap
  the toolbar's Edit/Copy/Save buttons.

## Publish to graph — close the loop with the JPI Tools plugin (June 2026) — SUPERSEDED by v2.3.0

> **Historical.** The auto-mirror-on-save described here was replaced in v2.3.0 by
> the manual, selective, additive **Export to LogSeq** flow. The asset/index file
> format and plugin contract below still apply; the `publishToGraph` setting and
> the `savePage()` hook no longer exist.

**Optionally mirror each saved page into a LogSeq graph as plugin assets.** The
JPI Tools LogSeq plugin (v1.9.66+) went "page-less": it reads smartpen strokes
from graph **assets** and discovers pages from an index manifest, not from
in-page chunked JSON. This feature lets the bridge publish directly into the
graph on every save, so newly-captured pages are renderable in LogSeq without the
one-shot `migrate-smartpen-assets.mjs` step.

**What landed:**
- **Settings:** `graphRoot` (folder picker, mirrors `dataRoot`) + `publishToGraph`
  toggle ("Publish to LogSeq graph on save"), persisted to localStorage. New
  `GraphFolderSettings.svelte` section in the Settings dropdown; boot-time folder
  verification in `App.svelte` (`checkGraphFolder`).
- **On save (when enabled)** the bridge also writes two files into the graph
  (pure filesystem, atomic `.tmp`+rename, no LogSeq runtime):
  1. `<graphRoot>/assets/storages/logseq-plugin-jpi-tools/smartpen-B{book}-P{pageId}.json`
     — the PageDoc **verbatim** (same `serializePageDoc` hybrid serializer).
  2. `<graphRoot>/assets/storages/logseq-plugin-jpi-tools/smartpen-index.json`
     — the discovery manifest, with this page's entry added/replaced and the book
     alias merged (plugin spec §4.6). **No transcript outliner / thin `.md` page**
     — transcript stays inside the asset.
- **Single choke point:** publish is fired from `local-store.js` `savePage()`, so
  every save path (capture save, Book View transcript edits, page-card rewrites)
  mirrors automatically. **Best-effort** — `publishPageToGraph` never throws; a
  graph-write failure logs a warning but never fails the bridge save.
- **Letter-suffixed pages** (`P151b`) preserved on the asset name + index entry;
  identity (`book`+`pageId`) comes from the bridge filename, never `doc.pageInfo`
  (mirrors `migrate-from-logseq.cjs`/`parseFilename`).
- **New files:** `src/lib/storage/graph-index.js` (pure, tested in
  `graph-index.test.js`), `src/lib/storage/publish-graph.js`,
  `src/components/settings/GraphFolderSettings.svelte`. **Edited:** `electron/main.cjs`
  (`storage:readGraphIndex` + `storage:publishToGraph` IPC), `electron/preload.cjs`,
  `settings.js`, `stores/index.js`, `local-store.js`, `SettingsDropdown.svelte`,
  `App.svelte`.

**Design source:** the plugin repo's `spec/smartpen-stroke-asset-externalization.md`
(§4 storage model, §6.1 bridge publish) and `tools/migrate-smartpen-assets.mjs`
(`--from-clean` does this same write batch-wise; `--from-clean`/`--write-index`
remain the way to back-fill already-saved pages that predate this feature).

## v2.1 / v2.0.2 — Book View + Editor handoff (June 2026)

**A read-and-edit "Book View" for saved pages.** The right-hand pane now toggles
between the **Editor** (the existing `StrokeCanvas` capture/edit surface) and **Book
View** (`BookViewer`), letting the user read their notebooks as side-by-side spreads
and view/edit/copy transcripts now that LogSeq is gone.

**What landed:**
- New `src/components/viewer/` — `BookViewer` (home grid + spread layout + page-turn
  nav), `PageSpreadView` (per-page SVG stroke render with zoom/pan/fit, or transcript),
  `TranscriptPane` (inline structured editor + copy)
- New `src/lib/viewer/` — `page-svg.js`, `transcript-markdown.js`, `save-transcript.js`
  (+ unit tests `page-svg.test.js`, `transcript-markdown.test.js`, `save-transcript.test.js`)
- New `src/stores/viewer.js` — pane mode, per-page dirty tracking, persisted selection,
  recents (see Stores section)
- **Strokes ⇄ Transcript toggle** (viewer-wide); transcript shows hierarchy + TODO/DONE
- **Inline transcript editing** — edit text, Tab/Shift+Tab indent, cycle TODO/DONE,
  add/delete lines; saves back to the PageDoc verbatim (separate dirty flag from the
  canvas so a transcript save never masks unsaved strokes)
- **Copy** transcript as LogSeq-pasteable markdown (tab indents, `- TODO`/`- DONE`,
  `::` properties stripped)
- **Single/Spread** with page-turn nav; home grid with recent + collapsible by-book
  thumbnails (collapsed by default so large books don't bury navigation)
- **Load into Editor** (per page) — imports that page's strokes into the live canvas
  and switches to the Editor for editing
- **State persistence** — Book View reopens the last spread across Editor/Book toggles
  and app reloads (`viewerSelection` in localStorage)

**Fixes made along the way:**
- `scan.js` now carries `pageId`/`suffix` and loads by `pageId`, so letter-suffixed
  pages (`P127.json` + `P127b.json`) no longer collide into one duplicate record — this
  also fixed the Saved Pages tab crashing on such books (`BookAccordion` keys by
  `pageName`). `pagesByBook` breaks page-number ties by suffix.
- `StrokeCanvas` `onMount` now seeds the page filter from already-loaded pages and does
  a full render + fit, so "Load into Editor" shows the page immediately. Previously
  `visibleStrokes` (filtered by an initially-empty `selectedPages`) raced the
  `PageSelector` auto-select on a fresh mount, leaving the canvas blank until a filter
  was toggled.

## v2.0.0 — LogSeq → Local Folder Pivot (May 2026)

**The big one.** Replaced LogSeq as the storage backend with plain JSON files in a user-chosen local folder.

**Why:** LogSeq's graph DB performance degraded with dense, frequently-rewritten stroke chunks. The chunking, block CRUD, and inter-chunk-delay machinery was bookkeeping for LogSeq's sake, not user value.

**What landed:**
- New storage layer in `src/lib/storage/` (PageDoc schema, hybrid serializer, IPC-backed local-store, append-only save, Y-bounds transcript merge, folder scanner, page-changes preview)
- IPC handlers in `electron/main.cjs` (`storage:listPages`, `getPage`, `savePage`, etc.) with atomic writes
- Settings: dropped `logseqHost`/`logseqToken`/`logseqConnected`; added `dataRoot`/`dataFolderReady`/`dataFolderStatusText`
- Unsaved-changes indicator: amber dot on the Save button, `beforeunload` confirmation
- Migration importer at `scripts/migrate-from-logseq.cjs` — parses LogSeq's outliner `.md` files (supports letter-suffixed pages like `P151b.md`) and emits v2 PageDocs. Idempotent + non-destructive
- Compact-pretty hybrid serializer: doc shell pretty-printed, each stroke on one line (~40% the size of full pretty-print, still diff-friendly)
- Deleted modules: `logseq-api.js`, `logseq-scanner.js`, `logseq-import.js`, `transcript-updater.js`, `LogseqSettings.svelte`, `LogseqPreview.svelte`, and matching tests
- Trimmed `stroke-storage.js` of chunked-storage helpers
- UI rebrand: "Save to LogSeq (Strokes)" → "Save (Strokes)" / "Save Changes" / "Save (Strokes + Text)"; status pill shows the data folder; "LogSeq DB" tab → "Saved Pages"

**See:** [docs/LOCAL-STORAGE-PIVOT-SPEC.md](LOCAL-STORAGE-PIVOT-SPEC.md) for the full design and phasing.

## Before v2.0 (LogSeq era, through April 2026)

Kept because the offline-import and live-capture fixes still describe how
`src/lib/pen-sdk.js` and `canvas-renderer.js` work. References to LogSeq modules
(`logseq-api.js`, `transcript-updater.js`, the LogSeq DB tab) are historical.

### Major Fixes (March 2026)

**LogSeq DB Tab — PageCard UX Overhaul (2026-03-24):**
- Redesigned `PageCard.svelte` for scalability with growing page lists
- Compact single-row header: sync badge · icon · title · ▶ expand · Import Strokes (inline)
- Transcript section is collapsed by default; expand arrow only appears when transcript data exists — solves the scroll-hijacking problem caused by tall preview boxes
- Transcript section header: `TRANSCRIPTION:` + `[Edit]` + `[↺ Reset]` inline action buttons
- **Reset Transcript**: clears `blockUuid` from session-loaded strokes and in-memory transcription entry so a page can be re-transcribed after a truncated run; logs result to ActivityLog; LogSeq blocks are not deleted
- Removed stale stroke-count/last-updated metadata row (returned 0/Unknown)
- Removed floating inline edit-pencil from `TranscriptionPreview.svelte` (editing via modal only)

**Decorative Stroke Filter — Single-stroke Only (2026-03-24):**
- Rewrote `stroke-filter.js`: removed 2-stroke H+V box detection and vertical-line detection
- Replaced `StrokeAnalyzer` corner-detection with perimeter-fraction + path-ratio heuristic
- All three detectors (underlines, boxes, circles) now operate on individual strokes only
- See: `docs/QUICK-ARCHITECTURE-REFERENCE.md` → Decorative Stroke Filter

**Offline Import — Multi-book Reliability & Progress UI (2026-04-10):**
- Fixed critical bug where earlier books in a multi-book import were skipped after their first data chunk; only the last book was fully imported
- **Three root causes fixed in `src/lib/pen-sdk.js`:**
  1. `offlineTransferResolver` not cleared after use — stale BLE retransmissions resolved the next book's promise immediately; fix: null the global before calling resolver
  2. Book ID mismatch — pen sends data for old book during new book request; `handleOfflineDataReceived()` now returns `false` on mismatch, gating the resolver call on return value
  3. Multiple chunks per book — SDK fires `OFFLINE_DATA_SEND_SUCCESS` once per page, not once per book; code was resolving after first chunk; fix: hold promise open until received ≥ expected
- **Expected stroke count:** `OFFLINE_DATA_RESPONSE` (type 49) is consumed internally by the SDK and never forwarded to the app's `messageCallback`; count estimated from `OFFLINE_DATA_SEND_STATUS` percentage: `total = received / (percent / 100)`
- **Transfer progress UI:** real-time per-book stroke count and percentage in both builds:
  - Web build: `src/components/pen/TransferProgress.svelte`
  - Desktop/Electron build: `src/components/header/ActionBar.svelte` inline popup (class `transfer-popup`) — this is the component the Electron app actually renders
  - Format: `Book X/Y · N/M strokes (P%)` with determinate bar when expected count is known
- See: `docs/QUICK-ARCHITECTURE-REFERENCE.md` → Offline Import — Multi-book Reliability & Progress UI

**Offline Import Performance (2026-03-19):**
- Resolved per-book transfer promise immediately on `OFFLINE_DATA_SEND_SUCCESS` instead of waiting 10s idle timeout — the SDK's own "success" signal is reliable; idle timeout kept as fallback only
- Reduced `INTER_BOOK_DELAY_MS` from 1000ms → 500ms (BLE stabilisation delay between books)
- Result: ~75% reduction in import time for multi-book syncs (e.g. 5 books: ~55s → ~13s)
- Config: `TRANSFER_CONFIG` object in `src/lib/pen-sdk.js:511`
- See: `docs/QUICK-ARCHITECTURE-REFERENCE.md` → Offline Import Performance

**Live Capture & Canvas View Stability (2026-03-11):**
- Fixed invalid SDK pen-down dot `{x:-1, y:-1}` — was causing origin-line artifact and stale book/page on first stroke
- Fixed `calculateBounds` `offsetY` double-subtraction bug — was pushing content off-screen above the canvas
- Removed zoom/pan reset from `clear(resetBounds=true)` — was snapping view back to zoom=1 after every stroke
- Added `setLiveWritingView()` to `canvas-renderer.js` — sets stable 3× zoom anchored to top-left for writing
- Rewrote auto-fit logic in `StrokeCanvas.svelte` — live writing gets `setLiveWritingView()` once; offline import gets `fitContent()` once; no more "every 10 strokes" jump
- See `docs/Archive/2026-03-live-capture-canvas-fixes/LIVE-CAPTURE-CANVAS-FIXES.md`

### Major Fixes (February 2026)

**Data Loss Prevention (commit 0a836ac):**
- Fixed stroke deletion to be explicit only (no phantom deletions from partial imports)
- Updated `updatePageStrokesSingle()` to use append-only strategy
- Changed deletion counting from arithmetic (`existing - current`) to explicit tracking via `deletedStrokeIds`
- Stroke saves now preserve all LogSeq data unless explicitly marked for deletion in `pending-changes.js`

**Edit Structure UI Overhaul (commit 0a836ac):**
- Converted TranscriptionEditorModal to single-column layout
- Improved visual hierarchy and editing experience
- Fixed deletion counts in SaveConfirmDialog to use explicit deletion tracking

**Y-Bounds Preservation (commit 8c129a8):**
- Fixed transcript updates to preserve Y-bounds properties
- Ensures stroke-to-block matching data survives LogSeq round-trips

### Earlier Work
- Electron desktop app conversion (electron/ directory, vite.config.js updates)
- Hierarchical block creation order fix (parent blocks before children)
- Transcript data loss fixes (Y-bounds, blockUuid preservation, merge logic)
- BlockUUID over-assignment bug fix (scoping transcription to correct strokes)
- Persistent UUID implementation to avoid duplicate strokes
- Custom UUID system to avoid conflicts with pen SDK
- Transcript storage v3.0 architecture (see `docs/TRANSCRIPT-STORAGE-SPEC.md`)

When working with stroke management or transcription storage, be aware of these architectural changes.
