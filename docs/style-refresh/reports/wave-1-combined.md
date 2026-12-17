# Wave 1, combined test build

Branch `claude/field-book`: slices 1 to 4 merged, 2026-12-17. Not in `main`, not pushed, no version bump.

## Fixed while combining

- The Tasks strip gives its own column minimums to `lib/timeline-range.js`, which slice 2 had split into day and week ones.
- `Ctrl Shift F` leaves focus mode before it opens Search. It is listed under Everywhere in the `?` sheet.
- The left panel is 340 px beside reading (the Editor keeps 450 / 380) and says Pages while a notebook is open.

## Checked

All tests and the build. The built app with demo data at 1440 and 1200 px: Timeline (month, zoomed out by the wheel, points to
today), Tasks, a tick and its Undo, Library home, the reader, focus mode alone and with pages and transcript, Search from
focus mode, Ctrl 3 and Back from focus mode, the Editor when empty.

## Not checked

Real notes, a real pen (pen menu, live window, import), MyScript (transcribe, review, Relink results), printed page
backgrounds, a large data folder, printing.

## Later

- Editor and Library home layouts, tag pages, Settings in detail, dark theme (wave 2).
- `CLAUDE.md`, `ARCHITECTURE.md` and `CHANGELOG.md` still describe 4.14: update them before anything goes to `main`.
- Unused now: `isOverdue()`, `panelTab`, the panel form of `TaskGroupNav`.

## Round 2, after Josh's first test (2026-12-17)

- **Transcript switch** in the Timeline's head (`stores/feed-transcript.js`, off at first): each sitting's text beside its ink. Off, the ink is 820 px wide at most until dragged.
- **Sitting heading**: always the notebook and page. It was the sitting's first line when that was short (60 characters), unindented and not a task, else the notebook, so it changed from entry to entry. The first line now stays in the text. With the transcript off, a page without text says "Not transcribed".
- **One date control**: the strip's own title and arrows are gone. The range button picks a month, a year, days or a preset, and ‹ › step by what was picked (`lib/range-picker.js`). Month / Year / All stay: they zoom the strip only. Panning the strip is sideways scroll or the bar at its foot.
- **Month over the day numbers**, following the day at the top of the feed. The strip names the month on the 1st.
- **Draggable edges** (`ui/Resizer.svelte`, `stores/panel-widths.js`, limits in `lib/panel-widths.js`): the left panel (the Editor's apart from the rest), the Timeline's transcript, ink and Points to, the reader's transcript (beside or under the ink) and tags, focus mode's two columns. Double-click resets. Fixed on purpose: the margin column (the red line and header line up with it), the Tasks columns, dialogs.

## Round 3 (2026-12-17)

- **Background color** (Settings → Display): White, Grey, Stone, Oat, Kraft. One `:root[data-theme]` block each in
  `theme.css`, chosen in `stores/theme.js` (localStorage `smartpen-theme`), list in `lib/theme.js`. Ink and text stay dark
  on all. The Editor's canvas is see-through, so it shows its element's `--paper`; printed page images multiply onto it.
  `theme.test.js` checks contrast on every one.
- **Tasks**: text opens the page; days waiting (from the day written); Sort Oldest first; Group by One list. A task in no
  project's block no longer takes the page's first project tag (`pageProjectFallback`).
- To do when the Editor slice is in: the canvas's yellow page outline is faint on Kraft.
