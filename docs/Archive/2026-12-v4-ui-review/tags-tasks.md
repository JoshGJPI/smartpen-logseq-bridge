# v4 UI/UX review: tags, tasks and people

Area: `src/components/tags/*`, `src/components/tasks/*`, `library-nav/TagNav`, `library-nav/TaskGroupNav`, the Timeline's
`dates/TagFilterColumn`, and the line ⋯ menu in `transcription/TranscriptLines.svelte` where it hosts task and scope
actions. Read from the code at `6f41066` (v3.30.1) plus the specs and CHANGELOG. Nothing was run and no code changed.

## 1. Summary

- **The Oct 2026 review's state-loss bugs are fixed** (T1–T6, T8, T9, G1, G2, G19 in v3.7.0 / v3.7.1; G15 in v3.19.0).
  What is still open is mostly friction: undo, error reporting, the tag manager's rename and merge, bulk counts.
  The status table is under the findings.
- **"A tag's tasks" follows three different rules.** A project's page lists tasks by the nearest project number, a
  topic's page lists every task on its pages (it ignores the topic block scope added in v3.26.0), and a person's page
  uses block scope, shows TODO + WAITING only and has no state chips. The Blocks list on the same page uses block
  scope, so a project's Blocks and its Tasks can disagree (TT-01).
- **"Open" means two things.** The chips, the header badge and the Library card count TODO only. "Open items" on a
  Person page, the MCP and the default chip choice mean TODO + WAITING (TT-02, was T13).
- **Tag changes mostly can't be undone, and the one undo that exists is hidden.** Removing a chip in the reader can
  drop the page's "Tag this block" corrections. The store makes that undoable, but its Undo bar shows only in Manage
  tags, and the next tag change anywhere clears it (TT-03).
- **One task can look four ways.** The reader shows ☐ ◷ ⊘ glyphs (orange TODO), the Tasks view shows boxes (grey TODO,
  ✕ for CANCELLED), the Library card shows grey boxes, and the page grid's Select button uses ☐ / ☑ (TT-04).
- **The line ⋯ menu now holds two features with no grouping.** Task states and tag-scope actions (Tag this block…,
  Not this person) share one unlabelled list. Its accessible name is still "Task state", and "back to TODO" has three
  different wordings (TT-05).
- **Types and block scope are hard to discover.** Tag this block… can't create a Topic, and the strip's hint predates
  types. Choosing Person or Topic changes how names are matched, but nothing says so. "Block scope" and "named
  nowhere: whole page" are internal terms (TT-06 to TT-08).
- **Raw tag keys leak** into confirms, Merge into…, bulk statuses and tooltips where chips show labels. There are also
  two tag filters whose "Any" buttons mean opposite things (TT-09, TT-10).

## 2. Findings

Ranked by impact. Severity: **bug**, **confusing**, **inconsistent**, **polish**.

---

### TT-01: A tag page's task list uses a different rule for each tag type, and disagrees with its own Blocks list
**Severity:** inconsistent (high) · **Where:** `src/lib/tasks.js:394-399` (`taskRowsForTag`),
`src/components/tags/TagPages.svelte:97-100`, `TagTasksPanel.svelte:20-22`, `PersonItems.svelte:24`,
`src/lib/tasks.js:589-596` (`personOpenItems`)

**Problem.** The three types follow three rules:
- **Project:** tasks whose `project` hint (the nearest project number) equals the tag. The page's tags don't count.
- **Topic:** every task on any page carrying the tag, although topics have had block scope since v3.26.0.
- **Person:** tasks in the person's blocks, plus WAITING tasks that name them. TODO + WAITING only, with no state
  chips, so DONE items can't be reviewed.

The Blocks list just below uses block scope for every type. So a project page can show a block with a TODO in it while
its Tasks panel doesn't list that task, or the reverse. The panels also look different: the Person page has "Open
items" with Copy agenda, the others have "Tasks" with chips.

**Fix.** Use one panel, "Tasks", on every tag page: the same state chips, the same rows, and Copy agenda for all three
types (Copy agenda already groups by project). Choose rows by block scope for every type: tasks on pages carrying the
tag whose line the tag covers. For a project, also include rows whose project hint is the tag, so the panel stays a
superset of its Tasks-view group. A person keeps "plus WAITING tasks that name them" as a small labelled sub-list. A
default of TODO + WAITING gives today's Person view. This needs no data change: `buildTaskRows()` already carries
`people`, and topic coverage can come from `pageScopes` over `transcriptionText`.

```
Before: Project 2327-018                     After: Project 2327-018
┌ Pages grid ───────────┐ ┌ Tasks 3 ───────┐  ┌ Pages grid ───────────┐ ┌ Tasks 5 ─────────────────┐
│ …                     │ │[Open][Waiting]…│  │ …                     │ │[TODO 4][WAITING 1][DONE] │
│                       │ │☐ Order bolts   │  │                       │ │ Copy agenda              │
└───────────────────────┘ └────────────────┘  └───────────────────────┘ │☐ Order bolts             │
Blocks 4                                      Blocks 4                  │☐ Check F3 (in a block    │
 2327-018 site walk                            (same rule as the panel) │   under 2327-018)        │
   TODO Check F3   ← not in Tasks!                                      └──────────────────────────┘
Person "Tom": "Open items 6" + Copy agenda, no chips; a DONE item is unreachable here
Topic "dream": every task on its pages, even ones nowhere near a "dream" block
```

---

### TT-02: "Open" counts TODO only in some places and TODO + WAITING in others
**Severity:** confusing · **Where:** `src/lib/tasks.js:342-346` (`TASK_STATE_CHIPS`: Open → `todo`),
`src/stores/tasks.js:52` (`openTaskCount` = TODO), `TasksButton.svelte:11` ("Tasks: 12 open"), `TasksCard.svelte:22-23`,
`PersonItems.svelte:34` ("Open items" = TODO + WAITING), `TasksView.svelte:48`

**Problem.** The chip "Open" means TODO, and Waiting is a separate chip. The header badge and card count TODO only.
The Person page's "Open items", Copy agenda and the MCP's open filter include WAITING, and so does the default chip
choice ("Open + Waiting"). Someone with 3 WAITING items sees "Tasks 0" in the header and "Open items 3" on a Person
page. This was T13 in the October review and is still open.

**Fix.** Name the chips after the markers the user writes: **TODO · WAITING · DONE · CANCELLED** (a label change
only; ids stay). Use "open" only for TODO + WAITING: the badge counts both (`12`, tooltip "12 TODO · 3 WAITING"), the
card reads "12 TODO · 3 waiting", and "Reset" becomes "Open only".

```
Before                                        After
[Open 12][Waiting 3][Done 40][Cancelled 2]   [TODO 12][WAITING 3][DONE 40][CANCELLED 2]  Open only
Header: ☑ Tasks (12)  "Tasks: 12 open"        Header: ☑ Tasks (15)  "15 open: 12 TODO · 3 WAITING"
Person page: Open items 15                     Person page: Tasks · open 15
```

---

### TT-03: Tag changes can't be undone where they are made, and the one undo there is shows only in Manage tags
**Severity:** bug (hidden undo, silent loss) · **Where:** `src/stores/tags.js:117-140` (`commit` sets `tagUndo` for any
change with an undo label), `:195` and `:203` (`untagLabel`: a chip × that drops block corrections),
`TagManager.svelte:112-118` (the only place that renders `tagUndo`), `MentionedPages.svelte:41`,
`TagSuggestionQueue.svelte:99-100`, `BulkTagBar.svelte:34-44`

**Problem.** A chip × in the reader strip, a tile popover or the canvas popover can drop the page's hand corrections
("Tag this block…" roots) for that tag. Nothing warns first. The store records an Undo for it (v3.23.0 promises "Undo
brings both back"), but only Manage tags shows that Undo, and the next tag change anywhere clears it. Plain removals,
Tag page in Mentioned, Tag all and Dismiss all in the queue, and bulk add or remove have no undo at all. Tasks, by
contrast, get a toast with Undo on every change. This is G3, G16 and part of G6 from October.

**Fix.** Put a tag toast in the Library (or one shared toast for tasks and tags), fed by `tagUndo`, and give every
page-tag change an undo label: "Removed 2327-018 from JPI Dotted p.142 · Undo". When a × would drop corrections, say
so in the toast: "…and its 2 block corrections · Undo". Keep the Manage-tags bar for manager actions.

```
Before (reader strip)                          After
Tags  [2327-018 ×] [Tom ×]                     Tags  [Tom ×]
 click × on 2327-018 → gone, 2 hand-set        ┌──────────────────────────────────────────────────┐
 block roots dropped, Undo only reachable      │ Removed 2327-018 from JPI Dotted p.142           │
 in Library › Manage tags (until next change)  │ and its 2 block corrections            Undo  Ctrl Z│
                                               └──────────────────────────────────────────────────┘
```

---

### TT-04: The same task state is drawn four different ways
**Severity:** inconsistent · **Where:** `TaskBox.svelte:22` and `:37` (glyph: ☐ orange / ☑ green / ◷ purple / ⊘ grey;
box: grey empty / green ✓ / dashed purple / grey ✕), `TasksCard.svelte:32` (grey box), `TaskRow.svelte:47` (state tag
beside a ticked box), `tags/PageGrid.svelte:126` ("☐ Select" / "☑ Selecting")

**Problem.**
- TODO is orange in the reader and grey in Tasks, on the Person page and in the tag panel.
- CANCELLED is ⊘ in the reader and a filled ✕ box elsewhere.
- WAITING is a clock in the reader and an empty dashed box elsewhere, which reads as "not ticked yet".
- The page grid's Select toggle uses the TODO / DONE glyphs, so "☑ Selecting" looks like a finished task.

**Fix.** Draw one icon set everywhere: the box variant shows ◷ inside WAITING and ⊘ inside CANCELLED, and TODO is the
same colour in both variants. Change Select to "Select pages" with a check-square icon that isn't ☐ / ☑.

```
Before                       reader   Tasks view   Library card     After (both)
TODO                          ☐(orange) ▢(grey)     ▫(grey)          ▢   TODO
DONE                          ☑         ■✓          –                ■✓  DONE
WAITING                       ◷         ┆▢┆ dashed  –                ▢◷  WAITING
CANCELLED                     ⊘         ■✕          –                ▢⊘  CANCELLED
Grid: [☐ Select] [☑ Selecting]                                        [✓ Select pages] [Selecting 3 · Done]
```

---

### TT-05: The line ⋯ menu mixes task and tag-scope actions with no grouping, and its wording is uneven
**Severity:** confusing · **Where:** `transcription/TranscriptLines.svelte:79-86` and `:171` (extra items),
`tasks/TaskMenu.svelte:32` (`label={state ? 'Task state' : 'Make task'}`), `src/lib/tasks.js:566-576`,
`tags/ScopeToggles.svelte:39`

**Problem.**
- On a plain line the ⋯ button is announced "Make task" but also holds "Tag this block…" and "Not this person (Tom)".
  The task and scope items run together in one list.
- The states for going back to TODO are worded three ways: "Mark TODO", "Clear WAITING (back to TODO)" and "Restore
  (back to TODO)".
- The strip's hint names an item "Not this tag", but the menu says "Not this person (Tom)", "Not this project
  (2327-018)" or "Not this topic (dream)".

**Fix.** Name the button "Line actions". Split the menu into two labelled groups, **Task** and **Tags**. Use one verb
pattern: "Mark TODO / DONE / WAITING / CANCELLED", "Not a task", "Make task". In the strip's hint, describe the
pattern: "Not this person / project / topic".

```
Before (task line)                     After
┌──────────────────────────────┐        ┌──────────────────────────────┐
│ Mark DONE                    │        │ TASK                          │
│ Clear WAITING (back to TODO) │        │  Mark DONE                    │
│ Mark CANCELLED               │        │  Mark TODO                    │
│ Not a task                   │        │  Mark CANCELLED               │
│ Tag this block…              │        │  Not a task                   │
│ Not this person (Tom)        │        │ ───────────────────────────── │
└──────────────────────────────┘        │ TAGS                          │
 aria: "Task state"                     │  Tag this block…              │
                                        │  Not Tom's block              │
                                        └──────────────────────────────┘
                                         aria: "Line actions"
```

---

### TT-06: Tag this block… can't create a Topic, and its create rows don't match the tag field's
**Severity:** inconsistent · **Where:** `tags/TagBlockDialog.svelte:33-37` (a new word is always "as a person"),
`:76` (placeholder "Person, topic or project number…"), `:82`, `:90`; `tags/TagInput.svelte:148-153`

**Problem.** The dialog asks for a "Person, topic or project number". A typed new word, though, can only become "Add
“x” as a person", and the empty message says "No person or project matches". Topics have had block scope since
v3.26.0, so tagging a dream entry as a new topic isn't possible here. The tag field elsewhere offers Topic first (on
Enter) and Person second, and words project creation as "Create “P2026-141” project number" where this dialog says
"Add project P2026-141". The dialog also shows 12 matches with no counts, while the tag field shows 6 with page counts.

**Fix.** Reuse TagInput's list (`tagOptions` + `createRows`) in the dialog, so it offers the same rows: existing tags
with page counts, "Add “x” as Topic", "Add “X” as Person", and "Add P2026-141 (project number)". Use "Add" in both
places.

```
Before                                         After
Tag this block                                 Tag this block
[ boat trip                     ]              [ boat trip                     ]
  Add “boat trip” as a person                    Add “boat-trip” as Topic       Enter
                                                 Add “boat trip” as Person
(no way to make it a topic)                      ─ On this page: [2327-018] [Tom]
```

---

### TT-07: Choosing Person or Topic changes how names are matched, but nothing says so
**Severity:** confusing · **Where:** `tags/TagInput.svelte:150-153`, `tags/TagDetails.svelte:69-77` and `:102-104`,
`tags/PageTagsStrip.svelte:71`

**Problem.** "Add as Person" and the Details Type switch decide whether the tag gets a Person page, Open items,
Mentioned, people on tasks, and how its name roots a block:
- **Person:** exact case. "Rich" matches, "rich" doesn't.
- **Topic:** any case, plurals allowed.

The tag field names the choice but not what it does. Details explains capitals only for people. The reader strip's
hint ("a keyword, or a project number") predates types.

**Fix.** Add a muted one-liner under each create row, and a live "Matches on this page / in N pages" preview in
Details for the name and aliases.

```
Before                                    After
 Add “boat-trip” as Topic   Enter          Add “boat-trip” as Topic                   Enter
 Add “Rich” as Person   new person           any case: “boat trip”, “Boat trips”
                                           Add “Rich” as Person
Hint: Enter adds · Backspace removes        exact name: “Rich”, not “rich”; gets a Person page
the last · a keyword, or a project number Hint: Enter adds a topic · ↓ for Person · Backspace removes the last
Details › Type (•Topic ○Person)           Details › Type (•Topic ○Person)
                                            Names “Rich”, “Richard” · found in 14 blocks on 9 pages
```

---

### TT-08: Block scope is explained in the code's own terms
**Severity:** confusing · **Where:** `tags/ScopeToggles.svelte:31`, `:36`, `tags/TagBlocksList.svelte:44`, `:51`,
`tags/TagBlockDialog.svelte:75`

**Problem.** The reader strip has a section titled "Block scope" whose rows say "named nowhere: whole page". The tag
page has "Blocks · 3 blocks · 2 whole pages" and "Named nowhere on this page: the tag covers the whole page". The
idea is simple (a tag covers the lines under the line that names it), but none of these labels say that, and "show in
transcript" doesn't say what will be shown. The comment at `ScopeToggles.svelte:3` still says "Person or Project"
only.

**Fix.** Call the section "Where on this page" with rows like "2 blocks · show" or "whole page (name not written)".
Give the tag page's section a one-line explainer: "Lines that name Tom, and the lines indented under them."

```
Before                                   After
BLOCK SCOPE   show in transcript         WHERE ON THIS PAGE
[2327-018]  2 blocks                     [2327-018]  2 blocks            show ▸
[Tom]       named nowhere: whole page    [Tom]       whole page (name not written)
A line’s ⋯ menu: Tag this block…,        A line’s ⋯: Tag this block… / Not Tom’s block
Not this tag.
```

---

### TT-09: Two tag filters with opposite meanings for "Any"
**Severity:** inconsistent · **Where:** `tags/TagFilterRow.svelte:104-109` (Any | All = how chosen tags combine;
Clear), `:40` (find matches the key only), `dates/TagFilterColumn.svelte:25-26` ("Any" = clear the filter), `:19` (find
matches the label)

**Problem.** In a Library grid, "Any" is half of an Any | All switch, and Clear removes the filter. In the Timeline's
tag column, "Any" is the clear button ("Show pages with or without tags"), and combining is always any-of. One control
uses chips, the other checkboxes plus "Only". The grid's "+N tags ▾" search looks only at keys, so "Tom" can't be found
when the key is `tom-smith`. The Timeline's search finds labels, but neither finds aliases.

**Fix.** In the Timeline column, rename "Any" to "Clear". In the grid, label the switch "Match any / Match all". Make
both searches use `tagAnswersTo` (key, label, alias). The grid's overflow list could also group by type, as TagNav
does.

```
Library grid (before)                        Library grid (after)
Filter [Tom ×] | [2327-018 3] +12 tags ▾     Filter [Tom ×] | [2327-018 3] +12 tags ▾
                         [Any][All] Clear                     Match [any][all]  Clear
Timeline column (before)                     Timeline column (after)
TAGS                              Any        TAGS                              Clear
☑ ● Tom            4  Only                    ☑ ● Tom            4  Only
```

---

### TT-10: Raw tag keys show where labels belong; some chips look like links but aren't
**Severity:** inconsistent · **Where:** `TagManager.svelte:80`, `:93`, `:99-100` (confirms), `:154` (Merge into… lists
`o.tag`); `BulkTagBar.svelte:37`, `:43` (status); `PageTile.svelte:46` (tooltip `tags.join`); `TagFilterRow.svelte:77`,
`:81`; `TagCard.svelte:21`, `TagPill.svelte:17` (titles); `TagTasksPanel.svelte:27` (aria); `TaskRow.svelte:49-53` (chips
not clickable); `TagSketches.svelte:45`, `:48` (no `B###` fallback)

**Problem.** Chips show "Tom" (v3.22.0), but the confirm says "Merge “tom” into “thomas”?", the Merge list shows keys,
the bulk bar says "Added “tom” to 3 pages", and tile tooltips list keys. Project and person chips on task rows look
like the clickable heading chips, but do nothing. A sketch from a notebook with no alias shows " p.12" with no
notebook name, where every other list falls back to `B3017`.

**Fix.** Use `tagLabel()` in every string the user reads, and make TaskRow chips open the tag page, as the group
headings do. Add `|| \`B${book}\`` in TagSketches.

```
Before                                        After
“tom” already exists. Merge “thomas” into it?  “Tom” already exists. Merge “Thomas” into it?
Added “tom” to 3 pages                        Added Tom to 3 pages
Sketch card:  Floor plan /  p.12 · Nov 3      Sketch card:  Floor plan / B3017 p.12 · Nov 3
```

---

### TT-11: Manage tags: rename commits on blur, Merge is a bare select, and Details is the one form that can lose edits
**Severity:** confusing · **Where:** `TagManager.svelte:74-83` and `:142` (`on:blur={commitRename}`; an invalid name is
dropped silently), `:151-155` (select, closes on blur), `:80`, `:93`, `:101`, `:106` (`window.confirm`);
`TagDetails.svelte:41-57` and `TagManagerView.svelte:34-36` (`{#key selected}` rebuilds the form; Escape closes it)

**Problem.**
- Clicking away from a rename saves it, and an invalid name vanishes without a message (G12).
- "Merge into…" is a native select listing keys, with no counts, and it closes on Tab (G20).
- Every other tag surface saves as you go, but Details has Save and Revert. Escape, ×, or opening another row's Details
  throws away typed changes without asking.

**Fix.**
- **Rename:** Enter saves and Escape or blur cancels, with an inline error ("‘??’ isn't a valid tag").
- **Merge:** use a TagInput-style combobox with chips and counts, and confirm inline in the row.
- **Details:** save each field on blur, like the rest of the tag UI, with a "Saved" tick. If Save stays, ask before
  closing with changes.

```
Before                                           After
│ tom  Person 12 │ [Merge into… ▾]  (keys)        │ Tom  Person 12 │ Merge into [ Thom…        ]
                                                 │                │   [Thomas] 3 pages · person
Details  Display name [Tommy   ]  [Save][Revert] Details  Display name [Tommy   ] ✓ saved
 Esc → closes, “Tommy” lost                       Esc → closes, already saved
```

---

### TT-12: The Person page puts the pages grid before what makes it a person's page
**Severity:** polish (high value) · **Where:** `tags/TagPages.svelte:85-101`

**Problem.** The Person page was meant to work like a standing meeting (spec D.2). Below the head, though, it shows the
full Pages grid with Open items to its right. Sketches, Blocks (the meeting history) and "Mentioned, not tagged" come
after every tile. For a person on 40 pages, those are several screens down. The other tag types have the same order.

**Fix.** Order every tag page as: Tasks (TT-01) and Blocks side by side, then Sketches, then Mentioned (people), then
Pages. Fold the long sections with the same collapsible group headers as the tag home, remembered per type.

```
Before                                After
Person  [Tom]  12 pages · Print…      Person  [Tom]  12 pages · Print…
┌Pages grid (12 tiles)┐┌Open items┐   ┌Tasks 6 · Copy agenda ┐┌Blocks 9 (newest first) ┐
│ ▢ ▢ ▢ ▢             ││ ☐ …      │   │☐ Send calcs to Tom   ││ Tom: framing review     │
│ ▢ ▢ ▢ ▢             │└──────────┘   │◷ Tom to confirm loads││   TODO send calcs        │
│ ▢ ▢ ▢ ▢             │               └──────────────────────┘└─────────────────────────┘
└─────────────────────┘               ▸ Sketches 2   ▸ Mentioned, not tagged 3   ▾ Pages 12
Sketches · Blocks · Mentioned (below)   ▢ ▢ ▢ ▢ …
```

---

### TT-13: A locked task row only says why in a tooltip, and a failed task or tag write only says so in the Activity Log
**Severity:** confusing · **Where:** `tasks/TaskRow.svelte:37`, `:44`, `:54` (the box at 45% opacity, menu items
disabled, `TASK_DRAFT_LOCK` as a title); `src/stores/tasks.js:154-157` (a failed write clears the toast and logs);
`src/stores/tags.js:87-89` and `:156` (an unreadable or newer `_tags.json`, or a failed write: log only)

**Problem.** When a page has an unsaved Library draft, its rows in Tasks, the tag panel and the Person page just look
faded, and the reason and the way out (open the page) sit in a tooltip (T11). A failed tick makes the toast vanish
without a word. A `_tags.json` written by a newer build leaves every tag control enabled, and each edit then rolls
back with only a log line (G5, G6).

**Fix.** Show an inline chip on a locked row: "Unsaved edits · Open page". On a failed write, keep the toast up with
the error ("Couldn't save: … · Retry"). Add a `tagsReadOnly` state that disables the tag controls and shows one
banner where tags are edited.

```
Before                                        After
▢ (faded) Revise footing F3 calc   ⋯ (faded)  ▢ Revise footing F3 calc  [Unsaved edits · Open page]
  hover: "This page has unsaved transcript…"
Toast disappears; Activity Log: "Could not…"  ┌ Couldn't mark DONE: page is busy · Retry ┐
```

---

### TT-14: The undo toast is short, mouse-only, and names pages differently from the rows
**Severity:** polish · **Where:** `tasks/TaskToast.svelte:14` (`SHOW_MS = 6000`), `:37-42`;
`src/lib/viewer/task-state.js:111-116` ("Marked DONE · B3017 p.142"); `TaskRow.svelte:38-39` ("JPI Dotted · p.142")

**Problem.** The toast lasts 6 s, has no keyboard path and gives no pause on hover (T12). Its text names the page
"B3017 p.142", while the row it came from says "JPI Dotted · p.142". On the Person page, where a list of items is
ticked in a row, each tick replaces the last toast, so only the last tick can be undone.

**Fix.** Keep the toast while it's hovered, add Ctrl+Z while it's showing (standing down while typing, under a modal,
or when the key was already handled), and use the notebook alias. Optionally offer "Undo 3" when several ticks land
within the window.

```
Before                                   After
Marked DONE · B3017 p.142   Undo         Marked DONE · JPI Dotted p.142   Undo  Ctrl Z
```

---

### TT-15: People named on a page aren't suggested where the page is tagged
**Severity:** confusing · **Where:** `tags/PageTagsStrip.svelte:79-94` and `PageTagsInline.svelte:43` (project numbers
only), `tags/MentionedPages.svelte` (Person page only), `tags/PageTile.svelte:79-81` (amber dot can't be acted on; "+
tag" shows on hover only and moves beside the dot)

**Problem.** Decision 5 allows name suggestions for people who already have a Person tag. Those suggestions only show
on the Person page, under "Mentioned, not tagged". The reader strip, where tagging happens, suggests project numbers
only, so the user has to visit each person's page to find untagged mentions. On page tiles, the amber dot says "to
review" but can't be acted on from the tile, and "+ tag" appears only on hover and moves when the dot is shown (G9,
G18).

**Fix.** Make the strip's "Suggested from transcript" list both project numbers and existing People whose name appears
on the page, with the line as evidence and the same ✓ / ✕ (never applied without a click). Topics stay out, so it isn't
noisy. On tiles, show "+ tag" faintly when the page has no tags, and have the dot open the popover on the suggestion.

```
Before (reader strip)                     After
SUGGESTED FROM TRANSCRIPT                 SUGGESTED FROM TRANSCRIPT
[2327-018 ✓ ✕] see 2327-018 for bolts     [2327-018 ✓ ✕] see 2327-018 for bolts
                                          [Tom ✓ ✕]      call Tom re: loads      person
```

---

### TT-16: Bulk and queue actions report counts that don't match what changed
**Severity:** polish · **Where:** `tags/BulkTagBar.svelte:34-38` (n = every ticked page), `:63`;
`tags/TagSuggestionQueue.svelte:31-51`, `:99-100` (pages left out stay excluded after Tag all, so the group shows "Tag
all 0")

**Problem.** "Added “x” to 5 pages" when 3 already had it (G7). After Tag all with two pages left out, the group stays
with "Tag all 0" disabled and both pages still ticked off (G17). Dismiss all has no undo (G16, see TT-03).

**Fix.** Count only the pages that changed ("Added Tom to 2 pages (3 already had it)"). Reset a group's exclusions
after an action.

```
Before                                After
Added “tom” to 5 pages                Added Tom to 2 pages · 3 already had it   Undo
[P2026-141 · 2 pages]  [Tag all 0]    [P2026-141 · 2 pages]  [Tag all 2] [Dismiss all]
```

---

### TT-17: TaskBox is a checkbox to screen readers, so WAITING and CANCELLED are misread
**Severity:** polish · **Where:** `tasks/TaskBox.svelte:31-35`

**Problem.** `role="checkbox"` with `aria-checked` true only for DONE means WAITING is read as "not checked" and
CANCELLED too, although CANCELLED is closed (T16). The tooltips also describe the click result ("Mark DONE"), not the
current state.

**Fix.** Use `aria-pressed` or a plain button with the label "TODO: click to mark DONE" (state first, then the action).

```
Before: checkbox, not checked, "Mark DONE"          (a CANCELLED task)
After:  button, "CANCELLED. Click to reopen as TODO"
```

---

### Status of the October 2026 review (`docs/TAGS-TASKS-UX-REVIEW.html`)

| ID | Status | Note |
|---|---|---|
| T1 merge/split drops state | **Fixed** v3.7.0 | `lib/editor-lines.js` |
| T2 merged under plain line | **Fixed** v3.7.0 | |
| T3 Pages-tab save stale | **Fixed** v3.7.0 | `keepDiskTaskState`, `refreshAfterSave` |
| T4 undo lost on locked page | **Fixed** v3.7.0 | toast Undo disabled with reason |
| T5 Edit-mode draft reverts tick | **Fixed** v3.7.0 | disk state for untouched lines |
| T6 make / unmake task without ink | **Fixed** v3.7.0 / v3.7.1 | Not a task, Make task, typed boxes |
| T7 state hidden in Edit mode / dialog | Not re-checked | editor / transcription area |
| T8 ←/→ under a menu | **Fixed** v3.7.0 | `lib/menu-keys.js` |
| T9 Escape clears highlight | **Fixed** v3.7.0 | |
| T10 focus after a pick | Not re-checked | |
| T11 locked row tooltip only | **Open** | TT-13 |
| T12 undo 6 s, mouse only | **Open** | TT-14 |
| T13 "open" means two things | **Open** | TT-02 |
| T14 Convert preview labels | Not re-checked | Settings → Maintenance (shell) |
| T15 task signal elsewhere | Partly | Library card rows still one button (`TasksCard.svelte:19`); Timeline not checked |
| T16 TaskBox a11y | **Open** | TT-17 |
| G1 Enter adds longer tag | **Fixed** v3.7.0 | |
| G2 Escape drops selection | **Fixed** v3.7.0 | |
| G3 Backspace strips all, no undo | Partly | repeat fixed; no undo (TT-03) |
| G4 dialog footer saves at once | Partly | strip says "saved as you go"; `PageTagsInline` doesn't |
| G5 newer `_tags.json` | **Open** | TT-13 |
| G6 failures in log only | **Open** | TT-13 |
| G7 bulk count | **Open** | TT-16 |
| G8 no way back from queue | Partly | Back / Forward (v3.13.0); the queue reading order isn't built |
| G9 amber dot inert | **Open** | TT-15 |
| G10 tile popover after × | Not re-checked | `onFocusOut` exists |
| G11 Untagged tile vanishes | Not re-checked | |
| G12 rename blur / silent | **Open** | TT-11 |
| G13 counts include missing pages | **Open** | `tagStatsList` comes from the sidecar (`stores/tags.js:59`); empty text "No page carries this tag any more." |
| G14 chips that look like links | Partly | headings and manager link; TaskRow chips don't (TT-10) |
| G15 tags everywhere | **Fixed** v3.19.0 | canvas 🏷, Pages-tab cards |
| G16 Dismiss all no undo | **Open** | TT-03 / TT-16 |
| G17 "Tag all 0" | **Open** | TT-16 |
| G18 "+ tag" hover only | **Open** | TT-15 |
| G19 `??` lists all | **Fixed** v3.7.0 | |
| G20 Merge into… select | **Open** | TT-11 |

## 3. Vocabulary table

| Concept | Label / verb as shown | Where |
|---|---|---|
| Save (tags) | "saved as you go" | `tags/PageTagsStrip.svelte:64` |
| Save (tags) | no note, saves at once | `tags/PageTagsInline.svelte:56` |
| Save (details) | "Save" / "Saving…" / "Revert" | `tags/TagDetails.svelte:107-108` |
| Edit | "Details" (tag record), "Rename", "Merge into…", "Delete" | `tags/TagManager.svelte:158-161` |
| Delete / remove | "Delete" (manager button) → confirm "Remove “x” from N pages? The pages themselves are not touched." | `TagManager.svelte:99-100`, `:161` |
| Delete / remove | "Forget the details of “x”?" (tag on no page) | `TagManager.svelte:100` |
| Delete / remove | chip × "Remove tag {label}" / title "Remove" | `tags/TagChip.svelte:49` |
| Delete / remove | suggestion ✕ "Dismiss for this page"; queue "Dismiss all"; "Reset dismissed suggestions" | `TagChip.svelte:55`, `TagSuggestionQueue.svelte:100`, `TagManager.svelte:171` |
| Delete / remove | "Remove a tag ▾" (bulk) | `tags/BulkTagBar.svelte:68` |
| Tag (add) | "Add tag…", "Add as Topic", "Add as Person", "Create “P…” project number" | `tags/TagInput.svelte:34`, `:149-153` |
| Tag (add) | "Add “x” as a person", "Add project P…" | `tags/TagBlockDialog.svelte:34-37` |
| Tag (add) | "Tag page" | `tags/MentionedPages.svelte:42` |
| Tag (add) | "Tag all N", ✓ "Add as a tag", "Add all" | `TagSuggestionQueue.svelte:99`, `TagChip.svelte:52`, `PageTagsInline.svelte:72` |
| Tag (add) | "Add tag to selected…" | `BulkTagBar.svelte:65` |
| Tag scope | "Tag this block…" / "Tag this block" | `transcription/TranscriptLines.svelte:80`, `TagBlockDialog.svelte:73` |
| Tag scope | "Not this person (Tom)" / "Not this project (…)" / "Not this topic (…)" | `TranscriptLines.svelte:82` |
| Tag scope | "Not this tag" (hint) | `tags/ScopeToggles.svelte:39` |
| Tag scope | "Block scope", "show in transcript", "named nowhere: whole page" | `ScopeToggles.svelte:31`, `:36` |
| Tag scope | "Blocks", "whole page(s)", "Named nowhere on this page: the tag covers the whole page" | `tags/TagBlocksList.svelte:44`, `:51` |
| Tag scope | "Mentioned, not tagged" | `MentionedPages.svelte:35` |
| Tag types | "Projects / People / Topics" (groups); "Project / Person / Topic" (Type column) | `lib/tags.js` `groupByTagType`, `TagManager.svelte:35` |
| Tag types | page heading "Job" / "Proposal" / "Person" / "Topic" | `tags/TagPages.svelte:66` |
| Tag types | Details "Project · job (set by the number)", "Active / Closed / Not set", "Became job" | `TagDetails.svelte:71`, `:85-91` |
| Untagged | "Untagged pages", "Untagged", "Pages with no tag yet", "no tags", group "Other" | `TagCard.svelte:21`, `:38`, `PageTile.svelte:72`, `library-nav/TagNav.svelte:36` |
| Task states (chips) | "Open / Waiting / Done / Cancelled", "Reset" | `src/lib/tasks.js:342-346`, `tasks/TaskStateChips.svelte:32` |
| Task states (markers) | "TODO / DONE / WAITING / CANCELLED" (`stateLabel`) | `src/lib/tasks.js:116-121`, `tasks/TaskRow.svelte:47` |
| Task states (menu) | "Mark DONE / Mark TODO / Mark WAITING / Mark CANCELLED", "Clear WAITING (back to TODO)", "Restore (back to TODO)", "Not a task", "Make task" | `src/lib/tasks.js:566-576` |
| Task states (box tooltip) | "Mark DONE", "Mark TODO", "Reopen as TODO" | `tasks/TaskBox.svelte:21` |
| Task states (toast) | "Marked DONE · B3017 p.142", "Not a task · …", "Made a task · …", "Undo" | `src/lib/viewer/task-state.js:111-116`, `TaskToast.svelte:41` |
| Task counts | "Tasks: N open" (badge = TODO), "N open · N waiting · N done · N cancelled", "View all N tasks →" | `tasks/TasksButton.svelte:11`, `tasks/TasksCard.svelte:22-27` |
| Task counts | "Open items N" (TODO + WAITING), "Copy agenda" | `tags/PersonItems.svelte:34-36` |
| Task grouping | "Group by: Project tag / Person / Date written / Notebook"; "No project tag", "No person" | `src/lib/tasks.js:446-450`, `:489-491` |
| Task grouping (nav) | "By project tag · tasks shown" | `library-nav/TaskGroupNav.svelte:35` |
| Task empty | "No tasks yet. Boxes you draw (☐) become tasks when a page is transcribed." | `tasks/TasksView.svelte:48` |
| Task lock | "This page has unsaved transcript edits. Save or cancel them first." | `src/lib/tasks.js:127` |
| Sketch | "Sketches" strip, "N sketch(es)" | `tags/TagSketches.svelte:42` |
| Notebook / page | "B3017 · p.142" / "JPI Dotted · p.142" (rows), "P142" (tiles, strip), "B3017 p.142" (toast), "{notebook}, P12" (tile tooltip) | `TaskRow.svelte:39`, `PageTile.svelte:46`, `:65`, `PageTagsStrip.svelte:58`, `task-state.js:115` |
| Notebook | "N notebooks", "across N notebooks" | `TagPill.svelte:19`, `TagCard.svelte:22` |
| Library / views | "Manage tags", "Suggested project numbers", "Tasks", "Open {tag}: its pages and tasks" | `TagManagerView.svelte:28`, `TagSuggestionQueue.svelte:60`, `TasksView.svelte:61`, `:84` |
| Sort | "Page order / Recent" (tag pages; CHANGELOG v3.11.0 says "Notebook / Last edited") | `src/lib/tags.js:993-996` |
| Filter | "Filter" / "Also tagged", "+N tags ▾", "Any / All", "Clear" | `tags/TagFilterRow.svelte:24`, `:86`, `:105-109` |
| Filter (Timeline) | "Tags", "Any" (= clear), "Only" | `dates/TagFilterColumn.svelte:24-26`, `:43` |
| Select | "☐ Select" / "☑ Selecting", "N selected", "Select all", "Done" | `tags/PageGrid.svelte:126`, `BulkTagBar.svelte:63`, `:82-83` |
| Cancel / close / done | "Cancel" (Tag this block), "×" Close details, "Done" (bulk bar), "Stop" (queue scan), "Show fewer / Show all N" | `TagBlockDialog.svelte:93`, `TagDetails.svelte:64`, `BulkTagBar.svelte:83`, `TagSuggestionQueue.svelte:65`, `TagBlocksList.svelte:65` |
| Print | "Print…" (title "Print this tag's pages to PDF"; it can also print to a printer), "Add to print list" | `TagPages.svelte:73`, `BulkTagBar.svelte:79-81` |
| Re-check | "↻ Re-check transcripts", "Checking transcripts N / M…" | `TagSuggestionQueue.svelte:64-67` |

## 4. Cross-area notes

- **Transcription / reader:** the line ⋯ menu and glyphs live in `transcription/TranscriptLines.svelte:79-86`, `:161-171`.
  TT-04 and TT-05 change them there.
- **Transcription:** `PageTagsInline` in the Edit Transcription footer still has no "saved as you go" note beside
  Cancel (old G4).
- **Transcription / Library edit:** whether task state shows in Library Edit and the Edit Transcription dialog (old T7)
  wasn't re-checked.
- **Timeline:** the tag column's counts are pages at page level, while the feed narrows to blocks (CHANGELOG v3.26.0
  "left as they were"), so "Tom 4" can show fewer sittings than 4 pages.
- **Timeline:** feed cards still show no task count (old T15).
- **Library:** the page grid's "☐ Select / ☑ Selecting" reuses task glyphs (`tags/PageGrid.svelte:126`); also listed as
  TT-04.
- **Library:** `TagPages.svelte:8-10`'s header comment says "Page order or Recent", and the CHANGELOG says "Notebook |
  Last edited"; the UI shows "Page order / Recent". The docs should match the UI.
- **Shell:** the header Tasks badge is amber `#b45309`, the same amber the app uses for "unsaved" and suggestion dots.
  Its count is TODO only (TT-02).
- **Shell / Settings:** the Convert task boxes preview labels (old T14) weren't re-checked.
- **Library home:** the Tasks card is one big button, so its three task rows can't be clicked (old T15).
