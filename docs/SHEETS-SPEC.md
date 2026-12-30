# Sheets: ink laid out for large prints — spec

Status: **all five slices built 2026-12-29, released in v5.2.0.** What each one built is under [Slices](#slices) and in the "As built" notes. Mockup: [SHEETS-MOCKUP.html](SHEETS-MOCKUP.html) (invented
drawings; it works: bring in a page, hide strokes, set the lines, drag, snap, measure).

## Goal

Lay out pages and drawings on a sheet, up to 24×36 and larger, and print it as a true-size PDF. **Finished drawings
come first** (the Poem Sketch notebook); architectural sheets use the same view.

Settled by Josh, 2026-12-29: its own Sheets tab, not the Editor; whole pages can be brought in; strokes can be hidden
on the sheet; Pressure ink prints.

## Verdict

Feasible, with no change to PageDocs, saves or the pen code. Recommended as **its own view, "Sheets"**, holding
references to ink, not as a mode of the Editor's canvas. The largest part is the layout surface (drag, resize, snap,
undo). Large-format PDF output is the smallest part.

## What was tested (2026-12-29, Electron 40, `printToPDF`)

| Test | Result |
|---|---|
| 36×24, 42×30 and 48×36 in, 27 sketches each, one of 2,837 strokes repeated 3 times | One page each, all vector, about 1 s, 0.3 MB |
| The mockup's sheet with four real sketches | Page exactly 36.0 × 24.0 in, border where designed to 0.001 in, 83 KB |
| P17 of Poem Sketch on 18×24, title hidden, pressure lines | Exact size, all vector, 0.6 s, 82 KB |
| Densest page tried (P56, 4,665 strokes), all pressure, 24×36 | 0.7 s, 239 KB; 4.5 ms per move step; about 0.1 s to redraw after hiding |

Not tested: a real printer, and a sheet with many dense pages at once. The mockup drops points that don't show (about
0.04 mm), so the app's files will be somewhat larger.

## What the notebook's ink looks like

- **Pressure is recorded on 66 of its 70 pages, but only 5 have ink marked as Pressure ink** (P15, P17, P41, P65, P66).
  P12 and P13 hold a constant placeholder and can only print an even line; P77 is mixed; P87 is empty.
- **The default pressure widths are too heavy for drawings.** 0.4 to 2.2 units is 0.9 to 5.2 mm at life size, and
  hatching fills in solid. 0.05 to 0.45 units (0.1 to 1.1 mm) keeps it open; the mockup calls that Fine.
- Titles, notes and dates sit beside most drawings, and several pages hold two or more drawings.
- Fast strokes have points 1.5 to 3 mm apart, so at 4× the straight pieces are just visible.

## Where it lives: options

| Option | For | Against |
|---|---|---|
| **A. New Sheets view (recommended)** | Ink is only read. Free position, size and repeats. Reuses `page-svg.js` and the print route | A new view to build |
| B. Sheet template inside the Editor | One canvas | Editor strokes belong to pages. Moving or enlarging one there would mean rewriting its points, against the append-only and geometry rules, and `strokes` positions are the keys for selection and deletion |
| C. Excalidraw, here or in jpi-tools | Snapping, scale and dimensions exist | React and about 1.2 MB in a Svelte app; no true-size sheet or vector PDF output; ink becomes a copy that no longer follows the page |

Taken from jpi-tools (both files are pure, no imports): the scale list in `scale/catalog.ts` and the feet-inches text
in `scale/feet-inches.ts`.

## How it works

### Items

An item is a reference plus a place: a sketch line, a whole page, a tag's block, or strokes selected in the Editor.
It keeps proportions. Its ink is read from the page each time, so added strokes show up on the sheet.

- If a source is gone, the item stays as an outlined box saying what is missing. It is never removed silently.
- As built (slice 4): pages, sketches (Add → Sketches) and Editor selections (⋯ → Add to sheet…, saved strokes of one page an item).
  A tag's block is not offered; Keep only or an Editor selection does the same. A kind this version doesn't know keeps its place and data.
- Hidden and selected strokes are stored by id. Ids change on Set time and book keys on a volume move, so both saves must also
  carry sheet references, as `carryTagsForMoves()` does for tags.

### Left panel

Two sections, as text tabs. (The mockup shows only the first.)

- **Add**: the notebooks' pages and marked sketches, to drag or click onto the sheet.
- **On this sheet** (n): every item on the sheet, top of the stack first. Each row has a thumbnail of what shows, its
  title, the page it came from (`pageLabel()`), and "N hidden" when strokes are. Clicking a row selects the item, and
  selecting on the sheet lights the row. A missing source is listed too, saying so.

| Row action | Does |
|---|---|
| Lock / Unlock | A locked item can't be moved, resized, hidden into, restyled or removed, by mouse, key, Tidy up or align. It can still be selected, and others still snap to it. Its ink still follows its page |
| Remove | Takes it off this sheet, with Undo. The notebook page is never touched |
| Open page | Opens the source page in the Library |

**Freeze** is a different thing and belongs to the whole sheet: a finished print. The sheet file then keeps a copy of the
ink as it is, so later changes to a page don't show, and nothing on the sheet can be edited until Unfreeze (which asks
first, since the ink then follows the pages again). Printing still works.

### Hiding strokes

Double-click an item, or press Hide strokes…. The other items fade.

| Tool | Does |
|---|---|
| Hide | Drag a loop, or click two corners of a box. A stroke goes when 70 % of it is inside. A click on a stroke takes just that one |
| Bring back | The same, on hidden strokes, which show in pink while in this mode |
| Keep only | A loop or box around one drawing; everything else on the page hides. Bring the page in twice to use two drawings from it |
| Hide written lines | Hides ink linked to transcript lines, on a page whose links can be trusted |

- A loop goes by the stroke's length, not its points. A click takes the stroke nearest the pointer, within 8 px of its drawn
  edge at any zoom; the stroke it would take is lit. Beside the ink, and anywhere under Keep only, a click is the first
  corner of a box; the next press is the other, let go where it should be. On the first corner again, or Escape, drops it.
  Zooming and moving the paper leave that corner where it is on the sheet.
- Hide and Bring back work on an item with Keep only too: they take strokes out of the kept list, or add to it. Once
  everything is back, the item follows its page again.
- The last ink that shows can't be hidden; the bar says to use Remove.
- The wheel, the middle button, and Space with a drag still move the paper.
- **Only the sheet changes.** The page, its transcript and the Editor never see it. It is not Not text, and not a delete.
- The rest of the drawing never moves. The item's box shrinks to the ink that shows, so aligning and centering follow
  what is seen; "Crop to: Whole page" keeps the page's own margins.
- Strokes written on the page later do show. After Keep only they stay hidden, so the item stores which rule it uses.

### Lines and pressure

Per item, never written to the page:

- **Pressure**: As marked, All ink, or Off. *All ink* uses the recorded pressure without marking anything on the page. Ink
  with no real pressure gets an even line (`seriesHasVariation()`).
- **Style**: Fine, Medium, Brush, or your own Pressure ink settings. The sheet keeps a copy, so changing the app's
  settings later doesn't change a finished sheet.
- **Weight**: 25 to 250 %.
- **Enlarging**, stored in `grow` (`GROW` in `lib/sheets/ink.js`), line width on paper being as drawn × weight ×:
  - *Thickens* (`true`): the size, like a photographic enlargement.
  - *In between* (`"between"`): √size, so 1.41 at 200 %, 2 at 400 %, 0.71 at 50 %.
  - *Keeps width* (`false`): the same at any size, `lineWidthMm` for an ordinary line.
- **New pages, sketches and strokes** come As marked, Fine, 100 %, In between (Josh's choice). Items already on a sheet
  keep what they have; a file without a weight means 100 %, without `grow` Thickens; typed words stay at 100 %, Thickens.
- **Several items** selected show these settings for all of them. Where they differ nothing is marked, the style says
  "Different styles", and the weight is a range. A choice is one undo step for all; locked items and typed words keep theirs.

Drawing: strokes are grouped into one path per width, about 15 to 40 paths a page instead of thousands. That is what
keeps dragging fast.

As built (slice 4): curves pass through every recorded point and stay straight at sharp turns; always on, finer as an item is
enlarged, up to 4× and no further. A one-point stroke is a round dot.

### Two scales

1. **Sheet inches.** Position and size, always exact. Shown in the rulers, the X / Y / W / H boxes and while dragging.
2. **Drawing scale**, per item, off until set. Mark a length you know in the sketch (a dimension line) and type it. The
   item can then print at 1/2" = 1'-0", and Measure reads both: `8 7/8" · about 23'-9"`.

Freehand ink is not to scale throughout, so real lengths say "about" and titles say "(approx.)" or "NTS".

As built (slice 5), the item's **Title and scale**, folded away until used:

- **Mark a known length…**: click its two ends (points snap to stroke ends and points within 12 px; Shift: straight across or down), type
  `12'-6"`. A bare number is feet; `12-6` is refused, since it could be read two ways. Marking never changes the item's size.
- The list then shows the scale it has ("about 2.37" = 1'-0"") and sizes the item to a standard one: jpi-tools' list and names, with 3/32",
  3/16", 3/8" and the engineering scales 1" = 10' to 100' added. Resizing by a corner snaps to them, with the scale beside the pointer.
- **A title under it**: number, the item's title in capitals, and NTS, or "SCALE: … (APPROX.)" once switched on, which needs a known length.
- **Measure** (M): two points, in sheet inches, across and down; on an item with a known length also about the real length. Both points
  must be on that item. It works on locked and frozen items, changes nothing and prints nothing.

### Snapping

Excalidraw's rules, read from the 0.17.6 build jpi-tools uses, and what changes here:

| Excalidraw | Sheets |
|---|---|
| Within 8 px on screen, nearest wins, x and y separate | Same |
| Corners and center snap to any corner or center | Edge to edge and center to center only; fewer accidental hits |
| Equal gaps: centered between two, or repeating a neighbor's gap | Same, with the gap written in inches; the border counts as a neighbor |
| Ctrl turns snapping on or off for one drag | Same |
| Grid and object snapping exclude each other | Both can be on; grid applies only when nothing else is near |
| — | **Set spacing** (1/4" to 2"), so the first two items space correctly too |
| — | Border, sheet center and optional modules (about 6" cells) |
| — | **Resizing** snaps to standard scales, or to 100 / 150 / 200 % when no scale is set, and to a neighbor's width or height |

Gaps count the title under an item; alignment uses the ink only. Align, Space across / down and Tidy up cover the rest.

As built (slice 3):

- Four switches above the rulers: **Objects** (edges, centers, the same width or height), **Spacing** (the sheet's standard
  gap, centered between two, a neighbor's gap again; the margins count as neighbors), **Sheet** (margins, edges, center,
  50 / 100 / 150 / 200 / 300 / 400 %), **Grid**. Remembered by the app, not the sheet. Ctrl flips them for as long as it is held.
- `spacing` and `grid` are in the file (1" or, below 18", 1/2"; grid 1/2") and are set under Between items when nothing is selected.
- While resizing, "near" is how far the corner under the pointer would jump, so a long flat item doesn't leap for a match
  of its short side.
- Tidy up keeps reading order, or packs the tallest first when that doesn't fit; when neither fits it changes nothing and says so.
- Not built: 6" modules.
- Slice 5: with a known length, resizing snaps to the drawing scales instead of percentages. The title under an item (0.55") counts in
  gaps, Tidy up, Fit and the margin warning; aligning goes by the ink.

### Templates

- **Paper is any width and height, 4 to 100 inches a side** (`w`, `h` in the file), with Swap to turn it. Common sizes only fills the two
  boxes in and is never stored. Changing the paper leaves every item where it is, at its size; the panel counts the ones past the edge.
- Prints: plain margin, or margin and caption.
- Architectural: border, or border and title strip (project, title, date, number). Under 8" the border's lines shrink; the strip takes a third of the width at most.
- **Your own title block as SVG**, kept as vector. Placeholders such as `{{project}}` are filled in. Imported SVG is
  cleaned first: no scripts, no outside links.
- PDF title blocks would be turned into an image by the current route. Keeping them vector needs a PDF library, so later.

As built (slice 5), "Around the drawing" on any paper size:

| | Short side 18" and up | Smaller |
|---|---|---|
| Border, left (binding) / other sides | 1 1/2" / 3/4" | 3/4" / 1/2" |
| Title strip, inside the right edge | 3" | 2" |
| Kept clear inside the border (the dashed line) | 1/2" | 1/4" |

- Fit, Center, Tidy up and snapping use the dashed line, so ink never sits on the border itself.
- Strip fields: project, title, date, drawn by, sheet number. All free text; the app never fills in a project number. Long text wraps, then shrinks.
- **My title block…** copies the SVG into the sheet file. It is read by our own strict XML reader and written out again from a list of allowed
  elements and attributes, on import and again each time the sheet opens; what was left out is named. Pictures inside the file (PNG,
  JPEG) stay. Refused with the reason: not an SVG, damaged, no size, larger than the paper, too detailed.
- True size from its width and height (in, mm, pt; px at 96 to the inch, or 72 when only that gives a paper size). A full sheet covers the paper;
  a smaller block goes bottom right, by the border's edges. "Room it needs" sets the dashed line.
- `{{project}}`, `{{title}}`, `{{date}}`, `{{drawn by}}`, `{{sheet number}}`; any other name becomes a field of its own. Text in the file doesn't wrap.
- **One of your sheets as the title block**: a title block made of your own ink needs no 24 × 36 paper and no other program. Lay it out on a sheet
  of that size, add its fields (Add → Text), and on any other sheet choose Template → My title block → that sheet. It lies exactly where it lay.
  - It is a copy, so changing the first sheet later changes no other. **Update it** copies it again and keeps the words typed and the room set.
  - Refused with the reason: nothing on it, an item that can't be drawn, a title block of its own, larger than the paper, too much ink.

### Text

Add → Text puts typed words on a sheet: plain ones, or a field such as `{{project}}`. They are items, so moving, resizing, snapping, locking and
undo are the same. A box has room across, a letter height (of a capital, as on drawings), at most so many lines, a side and a weight. Longer words wrap, then
shrink; on one line they keep their baseline, so they stay on a line ruled by hand. Arial, black. On the sheet itself a field prints as typed.

### Handwriting

Typed words can be written with your own letters: Lettering → My handwriting, for one item or for the next words added.

- **The letters come from a page you wrote them on** (My letters…, any notebook and page), at least one copy of each, three in the standard layout:
  columns of characters, a row for each, the copies side by side (`STANDARD_LAYOUT` in `lib/sheets/letter-page.js`), and `= ≈ ~ + ; * $ %` in spots of their
  own beside and below the columns (`extras`; optional, and the letters read the same without them). The page is measured, so where it was
  written and at what size don't matter. The dialog shows every copy; click one to leave it out. Copies unlike their neighbors have a dashed edge. A page that
  doesn't hold letters in this layout is refused.
- **Letters built into the app**: `src/assets/letters.local.json`, made by `node scripts/build-in-letters.mjs <page file>`, is used in any data folder that has
  no letters of its own, so nothing has to be read first. It is in `.gitignore` because the repository is public: copy it to each checkout an app is built
  from. Without it the app asks for a page. Letters saved in My letters… come first.
- **No two copies of a letter in a row are the same**, and which copy goes where stays put: it is worked out from a `seed` kept on the item, each letter counted by
  itself. Typing on changes nothing before it. **Shuffle** takes another seed.
- **Lines** are set as for ink: even or thick and thin, weight, Enlarging. Thick and thin is measured against the force these letters were written with. The room,
  letter height, lines and side work as for Arial, by the real width of each copy. There is no bold: use the weight.
- **What the letters lack is written in Arial** at the same height, and the panel names it. ø, ⌀ and ∅ share a letter, φ and Φ too; curly quotes
  and dashes take the plain ones.
- **An open sheet follows the letters**: new ones change it. A frozen sheet and a title block keep copies of their own; Update it takes the new ones.
- Without the letters (another data folder) the words are an outlined box that says so, never Arial.
- The strip, captions and titles under items stay in Arial. For a handwritten title block, use a sheet as the block; its fields are filled in by hand too.

### Printing

Full size; half size (24×36 becomes 12×18, with printed scale titles halved to match); or tiles on Letter with crop
marks. White paper and black ink, as now. PDF only at first: the plotter's own dialog takes it from there.

As built (slice 4), Export…: PDF (full, half, Letter tiles), PNG (100 to 600 dpi, white or transparent) and SVG (inches,
strokes as lines, not outlines). PNG and SVG take the sheet or only the selected items, cropped to them. A frozen sheet exports its copy.
As built (slice 5): **a stated scale is the one true for that print**: 1-1/2" = 1'-0" reads 3/4" = 1'-0" at half size. Someone puts a scale on
the paper in hand, and "at full size" is easily missed. Letter tiles are true size, so theirs stays.

### Storage

`<dataRoot>/sheets/<id>.json`, beside `pages/`, so page scans never read it. Written by main with `writeFileAtomic`
under a lock. Edits save as they are made, with an undo stack belonging to the sheet. It must not join
`stores/edit-history.js`, which covers unsaved strokes, and must not set the unsaved dot.

```jsonc
{ "version": 1, "name": "Man with bag", "w": 18, "h": 24, "template": "caption",
  "fields": { "caption": "Man with bag, 2026" }, "marginIn": 2, "frozen": null,
  "spacing": 1, "lineWidthMm": 0.5,
  "items": [{ "id": "…", "source": { "kind": "page", "book": "1211", "page": "17" },
              // or { "kind": "sketch", "book", "page", "line" }, { "kind": "strokes", "book", "page", "ids" }
              // or { "kind": "text", "text", "width", "height", "lines", "bold", "align" }   inches at scale 1; height: a capital's
              //    in handwriting also "lettering": "hand", "seed": 81234; its lines are the item's `ink`
              "x": 4.5, "y": 2.2, "scale": 2.4, "crop": "ink", "locked": false,
              "hidden": ["s1765…"],            // or "only": [ids] after Keep only
              "ink": { "pressure": "marked", "profile": { }, "weight": 1, "grow": true },
              "known": { "a": { "x": 10.2, "y": 41.33 }, "b": { "x": 32.21, "y": 41.28 }, "feet": 12.5 },  // page units, unturned; absent when none
              "under": { "number": "1", "scale": true } }],                       // the title under it; absent when none
  "block": { "name", "svg", "viewBox", "w", "h", "room": { "left", "top", "right", "bottom" },
             // made from a sheet: "from": its id, "texts": [{ a text source without "kind", "x", "y", "scale" }],
             // by hand: such a text also has "ink" and "lineWidthMm", and "letters" is a copy of the letters
             } }   // your title block, cleaned
```

`version` is 2 only while an item has `under`, and 3 while the title block has `texts`, which an older app would leave off the print without a word; it refuses such a file.
It is 4 while any words, in the block or a frozen copy too, are in handwriting, which an older app would print in Arial.
Typed words among the items need neither: an older app shows an empty box and asks before it prints. It also
refuses the new templates. `known` alone prints nothing, so it stays version 1.

A frozen sheet has `"frozen": { "at", "pages": { "1211/17": … }, "items": { "<item id>": [stroke ids] } }`: the ink, and which of it a
sketch had then. `source` still follows Set time and volume moves while frozen; the copy never changes.
Handwriting adds `"letters"`: the letters its words use.

**The letters** are in `<dataRoot>/lettering/letters.json`, one set for a data folder, written by main (`electron/letter-store.cjs`); not in `sheets/`, whose files are
all sheets, nor in a PageDoc. `{ "version": 1, "made", "from": { "book", "page" }, "cap", "letters": { "A": [{ "id", "w", "strokes": [{ "xy": [x, y, …], "f": [force, …] }],
"off", "doubt" }] } }` in 1/100 Ncode, y from the baseline, down positive; `cap` is a capital's height; `off`: left out by you, `doubt`: unlike the others.

## Slices

Each can ship alone.

1. **Sheet, pages, PDF.** Tab, list of sheets (new, rename, duplicate, delete), print sizes, margin and caption, storage,
   bring in a page, left panel (Add, On this sheet: select, lock, remove), Freeze, position and size by typing, center
   and fit, pressure, style and weight, undo, save the PDF. Already gives a finished single-drawing print.
   `lib/sheets/`: sizes, layout, ink paths, html.
2. **Hiding strokes.** Loop, click, Bring back, Keep only, Hide written lines, undo.
3. **Drag, resize, snap.** (Built.) `lib/sheets/snap.js`, pure and unit tested; guides, rulers, align, Tidy up, keyboard. Largest.
4. **Finish.** (Built.) Smoothed curves, marked sketches and Editor selections as sources, following Set time and volume moves,
   half size, tiles on Letter, PNG and SVG export.
5. **Architectural.** (Built.) Border and title strip, your title block, known lengths, drawing scales, titles under items, Measure.
   `lib/sheets/`: frame, title-block, svg-read / svg-style / svg-clean, drawing-scale, titles, text, measure.

Not built: a tag's block as a source, 6" modules, PDF title blocks, colored PNG.

Touches: `lib/navigation.js`, `DestinationSwitch`, view history, `lib/shortcuts.js`, `electron/main.cjs`, `preload.cjs`.
The mockup's snap and loop code is a starting point, not finished code.

## Decisions for Josh

| | Question | Suggested |
|---|---|---|
| S1 | Its own tab? | **Decided: yes** |
| S2 | Does a sheet follow later changes to a page, or freeze? | **Decided: follow, with Freeze** |
| S3 | Pressure on a page nothing is marked on: even lines, or use the recorded pressure? | As marked, one click to All ink |
| S4 | Colored ink or paper tint on prints? | **Decided: black on white** |
| S5 | PNG or SVG as well as PDF, for sharing? | **Decided: yes, in slice 4** |
| S6 | "SCALE: … (approx.)" under freehand sketches, or always NTS? | **Decided: NTS unless switched on** (built) |
| S7 | Which title block, as SVG? | **Josh's own, later**: import is built, his file is still to be tried |
