# Slice 6: Library home and tag pages

Branch `claude/field-book-library-819c58`, from `2757451`. Spec: [FIELD-BOOK-SPEC.md](../FIELD-BOOK-SPEC.md), "Slice 6".
Look and layout only: no change to the PageDoc format, sidecars, the scan, save, merge, transcription, pen or MCP code.
Colors come only from the theme tokens, so a grey ground will carry through.

## What changed

1. **Library home** keeps today's order: Recently opened, Tasks, then the notebooks. The controls that sort and group the
   cards now sit on the cards instead of at the top of the page.
2. **Notebook cards** list up to four of the notebook's project numbers, with the name when there is one and how many
   pages. Under them: open tasks, sketches, percent transcribed and pages to relink.
3. **Recently opened** tiles lead with the page number and show the day and the first project number.
4. **Tasks on the home** shows the three newest open tasks as rows, with the four counts beside the heading.
5. **Tag cards and the tag list** show the project name and open tasks. The list is now ruled rows in two columns.
6. **A project's page** leads with the number at heading size, then its name. People, topics, PRELIMINARY and Untagged
   follow the same layout. Blocks put the page and day to the left of the text. On a wide window, Tasks and Blocks sit side by side.
7. **The Tags sidebar** shows numbers in bold, then the name, on ruled rows.
8. **The notebook page grid**, filter row, Select bar, Suggestions, Manage tags and the details form match.

Contents was already restyled in slice 4. I looked at it beside the new pages and left it alone.

## What moved or reads differently

| Was | Now |
|---|---|
| Group by Notebook / Tag, at the top of the home | Tabs "Notebooks" and "Tags", directly above the cards |
| Sort, notebook type, Cards / Pills, at the top | The line under those tabs |
| "Pills" | "List" (the stored setting is the same) |
| Suggestions, Manage tags, ⋯ at the top | Right end of the tabs' line |
| Tasks card: one button that opened Tasks | "All 61 tasks" opens it. Each row can be ticked or opened |
| Tag page: Merge into… and Print… in the heading line | Right end of the details line, under the sort |
| Tag page: "Job" as the heading | "Job, 9 pages in 3 notebooks" after the number |
| Tag page: the project's name under the heading | In the heading; still edited with Edit details… |
| "Aliases" in the details line | "Also written" (the form still says Aliases) |
| "no tags" on untagged page tiles | Left out |
| Round ticks in Select and Suggestions | Square ticks |

**New:** ticking a task from the home, and opening a project's page from a notebook card. Both use the existing task write
and the existing route. Nothing was removed.

**Fixed on the way:** in Select, the result line ("Added …") was blue on blue and couldn't be read, and the tick on a
selected page was dark on blue.

`lib/library-facts.js` is new: it counts each notebook's projects, open tasks and sketches, and each tag's open tasks, from records
already in memory.

## Checked

`npm test`: 189 files, 3,346 tests pass. `npm run build` passes.

In the running app (built version, own profile, 40 invented pages), at 1200 and 1500 px: the home with notebooks, tag cards
and the tag list; a notebook; Select; a named and an unnamed project; a person; a topic; PRELIMINARY and its project picker; Untagged;
blocks as ink; the details form; Merge into…; Suggestions; Manage tags with Details open; and the type filter on the home and on
a project's page.

Used, not only looked at: ticking a task on the home and Undo, opening a project from a notebook card, adding a
tag to two selected pages, leaving Select with Escape, and opening a page from the grid.

## Not checked

- Josh's real notes: long project names, notebooks with many projects, and 50+ tags in the filter row.
- Saving a details form, a merge, an assignment, Tag all / Dismiss all, and the print dialogs. Their code is unchanged; only the buttons are new.
- A grey theme, the app's empty states, and keyboard focus beyond the shared focus ring.

## Speed: for the performance review

I measured nothing; these come from reading the code.

- **No new page reads for the facts.** Cards read only records, tags and tasks in memory. Notebook facts are recomputed when pages, tags
  or tasks change, so a tick recomputes them for the whole library.
- **Tag cards load up to three thumbnails each.** With 60 tags that is up to 180 reads while scrolling. The thumbnail cache holds 150 and
  two load at a time, so scrolling back can reload. The list needs none.
- **Each page tile makes its own on-screen watcher.** A notebook with several hundred pages makes several hundred. One
  shared watcher would do.
- **A tag page works out its block scope more than once**, separately for Tasks and Blocks, from the same text.
- **Blocks as ink** reads each page it shows. That is how it worked before.

## For whoever combines the branches

- `tasks/TasksCard.svelte` is no longer used; `viewer/LibraryHomeTasks.svelte` replaces it. It can be deleted.
- The home uses `TaskRow` with `ruled hidePeople`. If Tasks changes those props, look at the home.
- At 1200 px, `TaskRow`'s text column is narrow on the home, so the project number drops to a second line. A wider text
  column would fix it.
- `PaneToolbar`: on the home it says only "Library" and takes about 38 px; it could be hidden. On a tag page the crumb says
  "Tag: preliminary" and "Tag: dana" instead of the tag's label.
- `TagInput`'s `dark` prop has no users left.
- The shared toast can cover the Select bar for a few seconds.
- The ink view repeats the date, once in the block's heading and once in the sitting's (`FeedPart`).
- Existing: the home's tag cards and list ignore the notebook type filter, while tag pages and the sidebar follow it.

## Check list for Josh

1. Open the Library. Can you tell what each notebook holds without opening it?
2. Click a project number on a notebook card. It should open that project's page.
3. Tick a task on the home, then Undo.
4. Switch to Tags and try Cards and List. Which would you keep open?
5. Open a project with no name, then one with a name. Does the number lead in both?
6. Open PRELIMINARY and assign a block, then Undo.
7. Open a notebook, press Select pages, tick a few and add a tag. Can you read the result line?
8. Set the notebook type to Work and open a project. It should say how many pages are hidden.
