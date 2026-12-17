# Slice 3: Tasks

Branch `claude/field-book-tasks-ffc1fd`, from slice 1 (`6660749`). Spec: [FIELD-BOOK-SPEC.md](../FIELD-BOOK-SPEC.md), "Slice 3".
No change to the PageDoc format, sidecars, the scan, save, merge, transcription, pen or MCP code. A tick still goes
through `changeTask()` and writes one line.

## What changed

1. **Group heads lead with the number.** Count left of the red line, the number at heading size, the name in 15 px text
   only when the project has one, then "4 TODO, 1 WAITING", then Open project. PRELIMINARY says Assign a project. Tasks
   without a number come last, under "No project number". The order of groups is unchanged.
2. **A strip of open tasks by the day they were written** (`tasks/TaskDateStrip.svelte`, `lib/task-strip.js`). Filled =
   TODO, outlined = WAITING.
   - Click a day to see only its tasks; click it again, or the "Written Dec 14" chip, for every day.
   - Month, Year and All, each ending today. The wheel zooms and scrolls sideways as on the Timeline strip. When days get too narrow to click
     they become weeks, then months. Checked with five years and 307 open tasks.
   - The oldest open task is always named at the left; a click shows it. It is also marked on the strip when in view.
   - "7 earlier" and "3 later" count open tasks outside the days shown and go to them, skipping empty months.
   - It follows the state chips, the search and the notebook type filter.
3. **Rows are ruled lines**: box left of the red line, text, the line it sits under, day written, page. WAITING is a word
   after the text. The ⋯ menu shows on hover and on keyboard focus.
4. **"Overdue" is gone**, here and on tag pages. A date written in a task still shows as the date it points to
   ("Fri Dec 18"); its tooltip says "Date in the task".
5. The strip, controls and jump row stay in place; only the groups scroll.

## What moved or reads differently

| Was | Now |
|---|---|
| Task groups list in the left panel | A row under the controls, with "All 51" when it doesn't fit one line. The panel's list still works until slice 2 hides it |
| Click a group's tag to open its page | Same, plus Open project / Assign a project / Open person at the right |
| Sort: Date written, When | Sort: Newest first, Date in the task |
| Group by: Project tag | Group by: Project |
| "No project tag" | "No project number" |
| Search hint "… or person:tom" in the box | In the box's tooltip |

## One change in what is shown: the day a task was written

On a page written over several days, a task used to show the page's whole span ("Dec 1 – Dec 4") and to count as written
on the first day. The strip would then have put a task written today on last week. Tasks now use their own line's day,
which the capture-date index already holds. This also affects Date written groups, the order within a group, the search
by date, tag page Tasks panels and the Library card. Pages whose ink isn't reliably linked keep the old span and count on their
first day. Nothing is stored, and no page is read for it. It is one call in `stores/tasks.js` (`withWrittenDays`).

`lib/tasks.js` gained `stateCountText()` and new labels for the Group by and Sort options; no existing function returns
anything different. `stores/tasks.js` gained `taskDays` and `foundTaskRows` and keeps all its exports.

## Checked

`npm test`: 182 files, 3,273 tests pass. `npm run build` passes.

In the running app (built version, own profile, invented data), panel collapsed, at 1440 and 1200 px: grouped by project (named,
unnamed, PRELIMINARY, no number), one day picked, Month / Year / All, a search with no results and a tag page's Tasks panel. At
1440 px: grouped by date, person and notebook. Also a tick
and its Undo, the ⋯ menu on hover and focus, and the wheel and arrow keys on the strip. A reviewer read the diff and found no lost
action; its six findings about the strip are fixed.

## Not checked

- Real notes, and the notebook type notice: the demo notebooks have no types. Its logic is unchanged; only its look is new.
- The layout with slice 2's panel and "Library › Tasks" line hidden.

## For other slices

- **Slice 2:** the Tasks view needs neither the left panel nor the crumb line. Once both are hidden, `TaskGroupNav` in
  `LibraryNav.svelte` has no use without `row`.
- **Slice 2:** this strip imports `stripLayout`, `stripLabels`, `clampView`, `panView`, `rebaseView`, `zoomView`, `stripExtent`,
  `dayOffset` and `STRIP_MIN_COLUMN_PX` from `lib/timeline-range.js`. If `stripLayout` picks days, weeks or months by another
  rule after the merge, run `task-strip.test.js`.
- **After the merge:** `isOverdue()` in `lib/date-refs.js` is no longer used by the app, only by its test. It can go.

## Check list for Josh

1. Open Tasks. Can you tell what each project needs from the number and the counts?
2. Click "oldest …" at the left of the strip, then clear the chip. Is the oldest task still real work?
3. Press Year, then All. Are the old open tasks easy to see?
4. Click a day, tick a task, then Undo.
5. Find a page you wrote over two days. Does each task show the day you wrote it?
6. Open a project from its heading. Its Tasks panel should say nothing about overdue.
