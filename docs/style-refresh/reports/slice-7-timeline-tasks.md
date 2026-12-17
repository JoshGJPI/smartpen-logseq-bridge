# Slice 7: tasks on the Timeline

Branch `claude/field-book-timeline-tasks-6b683a`, from `claude/field-book` (`3dd64eb`). No change to the PageDoc format,
sidecars, scan, save, transcription, pen or MCP code. Every change goes through `changeTask()` and writes one line.

## What changed

1. **Open tasks on an entry.** "3 open" beside the page's name is now a button. It opens the tasks under the heading:
   box, project number, text, WAITING with its days, the date in the task, people, and the ⋯ menu on hover or focus.
   - One click on the box: TODO or WAITING to DONE, and back to TODO. Undo (the toast or Ctrl Z) puts WAITING back.
   - A completed task stays, struck through, until the list is closed. With none left it says "None open".
   - The text opens the page with the line marked. Back returns to the entry with its list still open.
   - The Transcript column's boxes follow the ticks. They are still not clickable.
2. **Points to today.** The boxes work, on any line of the note, and the click stays there. The rest of the row still goes
   to the day it was written. "+2 more lines" is now a button, since a task could hide behind it. DONE is struck through.
3. **Today** is above the month and year at the left.
4. **Oat** is the color when none was chosen. White is saved by name, so a chosen White stays. The window also opens in
   Oat instead of flashing white.

The entry's list also appears on a project page's Blocks as ink, which shares the component.

Code: `lib/feed-tasks.js`, `stores/feed-tasks.js`, `viewer/FeedTasks.svelte`, an `entry` form of `TaskRow`.
`recordOpenTasks()` had no use left and is gone.

## Checked

`npm test` and `npm run build` pass. In the built app with made-up notes:

- 1500 px: tick, untick, WAITING to DONE, CANCELLED, WAITING and Not a task from the menu, Undo and Ctrl Z, each compared with the file.
  The "open" counts and the Tasks badge followed, and `lastTranscribed` never changed.
- The feed did not move on opening or ticking, at the top and deep in a feed grown by scrolling.
- A page missing from the disk: the task goes back to TODO and the message says why, with Retry.
- Tab and Space; Back to the entry; White at 1200 px with the transcript; Kraft, Grey and Stone by screenshot.

## Not checked

- Real notes, a pen, a large data folder.
- The refusal on a page with an unsaved transcript draft: covered by a test, not seen in the app. The boxes are then off and
  the list says why.

## For Josh to decide

1. **A page written in two sittings shows the same tasks in both.** The count was always the whole page's, and the list
   matches it. It could count only the sitting's own lines where they are linked to the ink; other pages would stay as now.
2. **Should the boxes in the Transcript column work too?** They are the last ones on the Timeline that only show the state.
3. With Points to today off, or in a narrow window, the list under the day has no boxes. Add them there?
