# Slice 2: Timeline

Branch `claude/field-book-timeline-3d9f00`, from slice 1. Spec: [FIELD-BOOK-SPEC.md](../FIELD-BOOK-SPEC.md), mockups
`R3Timeline.html` and `R3Strip.html`. Look and layout only: no change to the PageDoc format, sidecars, save, merge,
transcription, pen or MCP code, and no new page reads in the feed.

## What changed

1. **Frame.** The left panel and its toolbar are gone on the Timeline and Tasks, which use the full width. The panel
   comes back there only while Search is open (Ctrl Shift F, or "See all" in the search box) and goes when it closes.
   The rule is `lib/left-panel.js` `frameFor()`.
2. **Date strip.** Full width, 80 px, across the red margin line: weekday, bar and number for each day when there is room,
   weeks and months when zoomed out. Month / Year / All and the arrows beside the month change the view, never the range.
   The wheel zooms from under a month out to all ink; drag picks, moves or resizes the range as before.
3. **Head.** One row with the strip (month, strip, Month / Year / All, range, Filter), one under it (tally, Today, Points
   to today, View, Load into Editor), then filter chips and notes when there are any.
4. **Feed.** The day's number is left of the red line, its weekday on the right, sitting times under the number. Each
   sitting has its first line as the heading, the page, the project number and name, then its text beside its ink.
   `lib/viewer/feed-lines.js` picks the lines from the page the feed already holds.
5. **Points to today** (was "Pointed here"): a column of ruled rows at the right, or one line under the day heading
   when the switch is off or the window is narrow.
6. Empty days, gaps, the foot, the loading and error states and the live pen window have the same look.

## The Days panel: where each thing went

| It did | Now |
|---|---|
| List the days in the range, click to jump | Click a day on the strip inside the range. A day with no ink goes to the nearest day shown |
| Mark the day in view | The small blue arrow at the top of the strip |
| Strokes and pages of each day | Tooltip on the strip; pages in the day's heading, strokes in its tooltip |
| Page chips that open the page | The page name beside each sitting's heading |
| Tint on a page only partly written that day | The grey ink and its note on the strip of ink |
| Count and range line | The tally under the strip, and the range button |
| "Filtered" line with Clear | The chips under the head, with Clear filters |
| No folder, loading, error with Retry | The feed's own messages |
| Refresh the dates on each visit | The feed already did this too |

## What moved or looks different

| Was | Now |
|---|---|
| Newest / Oldest button in the head | View ▾ |
| Open page button on each card | The page name in the sitting's heading |
| The card's ⋯ and the page's ⋯ | One ⋯ per page; with several pages the sitting's actions sit under their own heading |
| Load day into Editor in the day's ⋯ | A link in the day's heading |
| "Sitting · time · length · strokes" | Times in the margin; length, strokes and what a sitting is in the tooltip |
| Line with dots, and "2 h later" between sittings | Gone: the times in the margin show it |
| The strip zoomed out when scrolling grew the range | In Month view the strip turns to the month at the top of the feed. Other views still keep the range in sight |

## Where the sitting's text comes from

- A page whose lines are linked to ink: only the lines written in that sitting. A line with no ink goes with the one above.
- A page whose links can't be trusted, written in several sittings: the whole page's text, a note that says so, and Relink….
- A page with text that leaves this ink out: "Not in the text yet".
- Not transcribed: "Not transcribed yet" and Open in Editor. Nothing on the Timeline can transcribe a saved page today, so
  there is no Transcribe button as in the mockup.
- Under a tag filter, lines with no ink are left out, since nothing says they are in the tag's block.

## Left out

- The mockup's suggested project number ("Suggested. Add it?") on a sitting: the Timeline has no such feature today.
- Ticking tasks in the feed: the boxes are read-only, as in the mockup's brief. The Tasks view and the reader tick them.
- Times follow Windows (9:16 AM), not the mockup's 24-hour clock.

## Checked

- `npm test`: 183 files, all tests pass. `vite build` (the first half of the installer build) passes.
- A reviewer read the whole diff for lost behavior. It found three things, all fixed: a tag page's Blocks as ink showed
  "Not transcribed yet" (it shares `FeedPart`), the strip could lag a month behind the feed, and ink added after a
  transcript was called untranscribed.
- In the running app with invented data, at 1440 and 1200 px: strip at month, year and all, an empty day, a tag filter,
  the points column, Tasks, search open on the Timeline. Real wheel zoom, drag to pick, move and resize, arrow key,
  scrolling until the range grows, Back to a sitting (outlined), whole page, Open in Editor.
- Two sittings on one page, one sitting over two pages and an untrusted page were made by editing the demo copy.
- The live pen window was checked with made-up strokes put in memory, not with a pen.

## Not checked

- A real pen, MyScript (no keys in the test profile), and printed Neo paper behind the ink.
- A data folder the size of the real one. The demo has 40 pages over two years.

## For the other slices

- **Slice 3:** the Task groups list in the left panel can't be reached any more, since the panel is gone on Tasks. Its jump
  list must be in the Tasks view before this is merged to anything Josh uses (the spec already gives it to slice 3).
- **Tag pages:** `tags/TagBlockInk.svelte` passes `FeedPart` no `page.doc`, which keeps it ink only, with no margin.
- **Slice 4 / `lib/shortcuts.js`:** list Ctrl Shift F as "Open Search" for the whole app; it works outside the Editor too.
- **Slice 4 / `layout/ViewMenu`:** the Timeline's head restyles its button from outside (`:global`). A `TextButton` trigger
  there would remove that.
- **`viewer/OverflowMenu`:** fine as it is; `quiet` is used throughout the feed.
- **Cleanup:** `panelTab` in `stores/ui.js` is now used only by tests.
- **Docs at the end:** CLAUDE.md and ARCHITECTURE.md still describe the Days tab, the feed's rail and "Pointed here".

## Check list for Josh

1. Scroll the wheel over the strip: out to all your ink, back in to single days. Is it as quick as before?
2. Scroll the feed back two or three months in Month view. The strip should turn month by month.
3. Drag a range, move it, pull an edge. Click a day in it: the feed jumps there.
4. Pick a busy day. Do the lines beside the ink belong to that sitting?
5. Turn Points to today on and off; click a row.
6. Filter by a project, then Clear filters.
7. Connect the pen on the Timeline and write: the window shows at the end of today.
8. Click a page name, then Back: you return to the same sitting, outlined.
