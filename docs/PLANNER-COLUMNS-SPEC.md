# Planner pages: transcripts in columns — spec

Status: **pages, dates and the Timeline's Planner column built 2027-01-01 (v5.3.0); transcripts in columns and events
still a draft (2026-12-28).** Mockup: [PLANNER-MOCKUP.html](PLANNER-MOCKUP.html). The planner is NCode book **3346**. Every
page's dates: [PLANNER-2027-PAGES.md](PLANNER-2027-PAGES.md).

## Pages and dates (built)

Josh traced the printed lines of pages 8, 9, 34 and 35. **Neo has no file for book 3346** (404 for both the layout and the
images on 2027-01-01; of 3300 to 3380 none exists), so the boxes come from the traces, not from `layout.json` as planned
below, and the background is drawn.

- **The rule** is `src/lib/planner.js`, the record per notebook `pages/_planners.json` (year, first week page and its
  Monday, first month page and its month, first month column), set in Settings → Notebooks. Nothing about a year is in code.
- **Checked against Neo's 2026 Pro file**: with its year, all 4,477 dated boxes get the right day and hour.
  The boxes are the 2027 ones moved by about 2.3 units.
- **Boxes** (Ncode units): week columns at x 5.45, 24.85, 44.0, 63.05 (left page) and 5.3, 24.75, 44.15, 63.1 (right); rows
  of 2.953 from y 19.1: All Day 2 rows, 08 to 21, Memo to 87.5. Saturday: All Day 6 rows, Memo 5; then Sunday's printed
  heading, All Day 6 rows, Memo. Month columns at x 5.2, 19.78, 34.22, 48.65, 63.05, y 16.7 to 88.5 shared by the month's
  four, five or six weeks. To Do (right page, top) belongs to no day.
- **Confirmed by Josh (2027-01-01)**: P8 is December 2026. Month columns start on **Sunday**; week pages start on **Monday**, with Saturday
  over Sunday in the far right column.
- **No double listing**: while the columns show, the Timeline's list leaves the planner's week pages out (View ▾ → Planner pages in the
  list brings them back). Month and notes pages stay listed: no column shows them. A click on a column opens its page in the Library.
- A stroke is a day's when 60 % of its points are in the day's box. Ink that only retraces a printed line is left out.
- **Marks, as Josh uses them (2027-01-01; replaces P6's "no time split")**: a `|` before an entry means it starts at **half past** its
  row's hour; an arrow down shows how long it continues. Traced examples: `|` is one row high (2.9 to 3.0 units) and under 0.5 wide;
  arrows are 1 to 4 rows long with the head as part of the stroke or drawn after it. Nothing reads them yet.

## Goal

A weekly planner page holds three days side by side. Read each day as its own column, show the transcript as three
narrow columns with the hours lined up, and offer the hour entries as calendar events. Dotted pages in the same
notebook transcribe exactly as they do now.

## Decisions (Josh, 2026-12-28)

| | Decision |
|---|---|
| P1 | The layout is chosen **per page**, never per notebook. |
| P2 | Weekly pages transcribe and display in **three columns**. |
| P3 | Display: **hours lined up** across the days. Hours empty on all three days are hidden. |
| P4 | Hour-slot text is shorthand for an event (often only a name or project), **not notes or tasks**. |
| P5 | Memo text is normal notes and may contain tasks. |
| P6 | (Replaced 2027-01-01: `\|` means half past, see above.) `\|` between items stays in the text. **No automatic time split.** It is drawn the full height of the box. |
| P7 | A vertical line down through several hours means the event continues through them. |
| P8 | The planner is both a plan and a record of the day. |
| P9 | Events should reach Outlook, by export or by Claude through the MCP. |

Proposed, not yet confirmed: see "Open questions".

## Why it fails today

- `transcribeCanvas()` sends a page's ink as one batch, so MyScript may read across the days.
- `strokesIntersectingLine()` (`lib/storage/line-match.js`) matches by **Y alone**. Two days' 10:00 entries share a Y
  range, so they compete for the same strokes even when the text is right.
- `parseMyScriptResponse()` clusters indents over the whole page, so Tuesday's lines read as children of Monday's, and
  `lib/tag-scope.js` would then put them in Monday's block.
- `mergeTranscript()` appends new lines at the end, so a Monday note written on Thursday would follow Wednesday.

## What Neo's file gives us (2026 Pro)

192 pages, one frame, no rotation: the current importer's checks pass. `<symbol>` rectangles are in the same 72-dpi
points as the page frame; `page` is 0-based, so Ncode page = `page` + 1.

| Ncode pages | Kind | Rectangles |
|---|---|---|
| 8–33 | Month | `ms_YYYYMMDD`, one per day |
| 34–139 | Week | `ws_YYYYMMDD` (All Day), `ws_YYYYMMDDHH` for 08–21 |
| 140–191 | No dated boxes, probably the dotted pages | none |

- Left week pages hold Mon, Tue, Wed. Right pages hold Thu, Fri and a third column with Sat above Sun.
- A weekday column is about 19 Ncode wide (45 mm); an hour row is about 3 Ncode (7 mm).
- **Not in the file:** Memo, To Do and the project grid. Sat and Sun have only an All Day box.
- Editions differ (Josh's screenshots start months on Monday, the 2026 Pro on Sunday). **Read the layout from the
  book's own file; never hardcode it.** No 2027 planner was found in book numbers 3200–3235 on 2026-12-28.

## Design

### Layout data

- `scripts/fetch-neo-backgrounds.mjs` also writes `layout.json` beside `manifest.json`: per page, its kind, column
  ranges and dated boxes in Ncode. Keyed by NCode book, like the backgrounds (a volume shares its paper).
- Memo and To Do areas come from a small hand-written template per page kind: Memo is the column below its last hour.
- Corrections made in Page layout (mockup 3) go to a sidecar, `pages/_layouts.json`, written through main under a lock
  like the other sidecars. They win over `layout.json`. Never in a PageDoc.
- No layout for a page = today's behavior, unchanged. A page with a rotation set ignores its layout.

### Splitting and matching: stack the columns

Before sending, a **copy** of the ink is moved so the columns sit one below another, each column's left edge at the
same x. This extends the turned copy already made for rotated pages. Stored points never change.

- Each column then has its own Y range, so the one-origin, Y-only matching in the save, the save dialog, the Edit
  dialog and Relink stays correct. The change goes in `strokesInTranscriptionFrame()` and its canvas counterpart; every
  caller must pass the same assignment.
- One MyScript request per page. **Fallback** if a tall page reads badly: one request per column (about 3), results
  placed in the same stacked frame.
- A stroke belongs to the column holding most of it. **Run-over:** a word past the edge stays with the line it started
  on, when the gap to the word before it is small and it follows it in time. Thresholds to be set on real pages.
- The run records each sent stroke's column, and the save uses that record. It never works the columns out again: the
  run-over rule depends on which other strokes were present.
- For "same text, same place", a saved line's ink is placed by the line's own column.
- Indents restart in each column, and its first line is level 0.

### Vertical strokes

Found by shape before sending, because MyScript may read them as `l`, `I` or `1`: nearly straight, very narrow, at
least about 80% of a row high.

- **Within one row:** the `|` divider. Held back, then put into the text between the words on either side, by x.
- **Across rows:** a continuing event. Held back, and sets the end hour of the entry it starts under.
- Both are linked to their line on save. Left unlinked, they would be sent again by the next Transcribe.

### What a line stores

One optional field, additive (`PAGE_DOC_VERSION` stays 2.0):

```jsonc
"cell": { "col": 0, "area": "slot", "day": "2027-01-04", "hour": 14, "to": 17 }
// area: "slot" | "allday" | "memo" | "todo"; hour and to only on a slot, to only when a line continues it
```

- Copied with a `cellField()` helper wherever `markerField()` / `kindFields()` are used today: `lib/editor-lines.js`,
  `lib/viewer/save-transcript.js`, `lib/viewer/transcript-draft.js`. Also to check: the save's merge, Reset,
  Relink, and `lib/mcp-edits.js` (`LINE_FIELDS`).
- New lines on a laid-out page go in by column, then area, then hour, then y. **This is an exception to "new lines are
  appended at the end"**, for pages with a layout only. Existing lines keep their order.
- `slot` and `allday` lines are never tasks: `parseTaskMarker()` is skipped, and both task summary builders skip them
  (`lib/tasks.js`, `electron/task-summary.cjs`; change both).
- `transcriptionText` keeps one row per line. An older build shows the lines as a plain list.

### Display and editing

- Reader: `TranscriptLines` gets a column layout when lines have a `cell`: a row per hour shared by the three days, then
  Memo. A continued hour shows a bar. Below a width to be set, one day at a time with a Mon / Tue / Wed switch.
- Edit: three lists. Merge, split, indent and Enter stay inside a column. Move to another day changes `cell`.
- Hover from line to ink works as now, through `lineId`.
- Copy as markdown and `get_transcript` print a heading per day and the hour before each entry.

### Events

- Derived from `slot` and `allday` lines, never stored separately. End = `to`, else one hour.
- **Planned or recorded:** the line's earliest linked stroke against the slot's start. Written before = planned, else
  recorded. No linked ink = unknown, and never suggested.
- MCP: a read-only `list_events` (from, to, planned) returning date, start, end, text, project numbers and written time.
  Claude compares with Outlook and asks before adding anything. **First route**, since it can see what is already there.
- `.ics` export from the app: later, if still wanted. It can't check for duplicates.

## Order of work

0. **MyScript check, before the rest.** Arrange existing ink into three stacked columns, send it as one tall page and
   as three requests, and compare the text. Decides stacked or per column. Needs a few requests.
1. Layout import, column assignment, stacking, matching, `cell`, insertion order. Weekly pages only.
2. Reader and editing in columns.
3. Vertical strokes: `|` and continued hours.
4. `list_events`.
5. Page layout dialog. Earlier if the planner's file turns out to have no boxes.
6. Later: month pages (one cell per day), project pages (Title and To Do only; the grid stays ink), `.ics`.

## When the planner arrives

1. Write a few words on a left week page, a right week page, a month, a project page and a dotted page. The pages show
   the section, owner and book number.
2. Fetch the backgrounds with that number. Check that the file has `ws_` / `ms_` boxes and that they line up with the ink.
3. On a week page also write: the same hour on all three days, a word past a column edge, a `|`, a line through three
   hours, and a ☐ in Memo.

## Tests

- Three columns with entries at identical Y: every stroke links to its own day's line, through save, save dialog, Edit
  and Relink.
- A page with no layout gives the same result as before, field for field.
- A second batch lands under its own day; the same word at the same hour on two days is kept twice.
- `cell` survives Library Edit, the Edit dialog, merge, split, Reset, Relink and `edit_transcript`.
- `TODO` in a slot makes no task; ☐ in Memo does. Both summary builders agree.
- `|` and a continued line are not re-sent after a save.

## Open questions

1. To Do box: is every line a task? Suggested yes: the printed checkbox is not ink.
2. "Tomorrow" in Tuesday's Memo: Wednesday, or the day after it was written? Suggested Wednesday. Today
   `lib/date-refs.js` always counts from the day written.
3. ~~Should planned events also show on their own day in the Timeline?~~ Yes: the Planner column (built).

## Risks

- MyScript may read a tall stacked page worse, or carry language context from one day into the next (step 0).
- The run-over rule can pull a neighbor's word across. The Edit view's Move is the fix by hand.
- An entry added to an hour that is already saved becomes a second line in that hour, not part of the first.
