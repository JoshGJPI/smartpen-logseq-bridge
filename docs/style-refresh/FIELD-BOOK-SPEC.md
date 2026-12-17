# Field Book: look and layout refresh, test build

Status: spec, 2026-12-16. Branch `claude/field-book`, cut from `main` at 4.14.0. Nothing here is released.

Josh likes how the app works and finds its look generic. Five rounds of mockups settled a direction. This spec builds
enough of it in the real app to judge with real ink, before the rest of the app is changed.

**Why a branch and not a deeper mockup.** The open questions are ones a mockup can't answer: how real handwriting reads
on the new ground, whether the strip stays quick over years of ink, whether focus mode holds two dense pages, and
whether the pen still behaves.

## What the test must answer

1. Is the new look better to work in for a full day, or only on first sight?
2. Does the date strip find a day at least as fast as today's?
3. Does Tasks show what each project needs, at a glance, from the number?
4. Is reading two pages in focus mode better than the reader is now?
5. Is anything slower or harder to find than in 4.14?

## Mockups

In `docs/style-refresh/mockups/`, open in a browser. They use invented data and a font in place of pen ink. Exact sizes
and colors can be read from their HTML. They are drawn at 1440 px wide; the app must also work from 1200 px up.

| File | Shows |
|---|---|
| `R3Timeline.html` | Timeline and the live date strip (scroll, drag, Month / Year / All) |
| `R3Strip.html` | The strip beside today's at each zoom level |
| `R5Tasks.html` | Tasks by project, number first |
| `R5Focus.html`, `R5FocusText.html` | Focus mode: two pages; then with pages and transcript added |
| `R3Reader.html` | The reader outside focus mode, with the pages panel |
| `R3Editor.html`, `R3EditorOpen.html` | Editor with the panel closed and open |
| `R3Library.html` | Library home |

The mockups win on look. This spec wins on behavior. `CLAUDE.md`'s invariants win over both.

## Decided by Josh

- Field Book look: ruled rows, red double line at the left margin, slab headings. Plain text tabs across the top with an
  orange underline. No heavy selected tabs, no drawing-set frames, no tape or ribbons.
- Timeline: month strip only. It must still scroll to zoom out as far as today's.
- Tasks have **no deadlines**. No "overdue", no due-date grouping. Grouped **by project by default**.
- **The project number is the prominent item**, not the name. The number is always there; the name often isn't.
- Reader: a vertical pages panel at the left, not a horizontal strip.
- Reader: a **focus mode** that reads like a book, two pages at once. The transcript, other pages and details can be added;
  one page only is an option.
- Editor: as much canvas as possible, left panel collapsible.
- Library home: stays close to the current layout.

## Rules for every slice

1. **Look and layout only.** No change to the PageDoc format, sidecars, save, merge, transcription, pen or MCP code. If a
   slice seems to need one, stop and say so in its report.
2. **Nothing is lost.** Every action a screen has in 4.14 is still reachable. If its place moves, the report says where.
3. Keep stores, props and event names. Move markup and styles; don't rewrite working logic. Business logic stays in
   `src/lib/` with tests.
4. Colors and fonts come only from the tokens below. No new hex values in components.
5. Text contrast at least 4.5:1. Visible keyboard focus. Motion off under `prefers-reduced-motion`.
6. Words follow the app's one vocabulary (CLAUDE.md, Conventions). Task states are TODO, DONE, WAITING, CANCELLED only.
7. `npm test` passes. Tests change only where a label or structure changed on purpose.
8. No version bump. Don't edit `CLAUDE.md`, `CHANGELOG.md` or `ARCHITECTURE.md`: several slices would collide. Each slice
   writes `docs/style-refresh/reports/<slice>.md`, with what changed, what moved where, anything left out, and a short check
   list for Josh.
9. Never use or commit real handwriting, real project names, or Neo page images. No print dialogs or print jobs.

## Running the test build safely

The installed app allows one copy at a time, and two copies on one profile would share settings and the MCP endpoint file.
So the test build gets its own profile:

- `SMARTPEN_PROFILE=<name>` makes `electron/main.cjs` call `app.setPath('userData', …)` with a sibling folder
  (`<default userData>-<name>`) **before** the single-instance lock and anything that reads `userData`. Unset = exactly
  today's behavior. Letters, digits and `-` only. The window title ends with the profile name.
- `npm run dev:fieldbook` sets it to `fieldbook` and starts the dev build, on its own port so it can run beside another.
- A fresh profile has no data folder, so nothing is opened until Josh picks one.
- **Use a copy of the data folder for the test.** The save code is unchanged, but a test build shouldn't be the first
  thing to write to real notes. Josh makes the copy; no session opens, copies or writes his data folder.
- "Allow Claude to edit transcripts" stays off in the test profile.
- Only one app can hold the pen at a time, so disconnect it in the installed app first.

Sessions check their work against a made-up data folder in a temp directory, built by a small script
(`scripts/make-demo-data.mjs`, slice 1): about 3 notebooks, 40 pages, two years of dates, tasks in all four states,
a few project numbers (one with no name), PRELIMINARY, a person, sketches, a rotated page and an untranscribed one.

## Tokens

One file, `src/styles/theme.css`, imported once. Light theme only for this test. Names describe the job, not the color, so
a dark theme can follow.

| Token | Value | For |
|---|---|---|
| `--page` | `#F7FAF7` | the one flat background |
| `--paper` | `#FFFFFF` | sheets, canvas, menus, dialogs |
| `--desk` | `#DCE5E1` | behind pages in focus mode |
| `--rule` | `#C3D5E0` | ruled lines, borders |
| `--text` / `--text-soft` | `#1E2A2E` / `#4F5E59` | text |
| `--link` | `#1F5C8C` | links, main buttons, bars in range |
| `--bar` | `#8FA5B0` | strip bars out of range |
| `--select` | `#E4EDF3` | selected and "on" fill |
| `--cover` | `#DB5C17` | tab underline, today, current page, window edge |
| `--attention` | `#B3430B` | PRELIMINARY, to relink, not saved |
| `--margin` | `#B8382F` | the red double line, nothing else |
| `--ink` | `#1A1A2E` | strokes |

Success, error and destructive tokens are added by slice 1 and checked for contrast. Ink role colors and highlighter
colors that carry meaning keep their hues.

**Bridge.** The 19 variables in `App.svelte` become aliases of these, so the dark shell turns light in one step. Then the
repeated hard-coded hexes in components (about 1,300, listed in `current-look.md`) are replaced by token. Rare one-offs may
stay if they still read correctly; list them in the report.

**Type.** Zilla Slab 600/700 for headings, day numbers and tabs; Public Sans for everything else; Overpass Mono for project
numbers, page numbers and times. Bundled with the app as local files with their licenses (it must work offline), never
from a web address. Nothing under 12 px.

**Shape.** Flat. Rules instead of cards. Radius 3 px on buttons, 0 on panes. Shadow only on menus, dialogs and the open
pages in focus mode. Emoji and text glyphs used as icons become inline SVG where a slice touches them.

## Slice 1: foundation

Everything else is built on this, so it lands first and alone.

- Test profile, `npm run dev:fieldbook`, demo data script.
- `theme.css`, fonts, the bridge and the color pass over all components, dialogs and menus included.
- Header: Back / Forward, then Library · Timeline · Editor · Tasks as text tabs, then search, unsaved page, print list, pen,
  settings. Orange edge at the left of the window. Tasks is a tab like the others; it keeps its open count and today's
  routing. Its shortcut list is unchanged.
- Left panel frame: flat, with the rail and fold behavior it has now.
- **The shared project chip.** `tags/TagChip.svelte` for a project: the number in mono bold inside a solid outline.
  PRELIMINARY: same shape, dashed, in `--attention`. A `size="heading"` version for group heads, at 23 px. People and
  topics: plain text with a light outline or tint, quieter than a number. The name is never inside the chip.
- Shared bits the screens use: `MarginPage` (the red line at 156 px and the column left of it), text tabs, segmented
  control, text button, solid button.

Done when every screen and dialog is readable and consistent in the new colors with its old layout, with no dark text on
dark or light on light anywhere.

## Slice 2: Timeline

Owns `viewer/Timeline*`, `viewer/Feed*`, `viewer/ActivityStrip`, `StripScroll`, `RangeMenu`, `PointedHere*`, `LiveInk*`,
`dates/*`, `lib/timeline-range.js`.

- The strip moves to the top of the page as in `R3Timeline`: 80 px tall, month name with arrows left of the red line,
  Month / Year / All, range and Filter at the right.
- **Keeps all of today's behavior**: wheel zoom held at the pointer's month, 14 days to all ink, sideways scroll and the bar
  under it, drag to pick, drag the range or its edges, arrow keys, the marker for the day at the top of the feed. Reuse
  `lib/timeline-range.js`; don't write a second set of zoom rules.
- While a day has room (about 19 px or more), each day shows its weekday letter, a bar and its number. Below that, bars get
  the height and labels thin out to weeks, months, then years. Today gets an orange underline.
- Month / Year / All set the view only, not the range. The feed still follows the range.
- Days: big slab number left of the red line, weekday heading at its right, times under the number. Each sitting has its
  title or page name, page number, project chip and people on one line, then transcript lines beside the ink.
- The sitting's text comes from what the feed already has. No page reads are added. If a page isn't transcribed, show
  Transcribe or Open in Editor, whichever works today.
- "Pointed here" becomes "Points to today" (or the day's date) in the right column, with its switch kept.
- The Days panel goes. The strip and feed cover its jump list. Its page chips are already on each sitting. Its filter line
  becomes the filter chips under the strip.
- The live pen window keeps its rules exactly (CLAUDE.md, "Live pen window"). Restyle only.

## Slice 3: Tasks

Owns `tasks/*`, `library-nav/TaskGroupNav`, and a new `tasks/TaskDateStrip.svelte`. May read `lib/timeline-range.js` but not
change it.

- Grouped by project by default, as now. **Group head: the count, then the number at heading size, then the name in 15 px
  text if the project has one, then "4 TODO, 1 WAITING", then Open project.** No name shows nothing in its place, not a
  blank or a prompt.
- Order of groups as now. PRELIMINARY after the numbers with Assign a project; No project number last.
- Rows: task box left of the red line; text; the line it sits under; date written; page. WAITING in words after the text.
  The ⋯ menu stays, shown on hover and on keyboard focus.
- Strip: open tasks by the **day they were written**. Filled = TODO, outlined = WAITING. Oldest open ones must be easy to
  spot. Month / Year / All. Clicking a day shows only its tasks, with a chip to clear it. Counts follow the other filters.
- A date written inside a task ("by Fri") may still show as it does now, as the date it points to. It is never called due
  or overdue, and never colored as late.
- Group by, Sort, search, state chips, the notebook type notice and Undo all stay.
- The Task groups panel goes; its jump list moves into the Group by menu or a short row under it.

## Slice 4: Reader and focus mode

Owns `viewer/BookViewer`, `ReaderSpread`, `PageSpreadView`, `PageHeader`, `SpreadToolbar`, `Transcript*`, `tags/ReaderTags*`,
`layout/PaneToolbar`, `layout/ViewMenu`, `saved-pages/LibraryContents`, `lib/viewer/page-reader.js`, `lib/shortcuts.js`.
May add to `App.svelte` only what focus mode needs.

**Pages panel** (replaces the tree while a notebook is open): one row per page, newest first, with page number, title (its
first transcript line), day written, project number, open task and sketch counts, and whether it is transcribed or to
relink. Built from scan records only, no page reads; long notebooks stay quick. Notebook switcher and Go to page on top.

**Focus mode**

- Opens from a Focus button in the reader and with `F`. `Esc` or Leave focus returns to the same page and view. A menu or
  dialog that is open takes `Esc` first. Each launch starts out of focus mode.
- Fills the app window. One 48 px bar: Leave focus, notebook, pages, then Pages `P`, Transcript `T`, Details `I`, One page `1`.
- **Two pages at once by default**, sharing a center line, as large as fits without scrolling. The pages shrink to make room
  for what is added; they are never covered.
- Pages: thumbnails by twos at the left. Transcript: a column at the right with both pages' lines. Details: project, people,
  dates, tags. They can be on together. The choice is remembered on this computer.
- ← → and the side arrows turn two pages, or one in One page. A short fade, no page-curl.
- Which pages pair up is the same as today's spread. A notebook that ends on a left page shows a blank right one.
- Reuses the reader's own pages: task ticks, hover a line to light its ink, sketches, date marks, rotation and zoom all work.
  Editing a transcript asks about unsaved changes the same way.
- The keys stand down while typing and under dialogs, and go in the `?` sheet.

## Wave 2

Josh used wave 1 and likes it (2026-12-17). Slices 5 and 6 run side by side, each on its own branch cut from
`claude/field-book`. "Rules for every slice" above still hold.

### Slice 5: Editor

Mockups `R3Editor.html` (closed) and `R3EditorOpen.html` (open). The canvas gets as much room as possible, to manage many
imported sheets at once.

- Left panel closed by default, as a narrow rail with three icons (On canvas, Transcripts, Review); a click opens that tab.
  Open or closed is remembered, apart from the other screens' panel. Its dragged width still works (`ui/Resizer.svelte`).
- One row of tools on top. View controls (zoom, fit, pages, layout) in one thin bar at the bottom.
- `StrokeCanvas.svelte`'s drawing, mouse and repaint code isn't touched; only the markup around it moves.
- Every action, shortcut and menu item of today's Editor is still there. Tab ids keep their names.
- Opening or closing the panel keeps the same ink in view and doesn't mark anything unsaved.

Owns: `src/components/canvas/`, `header/ActionBar.svelte`, `layout/LeftPanel.svelte` and `lib/left-panel.js` (Editor cases
only), the panel tabs the Editor uses.

### Slice 6: Library home and tag pages

Mockup `R3Library.html`, but **closer to today's layout than the mockup**: Josh said the mockup "isn't quite there" and
asked to lean on the current one and improve it.

- Library home: today's sections stay, in today's order unless moving one clearly helps. Better hierarchy, ruled rows,
  covers and cards that say what's in a notebook at a glance, less empty space.
- Tag pages: the same treatment. On a project's page the number leads, at heading size, as in Tasks.
- The notebook grid and Contents, where they still look like 4.14.

Owns: `src/components/books/`, `tags/` (pages, sidebar), the Library home in `viewer/`. Not the reader, focus mode or
`TaskRow`.

### Built in the parent session

- Tasks: days waiting on WAITING tasks, sort by day written. Owns `src/components/tasks/`, `lib/tasks.js`.
- Softer theme. Owns `src/styles/theme.css`. Slices use its tokens only, and don't assume `--paper` is white or that text
  on a filled button is `--paper` colored by accident.
- Settings and dialogs in detail, a Wall view and Tasks in ink are not agreed yet.

After both: one test build, then a performance review of heavy pages (Library, tags).

## Order and branches

1. `claude/field-book`: this spec.
2. Slice 1 from that branch, alone. Reviewed before anything is built on it.
3. Slices 2, 3 and 4 from slice 1's branch, side by side. They own different files. A change needed in another slice's file
   goes in the report, not the code.
4. One test build with all four, made after Josh agrees to combine the branches. `main` isn't touched until he says so.

## Open, with what we'll do unless Josh says otherwise

- Left or right for odd pages in focus mode: same pairs as today.
- Newest or oldest page first in the pages panel: newest first.
- The test is light only.
