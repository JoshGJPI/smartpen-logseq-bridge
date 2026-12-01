# v4 UI/UX review: Library and the page reader

Area: `src/components/viewer/*` (not the Timeline feed), `library-nav/*`, `books/*`, `saved-pages/*`, plus the
reader's View ▾ (`layout/ViewMenu.svelte`) and the line ⋯ menu (`transcription/TranscriptLines.svelte`), as far as
they shape the reader. Read from the code at `6f41066` (v3.30.1). Nothing was run and no code was changed.
Line numbers are as of that commit.

## Summary

- **Three transcript editors, three rule sets.** Library Edit (inline in the reader), the Pages tab's Edit and the
  Transcripts tab's ✎ Edit (both the Edit Transcription dialog) differ in undo, split, shortcuts, the save
  button's name and how they report errors. The same person editing the same page gets different keys and
  words depending on where they clicked.
- **Status markers collide.** Orange or amber means "to relink" (Contents dot, tile ✓), "suggested project number"
  (tile dot) and "TODO" (the transcript glyph). "Transcribed and linked" is a blue dot in Contents and a green ✓ on
  tiles. Notebook cards and Pages-tab cards show no relink status at all.
- **The page header's icon row doesn't say what it does.** A pencil icon means *Load into Editor*, not *Edit*
  (Edit is a text button in the transcript pane). A ⋯ holds a single item, and Print is another icon menu beside it.
- **View modes mix their vocabulary.** "Strokes | Transcript | Ink + text": the third option's two halves are named
  differently from the first two options.
- **Book vs Notebook, Vol vs v vs Volume.** The reading-order toggle says *Book*, the home's grouping says
  *Notebook*, a tooltip still points at the removed *Books tab*, and a volume is written four ways. Volume 1 of a
  multi-volume notebook carries no label at all.
- **The Editor's Pages tab is the roughest part of the area.** Letter-suffixed pages show as their integer
  ("Page 151" twice), a page count is really an "import the whole notebook" button, and Edit / Reset hide behind an
  expander.
- **Earlier review items in this area mostly look fixed** (see "Status of the Oct 2026 review" below). One is still
  open: T7, task state hidden while editing.

### Status of the Oct 2026 review (`docs/TAGS-TASKS-UX-REVIEW.html`) in this area

| Item | Status |
|---|---|
| T3 Pages-tab save skips refresh | **Fixed**: `SavedTranscriptEditor.svelte:79-95` uses `buildEditedTranscript` and calls `refreshAfterSave` |
| T5 Edit draft can revert an earlier tick | **Fixed in effect**: the save keeps the disk's task state (`keepDiskTaskState`), `TranscriptPane.svelte:136-137` |
| T6 No Make task / Not a task | **Fixed**: the line ⋯ menu offers both, and typed `TODO` / `[ ]` are parsed on save |
| T7 Task state hidden while editing | **Open** in both editors (`TranscriptEditRow.svelte:47-81`, `dialog/TranscriptEditorLine.svelte`). Not raised again here |
| T8 ←/→ turn the page under an open ⋯ | **Fixed**: `OverflowMenu.svelte:52-65` (capture phase, swallows ←/→) |
| T9 Escape in a menu clears the highlight | **Fixed**: the menu calls preventDefault and `BookViewer.svelte:190` checks `defaultPrevented` |
| G15 No tags on Pages-tab cards | **Partly fixed**: they show only for pages on the canvas (`PageCard.svelte:206-210`) |

---

## Findings

Severity: **bug** (wrong result), **confusing** (a user can't tell what happens), **inconsistent** (two places
disagree), **polish**.

### LIB-01 · Library Edit and the Edit Transcription dialog are two different editors · inconsistent

**Where:** `viewer/TranscriptPane.svelte:251`, `viewer/TranscriptEditToolbar.svelte:25-44`,
`viewer/TranscriptEditList.svelte:44-66` vs `dialog/TranscriptionEditorModal.svelte:316-357`,
`dialog/TranscriptEditorToolbar.svelte:22-59`, `dialog/TranscriptEditorFooter.svelte:40-41`,
`saved-pages/SavedTranscriptEditor.svelte:117`

**Problem:** Library Edit and the dialog edit the same saved transcript, but they behave differently:

| | Library Edit (reader) | Edit Transcription dialog (Pages tab ▶ Edit, Transcripts ✎ Edit) |
|---|---|---|
| Undo / Redo | none | Ctrl+Z / Ctrl+Shift+Z, buttons |
| Split a line | none | yes |
| Smart merge | none | yes |
| Indent | Tab only | Tab, Ctrl+] / Ctrl+[ |
| Delete | button, Backspace on an empty line | Ctrl+Shift+K |
| Escape | does nothing | asks, then closes |
| Writes with | **Save** | **Confirm** (writes to disk at once from the Pages tab, but only stages in the Editor's own flow) |
| Errors | Activity Log only | `alert()` |

The verb is wrong too: "Confirm" saves to disk here, yet the same button only stages lines when the Editor uses the
dialog.

**Fix:** Give both editors one key map and the same set of operations. Add Undo/Redo and Split to Library Edit,
make Escape cancel (with the existing confirm) and Ctrl+Enter save. When the dialog writes to disk
(`SavedTranscriptEditor`), label its button **Save**; keep **Confirm** only where it stages. The longer-term goal is
one row component and one draft engine for both editors (`lib/editor-lines.js` and `lib/viewer/transcript-draft.js`
already overlap).

```
Before (reader, Edit open)
┌ Transcript ───────────────────────────────────────────────────────────┐
│ ＋Add  🗑Delete  Merge  │ Copy all  [Save] Cancel                      │
│ Tab / Shift+Tab to indent · Alt+↑/↓ … · tick lines and Merge (Ctrl+J)  │
└───────────────────────────────────────────────────────────────────────┘
   no Undo · no Split · Esc ignored        (dialog: Undo/Redo/Split/Esc, "Confirm")

After (same buttons and keys in both)
┌ Transcript ───────────────────────────────────────────────────────────┐
│ ↶ ↷ │ ＋Add  Split  Merge  🗑 │ Copy all     [Save ⌃↵]  Cancel (Esc)     │
└───────────────────────────────────────────────────────────────────────┘
Dialog footer from the Pages / Transcripts tab:     Cancel   [Save]
Dialog footer in the Editor's transcription flow:   Cancel   [Confirm]
```

### LIB-02 · Orange means three things; "transcribed" is drawn two ways · confusing

**Where:** `saved-pages/LibraryContents.svelte:72-73, 83, 97, 127-134` (blue dot = linked, orange dot = to relink);
`tags/PageTile.svelte:67, 147-149` (green ✓ = linked, orange ✓ = to relink, grey ✓ = unknown) and `:81, 187-195`
(amber dot = suggested project number); `transcription/TranscriptLines.svelte` `.tl-marker.todo` (#e07b00, the same
orange as the relink ✓); `viewer/NotebookCard.svelte:56-58` (a "% transcribed" bar, no relink count)

**Problem:** A new user can't read these marks. An orange-ish dot on a tile means "review a suggested project
number", but in Contents the same dot means "relink this page". A blue dot and a green ✓ both mean "transcribed".
The Contents legend reads "• linked", which sounds like a feature rather than a transcript state. The places where
you decide what to work on next (notebook cards and the Editor's Pages tab) show no relink count at all.

**Fix:** Use one mark per state, everywhere:
- ✓ green = transcribed.
- ↻ orange = to relink (the verb's own symbol, not a dot).
- Untranscribed = no mark.
- A suggestion becomes a small tag-shaped amber badge, never a round dot.

Give the notebook card a second line under its bar, "12 to relink", which opens the notebook's grid filtered to
those pages. Write the Contents legend as "✓ transcribed · ↻ 12 to relink".

```
Before
Contents:  P12 •   P13 •(orange)        legend: • linked • 4 to relink
Tile:      P12 ✓(green)  P13 ✓(orange)   ●(amber, top-right) = suggestion
Card:      ▓▓▓▓░░ 64% transcribed

After
Contents:  P12 ✓   P13 ↻                legend: ✓ transcribed · ↻ 4 to relink
Tile:      P12 ✓   P13 ↻                ⬩P2026-141 (amber tag badge) = suggestion
Card:      ▓▓▓▓░░ 64% transcribed
           ↻ 4 to relink  ›
```

### LIB-03 · The page header's icons: a pencil that doesn't edit, a ⋯ with one item · confusing

**Where:** `viewer/PageHeader.svelte:88-120` (Relink… pill, ⋯ with only "Relink again…", Print icon menu, pencil
icon = Load into Editor); `viewer/TranscriptPane.svelte:251` (the transcript's own "Edit" text button)

**Problem:** A pencil usually means "edit this", but here it loads the page onto the Editor canvas and switches
destination, while editing the text is a different button in the transcript pane. Three overflow controls sit side
by side (⋯, Print, pencil), and the ⋯ holds one item. The Timeline puts "Load into Editor" as words in its ⋯ menu
(`FeedCard.svelte:10`), so the same action has two forms.

**Fix:** Put these in one page menu. The header keeps Relink… as a visible pill only while it is needed (that is
a call to action), then one ⋯ "Page actions" menu: **Open in Editor**, Print this page…, Add to print list,
Open print list (n)…, then Relink again…. If a quick icon for the Editor stays, use the Editor's own icon (canvas,
or a pen with ↗), never a pencil.

```
Before
│ JPI Dotted — P42  385 strokes  [12 Oct]   [Relink…]  ⋯  🖨  ✎ │
                                            (1 item) (menu)(=Load into Editor)

After
│ JPI Dotted — P42  385 strokes  [12 Oct]   [Relink…]          ⋯ │
                                        ┌──────────────────────────┐
                                        │ Open in Editor           │
                                        │ ──────────────           │
                                        │ Print this page…         │
                                        │ Add to print list        │
                                        │ ──────────────           │
                                        │ Relink again…            │
                                        └──────────────────────────┘
```

### LIB-04 · View modes: "Strokes | Transcript | Ink + text" · inconsistent

**Where:** `layout/ViewMenu.svelte:70-77`; it is used by `viewer/BookViewer.svelte:55` (`contentMode` values
`strokes | transcript | inktext`)

**Problem:** The third mode's halves are called *Ink* and *text*, but the first two modes call the same things
*Strokes* and *Transcript*. The docs and the spec say "Ink + text", while the left panel's Editor tabs say
"Strokes" and "Transcripts", so users meet three spellings of two concepts.

**Fix:** Change the labels only to **Ink | Text | Ink + text**, and keep the stored values (`strokes`,
`transcript`, `inktext`). Make "Ink + text" first, since it is the default (v3.15.0).

```
Before                                   After
View ▾                                   View ▾
 Show   [Strokes][Transcript][Ink + text] Show   [Ink + text][Ink][Text]
 Pages  [Spread][Single]                  Pages  [Spread][Single]
```

### LIB-05 · Mark sketch disappears in Ink mode · confusing

**Where:** `viewer/ReaderInk.svelte:26-27, 69-76` (box mode and SketchMarkLayer only when `inktext`);
`transcription/SketchRow.svelte:41` ("Switch the reader to Ink + text to draw the box on the page")

**Problem:** The ink-only view is the natural place to mark a drawing, because the page is biggest there. But
**Mark sketch** shows only in Ink + text. In Text mode, a sketch row's Add / Remove strokes… are disabled with a
tooltip that tells you to change modes, with no way to do it from there.

**Fix:** Offer Mark sketch in Ink mode as well; the box lives on PageInk, which both modes share. The panel's
result goes to the dialog, which doesn't need the transcript on screen. In Text mode, make the disabled items one
click: "Add strokes… (shows the ink)" switches to Ink + text and starts the box.

```
Before   View: Ink            View: Ink + text
┌───────────────┐            ┌──────────┬──────────┐
│     (ink)   ⟳ │            │[Mark sketch]   ⟳│ text   │
│               │            │  (ink)   │          │
└───────────────┘            └──────────┴──────────┘
  no Mark sketch

After    View: Ink
┌───────────────┐
│[Mark sketch] ⟳│
│     (ink)     │
└───────────────┘
```

### LIB-06 · Pages tab: letter-suffixed pages show as their integer · bug

**Where:** `saved-pages/PageCard.svelte:152` (`Page {page.page}`); the dialog title
`dialog/TranscriptEditorHeader.svelte:17` (`B{book}/P{page}`, fed `page={page.page}` from
`SavedTranscriptEditor.svelte:117`); also `PageCard.svelte:116-133` (Reset and its messages use `page.page`)

**Problem:** P151 and P151b are both listed as "Page 151", and the Edit Transcription dialog for P151b is titled
"B388/P151". The card already computes `pageRef` (line 32) but doesn't show it. Since letter-suffixed pages are real
(CLAUDE.md), this makes the two pages impossible to tell apart.

**Fix:** Show `P{pageRef}` on the card (matching Contents and the reader, which both say "P151b"), and pass `pageId`
to the dialog title. Reset's log lines should name `pageRef`. The integer page stays where the canvas needs it.

```
Before                       After
📄 Page 151   ▶ [Import…]    📄 P151    ▶ [Import…]
📄 Page 151   ▶ [Import…]    📄 P151b   ▶ [Import…]
Edit Transcription — B388/P151   →   Edit Transcription — B388/P151b
```

### LIB-07 · Pages tab: the page count imports the whole notebook · confusing

**Where:** `saved-pages/BookAccordion.svelte:86-106` (`📥 12 pages` is a button that runs `handleImportAll`)

**Problem:** It reads like a count badge, but a click loads every page's strokes onto the canvas, possibly
thousands of strokes (CLAUDE.md flags >1,000 as a performance threshold), with no confirm. Only the 📥 glyph and a
tooltip hint at it.

**Fix:** Show the count as plain text and add a separate, labelled **Load all…** button. Ask first when the total
is over ~2,000 strokes ("Load 12 pages (4,810 strokes) into the Editor?").

```
Before
▶ 📚 JPI Dotted (B388)             [📥 12 pages]  ▶
After
▶ 📚 JPI Dotted (B388)   12 pages      [Load all…]  ▶
```

### LIB-08 · Pages tab cards: the actions are hidden and use three verbs for one thing · inconsistent

**Where:** `saved-pages/PageCard.svelte:155-237` (Edit and ↺ Reset only after ▶ expands the transcript; "Import
Strokes", "⇪ LogSeq" on every row); `:115-134` (Reset does nothing without the page on the canvas and only says so in
the log); `viewer/PageHeader.svelte:112` "Load this page into the Editor"; `TranscriptLines.svelte:201` "Transcribe
in Editor"

**Problem:** Putting a saved page on the canvas is called **Import Strokes** here, **Load into Editor** in the
reader and Timeline, and **Load all** / "Import all pages" on the notebook row. Edit and Reset show only after you
expand a transcript preview. Reset is always enabled, but on a page that isn't loaded a click changes nothing and
the reason goes to the Activity Log.

**Fix:** Use one verb, **Open in Editor**, everywhere (reader, Timeline ⋯, Pages tab; "Load all…" for a notebook).
Give the card a single ⋯ with Edit transcript…, Re-transcribe (Reset)… and Publish to LogSeq. When the page isn't
on the canvas, disable Re-transcribe with the reason as its tooltip ("Open it in the Editor first").

```
Before
📄 Page 42                     ▶  [Import Strokes] [⇪ LogSeq]
   (▶ expands)  Transcription:  [Edit] [↺ Reset]

After
📄 P42   ✓ transcribed          [Open in Editor]   ⋯
                                ┌────────────────────────────┐
                                │ Edit transcript…           │
                                │ Re-transcribe…  (disabled:  │
                                │   open it in the Editor first)│
                                │ Publish to LogSeq          │
                                └────────────────────────────┘
```

### LIB-09 · A failed transcript save is silent in the reader and an `alert()` in the dialog · inconsistent

**Where:** `viewer/TranscriptPane.svelte:127-148` (on failure, `log(...,'error')` only; the pane stays in Edit
with no message); `saved-pages/SavedTranscriptEditor.svelte:49-51, 59-60, 69-71, 101-102` (`alert()`)

**Problem:** In the reader, a refused or failed Save just re-enables the button, and the reason sits in the
Activity Log. The dialog path pops native alerts, including "No transcription found for this page. Please
transcribe it first." when you open it. Neither matches the inline notes used elsewhere (the Relink and Make sketch
dialogs).

**Fix:** Use one inline error strip at the top of whichever editor is open, keeping the editor open with the
draft. Replace the "no transcription" alert by disabling Edit on cards that have no transcript.

```
Before (reader)                         After
[Save] Cancel   ← nothing happens       ┌─────────────────────────────────────────┐
                                        │ ⚠ Not saved: the page changed on disk.  │
                                        │   Reload page   Keep editing            │
                                        └─────────────────────────────────────────┘
                                        [Save] Cancel
```

### LIB-10 · "Book" vs "Notebook", and a tooltip that points at a tab that's gone · inconsistent

**Where:** `viewer/SpreadToolbar.svelte:41-44` (Book | Tag order); `viewer/BookViewer.svelte:290` ("End of book",
"End of tagged pages"); `viewer/LibraryHomeHead.svelte:61-62` (Group by **Notebook** | Tag);
`books/BookTypeFilterSelect.svelte:23` ("Books tab sets each notebook's type"; the Books tab moved to Settings →
Notebooks, per `left-panel.js:80`)

**Problem:** One concept has two names a few centimetres apart, and the type filter's help sends users to a tab
that no longer exists.

**Fix:** Use **Notebook** in all user-visible text: reading order **Notebook | Tag**, the end slot "End of
notebook", and the tooltip "Set each notebook's type in Settings → Notebooks". Keep code names such as `BooksTab`
and `book` unchanged.

```
Before   Turn pages in: [Book][Tag]        Library  [Notebook][Tag]
After    Turn pages in: [Notebook][Tag]    Library  [Notebook][Tag]
```

### LIB-11 · Volumes are written four ways, and volume 1 has no label · confusing

**Where:** `viewer/NotebookCard.svelte:49` ("Vol 2" only when `volume > 1`); `viewer/NotebookPages.svelte:47`
(same); `books/BooksTab.svelte:182, 199-201, 210, 230` ("2 volumes", "Volume 2", "v2", "capturing");
`books/BookTypeField.svelte:50` ("Work (from v1)")

**Problem:** Two identical notebooks appear as two cards with the same name, one marked "Vol 2" and the other
unmarked, so it isn't obvious that the unmarked one is volume 1. Nowhere in the Library is it explained that a
volume is a second physical copy of the same printed paper. "v1", "Vol 1" and "Volume 1" all appear.

**Fix:** When a notebook has more than one volume, label every card and grid head with "Vol N", including Vol 1.
Use one form, **Vol N**, everywhere (the "Start volume N" action can stay spelled out). Give the chip a one-line
tooltip: "Another copy of the same notebook paper. Pages are kept apart by volume."

```
Before                                After
┌──────────────┐ ┌──────────────┐     ┌──────────────┐ ┌──────────────┐
│ JPI Dotted   │ │ JPI Dotted   │     │ JPI Dotted   │ │ JPI Dotted   │
│              │ │ Vol 2        │     │ Vol 1        │ │ Vol 2        │
└──────────────┘ └──────────────┘     └──────────────┘ └──────────────┘
Settings: v1 … v2 … "Volume 2" … "(from v1)"  →  Vol 1 … Vol 2 … "(from Vol 1)"
```

### LIB-12 · Settings → Notebooks: starting a volume is a dropdown option that applies at once · confusing

**Where:** `books/BooksTab.svelte:187-203` (`➕ Start Volume N` is an `<option>` in the "Capturing to" select;
`handleVolumeChange` applies it immediately); `:180` (the card header is the raw "B388")

**Problem:** Starting a new volume changes where every future pen stroke from that paper is saved. One stray pick
in a select does it, with no confirm and no undo hint beyond the footnote. Each card is headed "B388", while the
notebook's name sits in a row below.

**Fix:** Keep the select for switching between existing volumes, and add a separate **Start Vol 3…** button with a
confirm: "New strokes on this paper will go to Vol 3 (pages/B388v3/). Existing pages stay where they are." Head the
card with the notebook's name and "B388" small beside it.

```
Before
B388                    2 volumes · 96 pages
Capturing to [Volume 2 ▾]  pages/B388v2/
             ├ Volume 1
             ├ Volume 2
             └ ➕ Start Volume 3      ← applies on pick

After
JPI Dotted  B388        2 volumes · 96 pages
Capturing to [Vol 2 ▾]  pages/B388v2/     [Start Vol 3…]
```

### LIB-13 · "Recent" means "viewed" in one place and "written" in another · confusing

**Where:** `viewer/LibraryHome.svelte:72-73` ("Recent pages" = recently opened, `recentViews`);
`lib/library-home.js:115` and `:218` (sort chip "Recent" = "Most recently written first")

**Problem:** On the Library home the "Recent pages" row and the "Recent" sort chip sit one above the other but
order by different things.

**Fix:** Name the row **Recently opened** and the chips **Last written** (home and notebook grid).

```
Before                               After
Recent pages                         Recently opened
[p][p][p][p]                         [p][p][p][p]
Sort: (Recent) Name  Most pages      Sort: (Last written) Name  Most pages
```

### LIB-14 · "To relink" explained in jargon, at the bottom, in one mode only · confusing

**Where:** `viewer/PageSpreadView.svelte:160-162` ("…its transcript predates the Aug 2026 line matching. Relink…
(above) links it…"), shown under the last line and only in Ink + text; `viewer/PageHeader.svelte:88-89` (the
Relink… pill, explained only by its tooltip)

**Problem:** A new user doesn't know what "the Aug 2026 line matching" is. The note sits below a possibly long
transcript and points "above" to a pill in another bar. In Text mode the pill is there with no note at all.

**Fix:** Show a one-line strip at the top of the transcript in every mode that shows text: "Lines aren't linked to
their ink yet, so hovering a line won't light it. [Relink…]". The button opens the same dialog, the date goes, and
the header pill can stay.

```
Before (bottom of a long transcript)
  …
  ☐ check beam B3
  Lines aren't linked to ink on this page: its transcript predates the Aug
  2026 line matching. Relink… (above) links it and keeps the text.

After (top of the transcript)
┌ Transcript ─────────────────────────── Copy all  Edit ┐
│ ↻ Lines aren't linked to their ink yet.   [Relink…]   │
│ 10:15 P2026-141 call with …                           │
```

### LIB-15 · The line ⋯ menu is a flat mix of task states and tag actions, labelled "Task state" · confusing

**Where:** `tasks/TaskMenu.svelte:22-29` (task choices + `extra`, label "Task state" / "Make task");
`transcription/TranscriptLines.svelte:79-86, 181-187` (`extra` = Tag this block…, Not this person/project (…));
`viewer/OverflowMenu.svelte:96-99` (no separators or headings)

**Problem:** On a task line the menu can list WAITING, CANCELLED, TODO/DONE, Not a task, Tag this block…, and one
"Not this …" per matching tag, with nothing to separate them. Its accessible name says "Task state" even on a plain
line that holds only Make task and Tag this block…. As Phase D and E add items, this ⋯ becomes the longest menu in
the reader.

**Fix:** Let OverflowMenu take `{ separator: true }` and `{ heading }` items, and group the menu as **Task** (the
states, Make task / Not a task) and **Tags** (Tag this block…, Not this …). Name it "Line actions". The task markers
stay exactly TODO / DONE / WAITING / CANCELLED.

```
Before  ⋯ (Task state)          After  ⋯ (Line actions)
┌─────────────────────────┐            ┌─────────────────────────┐
│ DONE                    │            │ TASK                    │
│ WAITING                 │            │  DONE                   │
│ CANCELLED               │            │  WAITING                │
│ Not a task              │            │  CANCELLED              │
│ Tag this block…         │            │  Not a task             │
│ Not this person (Tom)   │            │ ─────────────────────── │
│ Not this project (P20…) │            │ TAGS                    │
└─────────────────────────┘            │  Tag this block…        │
                                       │  Not this person (Tom)  │
                                       └─────────────────────────┘
```

### LIB-16 · Reader keyboard: ←/→ and nothing else · polish

**Where:** `viewer/BookViewer.svelte:188-195` (only ←/→ and Escape); `viewer/SpreadToolbar.svelte:48-69` (Go to
page and zoom are mouse-only); `viewer/PageInk.svelte:236-241` (rotation sits behind a hover-only ⟳ marked
`aria-hidden`, reachable by Tab only because it is visually collapsed)

**Problem:** The Editor canvas has shortcuts for selection, deletion and search, but the reader, where most of the
reading happens, has only page turning. There's no key to reach Go to page, zoom, Fit, or Edit.

**Fix:** Following the existing `pageTurnKey` rules (never while typing, never under a modal), add: **G** focuses Go
to page, **+ / − / 0** zoom in, out and Fit, **E** opens Edit on the left page, and **R / Shift+R** rotate the page
under the pointer. List them in the tooltips, as the page-turn buttons already do with "(←)".

```
Before   Go to page [      ]   − 62% + Fit          (title: "…←/→ turn pages")
After    Go to page [   G  ]   − 62% + Fit (0)      (titles: "Zoom in (+)", "Fit (0)")
```

### LIB-17 · Empty states and "no date" each say it their own way · polish

**Where:** `viewer/PageHeader.svelte:84` ("no capture time"); `viewer/NotebookCard.svelte:55` ("No dated ink");
`tags/PageTile.svelte:46` ("no dated ink"); `viewer/PageInk.svelte:243` ("No strokes on this page");
`transcription/TranscriptLines.svelte:196-206` ("No transcript for this page yet." with "Transcribe in Editor" /
"Type one"); `viewer/LibraryHome.svelte:55-68` vs `saved-pages/LibraryContents.svelte:61-68` vs
`saved-pages/SavedPagesTab.svelte:40-62` (three wordings for "no data folder" and "no pages")

**Problem:** These are small differences, but together they read as three separate apps. In particular,
"Transcribe in Editor" lands on the Editor's Strokes tab without saying that the next step is Transcribe in the
capture bar.

**Fix:** Use one phrase per state. For an undated page or notebook, "No date". For a missing folder, "Choose a data
folder in Settings → Data folder". For no pages, "No saved pages yet". After "Transcribe in Editor", show a toast
in the Editor: "Loaded P42. Press Transcribe to send it to MyScript".

```
Before                                  After
Library:   "No data folder yet."        all three: "No data folder. Choose one in
Contents:  "Choose a data folder…"                  Settings → Data folder."
Pages tab: "No data folder set"
```

---

## Vocabulary table

User-visible words in this area for the cross-cutting concepts, with `file:line`. **⚠** marks a disagreement inside
this area.

| Concept | Label or verb | Where |
|---|---|---|
| Save (transcript) | **Save** / Saving… | `viewer/TranscriptEditToolbar.svelte:43` |
| | **Confirm** (writes to disk from the Pages / Transcripts tab) ⚠ | `dialog/TranscriptEditorFooter.svelte:41` via `saved-pages/SavedTranscriptEditor.svelte:117` |
| | "Saved transcript B388/P42 (n lines)" | `viewer/TranscriptPane.svelte:143` |
| | "Updated transcript for B…/P…" ⚠ (Saved vs Updated) | `saved-pages/SavedTranscriptEditor.svelte:98` |
| Edit | **Edit** ("Edit the transcript's lines") | `viewer/TranscriptPane.svelte:251` |
| | **Edit** ("Edit line structure and merge/split lines") ⚠ tooltip | `saved-pages/PageCard.svelte:218-224` |
| | "Edit Transcription — B/P" (dialog title) | `dialog/TranscriptEditorHeader.svelte:17` |
| | ✎ Rename / Name (notebook) | `books/BooksTab.svelte:239-244` |
| Transcript noun | "Transcript" (pane title) | `viewer/TranscriptPane.svelte:242` |
| | "Transcription:" ⚠ | `saved-pages/PageCard.svelte:216` |
| | View: "Transcript" | `layout/ViewMenu.svelte:74` |
| | "No transcript for this page yet." / "Type one" | `transcription/TranscriptLines.svelte:196, 202` |
| Transcribe / re-transcribe | "Transcribe in Editor" | `transcription/TranscriptLines.svelte:201` |
| | "↺ Reset" (re-transcribe) ⚠ (Transcripts tab says Re-transcribe) | `saved-pages/PageCard.svelte:231` |
| | "% transcribed", "n transcribed" | `viewer/NotebookCard.svelte:58`, `viewer/NotebookPages.svelte:49` |
| Relink | "Relink…" (pill) | `viewer/PageHeader.svelte:88-89` |
| | "Relink again…" (⋯) | `viewer/PageHeader.svelte:94` |
| | "linked" / "to relink" / "not linked to the ink" | `saved-pages/LibraryContents.svelte:72-73, 83, 93` |
| | "Lines aren't linked to ink on this page…" | `viewer/PageSpreadView.svelte:161` |
| Delete / remove | "🗑 Delete" (line) | `viewer/TranscriptEditToolbar.svelte:27-29` |
| | "Remove from print list" | `viewer/PageHeader.svelte:48` |
| | "Remove this name" (notebook) | `books/BooksTab.svelte:251` |
| | "Remove strokes…", "Remove sketch…", "Take out n" ⚠ | `transcription/SketchRow.svelte:52, 55`, `viewer/SketchMarkLayer.svelte:142` |
| | "Discard your transcript edits?" vs DISCARD_PROMPT "You have unsaved transcript edits. Discard them?" ⚠ | `viewer/TranscriptPane.svelte:119`, `lib/navigation.js:19` |
| Tag | "Group by Notebook \| Tag", "Manage tags", "Suggestions (n)" | `viewer/LibraryHomeHead.svelte:61-62, 83-90` |
| | "Tag this block…", "Not this person (…)" | `transcription/TranscriptLines.svelte:80-83` |
| | Reading order "Tag", "End of tagged pages" | `viewer/SpreadToolbar.svelte:44`, `viewer/BookViewer.svelte:290` |
| Task states | ☐ TODO · ☑ DONE · ◷ WAITING · ⊘ CANCELLED; "Make task", "Not a task"; menu name "Task state" | `transcription/TranscriptLines.svelte:136-141, 179`, `tasks/TaskMenu.svelte:31` |
| Sketch | "Mark sketch" / "Stop marking", "Make sketch… (n)", "Add n", "Take out n", "Leave" / "Take", "SKETCH" badge | `viewer/SketchMarkLayer.svelte:111-142`, `viewer/TranscriptEditRow.svelte:59` |
| Notebook / book / volume | "Notebook" (grouping, Settings section) | `viewer/LibraryHomeHead.svelte:61`, `header/SettingsDropdown.svelte:119` |
| | "Book" (reading order), "End of book" ⚠ | `viewer/SpreadToolbar.svelte:42`, `viewer/BookViewer.svelte:290` |
| | "Books tab" (stale) ⚠ | `books/BookTypeFilterSelect.svelte:23` |
| | "Vol 2" / "Volume 2" / "v2" / "(from v1)" / "capturing" ⚠ | `viewer/NotebookCard.svelte:49`, `books/BooksTab.svelte:199, 210, 230`, `books/BookTypeField.svelte:50` |
| | "B388" raw id, "B388 — P42" title fallback | `books/BooksTab.svelte:180`, `viewer/PageSpreadView.svelte:148` |
| | "Type" / "Notebook type" | `books/BookTypeFilterSelect.svelte:13`, `viewer/NotebookCard.svelte:50` |
| Page | "P42" (reader, Contents, tiles), "Page 42" ⚠ (Pages tab), "pp" (Contents, Settings) | `viewer/PageSpreadView.svelte:148`, `saved-pages/PageCard.svelte:152`, `saved-pages/LibraryContents.svelte:83` |
| | "Go to page", "No such page in this notebook" | `viewer/SpreadToolbar.svelte:55-57` |
| Library / Timeline / Editor | "Library" (home h2), "Load this page into the Editor" (icon), "Transcribe in Editor", "Import Strokes" ⚠, "Import all pages from this book" ⚠ | `viewer/LibraryHomeHead.svelte:57`, `viewer/PageHeader.svelte:112`, `saved-pages/PageCard.svelte:183`, `saved-pages/BookAccordion.svelte:90` |
| | Day chip opens the Timeline ("Written on") | `viewer/PageHeader.svelte:67` |
| View modes | "Strokes \| Transcript \| Ink + text" ⚠, "Spread \| Single" | `layout/ViewMenu.svelte:72-89` |
| Rescan | "Rescan data folder" (Library ⋯) vs "🔄 Refresh" ("Re-scan the data folder") ⚠ vs "Retry" | `viewer/LibraryHomeHead.svelte:49`, `saved-pages/SavedPagesHeader.svelte:31-34`, `saved-pages/SavedPagesTab.svelte:51` |
| Cancel / close / done | "Cancel" (Library Edit, Mark sketch panel, Books ✕ "Cancel"), "Clear", "Close (Esc)" (dialog) | `viewer/TranscriptEditToolbar.svelte:44`, `viewer/SketchMarkLayer.svelte:139-140`, `books/BooksTab.svelte:223`, `dialog/TranscriptEditorHeader.svelte:36` |
| Copy | "Copy all", per-line copy "Copy this line and everything under it (LogSeq format)" | `viewer/TranscriptPane.svelte:249-250`, `transcription/TranscriptLines.svelte:192` |
| Print | "Print this page…", "Add to print list", "Open print list (n)…", "Print this sketch" | `viewer/PageHeader.svelte:46-50`, `transcription/SketchRow.svelte:54` |
| LogSeq export | "⇪ LogSeq" ("Publish this whole page to the LogSeq graph") | `saved-pages/PageCard.svelte:191-198` |

## Cross-area notes

- **Shell:** View ▾ lives in `layout/ViewMenu.svelte` and `PaneToolbar.svelte`; LIB-04's relabel (Ink | Text |
  Ink + text) needs the shell owner to agree. The left-panel tab "Strokes" uses the same word.
- **Shell:** Settings → Notebooks hosts BooksTab (LIB-11, LIB-12), and the section's status line reads "names and
  volumes" (`header/SettingsDropdown.svelte:119`).
- **Transcription:** the Edit Transcription dialog (`dialog/TranscriptionEditorModal.svelte`) is half of LIB-01. T7
  (task glyphs while editing) is still open there too. The Transcripts tab's ✎ Edit uses the same
  SavedTranscriptEditor, so its "Confirm" also writes to disk at once.
- **Timeline:** `FeedCard.svelte` puts "Load into Editor" as text in its ⋯; align it with LIB-03 / LIB-08's single
  verb "Open in Editor".
- **Tags-tasks:** `tags/PageTile.svelte` owns the amber suggestion dot and the ✓ relink colours (LIB-02);
  `tasks/TaskMenu.svelte` owns the menu in LIB-15. "Manage tags" is hidden in Notebook grouping
  (`LibraryHomeHead.svelte:87`).
- **Editor:** `PageCard.svelte:116` calls `resetPageTranscript(page.book, page.page)` with the integer page, so Reset
  on a letter-suffixed page targets the integer page's canvas strokes. Worth a check alongside LIB-06.
- **Editor:** the Pages tab's "Import Strokes" and the canvas's own wording for loading pages should share LIB-08's
  single verb.
