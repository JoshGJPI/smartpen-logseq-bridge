# v4 UI/UX review: Editor (stroke canvas)

Area: `src/components/canvas/*`, `src/components/strokes/*`, the Editor's action row (`header/ActionBar.svelte`,
drawn in the Editor's title row), the save flow (`dialog/SaveConfirmDialog.svelte`, `SaveChangeRow.svelte`,
`stores/canvas-save.js`, `stores/pending-changes.js`), and the pen capture dialogs (`BluetoothDevicePicker`,
`BookSelectionDialog`, `PenMemoryDialog`, `CreatePageDialog`, `DuplicateStrokesDialog`).

This review is read-only and worked from the code at `6f41066` (v3.30.1). Nothing was run. Line numbers are as of that
commit.

**The earlier review** (`docs/TAGS-TASKS-UX-REVIEW.html`, Oct 2026) touched the Editor in one place: G15, "no tags on
the canvas". **Fixed:** the toolbar has 🏷 Tags (`CanvasPageTags.svelte`, v3.19.0), and page chips in the page list show
tags in their tooltip. T1 to T3 (Editor dialog merge/split and the Pages-tab save) are the Transcription area's
and are not re-raised here.

---

## 1. Summary

- **Selection actions are spread over six places.** They sit in the title row (Select All, Deselect, Delete), the
  top toolbar (Decorative, Make sketch, Edit Points, Volume, Set time), the ⋯ / right-click menu (Not text, Relink,
  Duplicate), the bottom bar (Pressure ink, Unmark), the Export menu and the Tags / rotate tools. Right-click shows
  only four of them. View controls are split between the top and bottom bars in the same way.
- **Two kinds of change look the same.** Tags, rotate, Make sketch and Relink selection write at once. Delete,
  Pressure ink, Not text, Set time, Volume and point edits wait for Save. Only Tags says which kind it is ("Saved as
  you change them").
- **Undo covers deletions only, but it is labelled plain "Undo".** It has no Ctrl+Z. Retime, volume moves, Pressure
  ink, Not text and point snaps cannot be undone before a save. The "15-minute undo window" in CLAUDE.md does not
  exist in the code: history is 20 operations with no expiry, cleared on save.
- **The save dialog is hard to scan.** It always shows nine summary counters, zeros included. It uses five different
  symbols (+ ✎ ~ 🕒 →), and the summary's symbols differ from the rows'. "Restyling" also counts Not text, which is not
  a style.
- **Create Page's "Overwrite" doesn't overwrite.** The save is append-only, so "Overwrite" adds the copies at the top
  left over the existing ink. Its tooltip says it replaces all strokes. The Book field is `type="number"`, so the
  "388v2" form that the code and its error message ask for can't be typed.
- **The pen dialogs show raw NCode numbers** ("Section 3 / Owner 1012 / Book 388"), with no notebook name, volume or
  "already saved" status. Manage pen memory deletes books from the pen without checking that their ink is in the data
  folder. A finished Fetch reports only to the Activity Log.
- **The vocabulary drifts.** Pressure ink is also "sketch flag", "restyled" and ✏️ (which is also the Strokes/Text
  toggle). Copied strokes are "Duplicate", "duplicated", "pasted" and "Save as Page…". Pages are named in five formats.
  Two different buttons are both labelled "Clear", and Clear and Delete share a trash icon.
- **The Strokes tab is the Editor's first tab but adds almost nothing.** It shows "Stroke #12 · 45 dots" and a time
  that never renders. Its "🎨 Filtered Decorative Strokes" panel is dead code: `setFilteredStrokes` is never called.

---

## 2. Findings

Ranked by impact.

### ED-01 · Selection actions live in six places · confusing

**Where:** `canvas/StrokeCanvas.svelte:1881-1906` (Select All / Deselect), `:1958-2030` (toolbar group),
`canvas/SelectionTranscriptMenu.svelte:113-131` (⋯ and right-click), `canvas/SketchActions.svelte:55-78` (Pressure
ink on the bottom bar), `StrokeCanvas.svelte:2254-2294` (Export acts on the selection), `header/ActionBar.svelte:172-190`
(Delete), `:219-240` (Transcribe acts on the selection).

**Problem:** To act on selected strokes you have to know which bar holds the verb. Right-click opens the ⋯ menu, but
that menu has only Not text, Relink and Duplicate. It has no Delete, Set time, Volume, Pressure ink or Make sketch.
Pressure ink is on the bottom bar beside zoom, away from every other selection action. View controls are split the
same way: Text / Copy / rotate / Layout ▾ are on top, and zoom / Fit / Reset View / Order / page filter are at the
bottom.

**Fix:**
- Top toolbar: only what acts on the selection, in a fixed order, always rendered (keep the "never reflows" rule).
- Right-click: the full list of selection actions, the same menu as ⋯, so it works as an index of everything.
- Pressure ink: becomes one toggle item in that menu ("Pressure ink ✓"). The bottom bar keeps only "Pressure ink
  style…", which is a view setting.
- Bottom bar: view controls only (zoom, Fit, Reset View, Order, Text/Strokes, the page list, Layout ▾).
- Tags, rotate and Export: stay where they are, since they act on pages, not strokes.

```
Before
┌ Editor  [Select All][Deselect] 🔍Find…   12 of 340 selected   [Undo][Clear][Delete 12] │ [Transcribe 12/340][Save●] ┐
│ [🎨 Decorative][🖼 Make sketch…][📍 Edit Points][📚 Volume ▾][🕒 Set time…][⋯] │ [📝 Text][📋 Copy] │ ↺[0°]↻ │ [🏷 Tags][Layout ▾] │
│                                    canvas                                                     │
│ [−]100%[+][Fit][Reset View] Order[Book|Date] │ Filter: All… │ [✏️ Pressure ink][✒️ Unmark][🎚 Style…] │ [Export ▾] │
right-click → ┌ 12 SELECTED STROKES ─────┐
              │ Leave out of transcripts │
              │ Include in transcripts   │
              │ Relink selection…        │
              │ Duplicate         Ctrl+D │
              └──────────────────────────┘

After
┌ Editor  12 of 340 selected · [Select all][Deselect]     🔍 Find…            [Transcribe 12][Save●] ┐
│ Selection: [Delete][Set time…][Volume ▾][Make sketch…][Edit points][Decorative][More ▾] │ [🏷 Tags] ↺[0°]↻ [Export ▾] │
│                                    canvas                                                     │
│ [−]100%[+][Fit][Reset view] Order[Book|Date] [Strokes|Text] │ Pages ▾ │ Pressure ink style… │ Layout ▾ │
right-click / More ▾ → ┌ 12 SELECTED STROKES ─────────────┐
                       │ Delete                       Del │
                       │ Duplicate                 Ctrl+D │
                       │ Set time…                        │
                       │ Move to volume            ▸      │
                       │ ──────────────────────────────── │
                       │ Make sketch…          saved now  │
                       │ Relink selection…     saved now  │
                       │ Leave out of transcripts    (12) │
                       │ Include in transcripts       (0) │
                       │ Pressure ink                  ☐  │
                       │ Edit points                      │
                       └──────────────────────────────────┘
```

### ED-02 · Save-later and saved-now actions look alike · confusing

**Where:** saved now: `CanvasPageTags.svelte:143` (the only one that says so), `viewer/OrientationControl.svelte`
(rotate says "display only"), `StrokeCanvas.svelte:1975` (Make sketch: "saved at once" is only in the tooltip),
`SelectionTranscriptMenu.svelte:123`. Save-later: `SelectionTranscriptMenu.svelte:66-68` (says so only in the Activity
Log), `SketchActions.svelte`, `RetimeDialog.svelte:209` (says "Unsaved until you Save the page"), the volume select
`StrokeCanvas.svelte:1997`.

**Problem:** On one toolbar, Make sketch writes the page at once and refuses unsaved strokes. Set time, beside it,
does nothing until Save. Delete is a soft mark, and Volume changes the moment you pick an option. Users can't predict
whether the amber dot will appear, or whether Undo or Clear will take an action back.

**Fix:** Add one visual rule: actions that write at once carry a small "saved now" mark (menu hint or ⤓ badge). Every
save-later action leaves the amber dot, so a short toast makes the dot meaningful ("Moved 12 strokes to Volume 2 ·
unsaved · Undo"). The save dialog adds one footnote: "Tags, rotation and sketches are saved when you make them and
aren't listed here."

```
Before                                   After
[🖼 Make sketch…] [🕒 Set time…]          [🖼 Make sketch… ⤓] [🕒 Set time…]
 (tooltip: "...saved at once...")         ⤓ = saved to the data folder now
                                          ┌──────────────────────────────────────────┐
Activity Log: "Moved 12 strokes to        │ Moved 12 strokes to Volume 2 · not saved │
 Volume 2. Save to apply …"               │                         [Undo]  [Save…]  │
                                          └──────────────────────────────────────────┘
```

### ED-03 · Undo is deletion-only and the 15-minute window doesn't exist · bug (docs) / confusing

**Where:** `header/ActionBar.svelte:191-203` (label "Undo", tooltip "Undo last deletion"), `:178` ("can be undone until
you save"), `stores/pending-changes.js:18-91` (history of 20, no time limit), `stores/canvas-save.js:230`
(`clearDeletedIndices` on save), `StrokeCanvas.svelte:234-325` (no Ctrl+Z, no Ctrl+S). KNOWN-LIMITATIONS says
"Retime: undo before save is the dialog's Reset or shifting back".

**Problem:** The button reads as a general undo, but it reverses only Delete marks. Point snap and delete, Set time,
Volume, Pressure ink and Not text have no undo; Volume and Set time can only be reversed by doing the opposite by hand.
CLAUDE.md promises "a 15-minute undo window", but the code has no time limit, a 20-step cap, and clears the history on
any save. The tooltip, "until you save", is the true one. The app has an Undo toast pattern already (`TaskToast`), but
the Editor doesn't use it.

**Fix:**
- Short term: label the button "Undo delete" and correct CLAUDE.md.
- v4: one in-memory undo stack for every canvas edit that waits for Save (delete, point edit, retime, volume,
  Pressure ink, Not text). These all change in-memory stores only, so recording the inverse is cheap.
- Bind it to Ctrl+Z / Ctrl+Y, and surface the last action in a toast with Undo.
- Keep the stack separate from writes that happen at once (ED-02).

```
Before                               After
[↶ Undo]  tooltip: Undo last         [↶ Undo set time]   Ctrl+Z
          deletion                   [↷ Redo]             Ctrl+Y
(Set time, Volume, Pressure ink:     tooltip: "Undo: Set time for 40 strokes (+1 h).
 no undo)                             Changes not saved yet can be undone (20 steps)."
```

### ED-04 · Create Page: "Overwrite" doesn't overwrite, and volumes can't be typed · bug

**Where:** `dialog/CreatePageDialog.svelte:369-385` (Overwrite / Append), `:200-208` (both call `savePageToFolder`,
which is append-only), `:290`, `:317` (`type="number"` Book and Page fields), `:93-101` (code and error text expect "388v2"),
`StrokeCanvas.svelte:2043` ("Save as Page…"), `:2214` ("Duplicated strokes (green)"), `:1910-1912` ("pasted").

**Problem:**
- "🔄 Overwrite" (tooltip "Replace all existing strokes with new ones") calls the append-only save. It adds the copies,
  which are normalised to (0, 0), on top of the existing ink at the top left, and replaces nothing. "Append" adds them
  below the existing ink. Both are additions; only the position differs.
- A number input can't hold "388v2", so a volume page can't be targeted. A suffixed page ("151b") can't be either.
- One feature has four names: Duplicate, duplicated, pasted, and Save as Page… / Create New Page.

**Fix:**
- Name the choice by placement: "Add at top left" / "Add below existing ink".
- Make Book and Page text fields that take a book key and a page id. Offer the canvas's notebooks with their names.
- Use one term, "copies", throughout: "12 copies", "Save copies as page…", "Discard copies".
- Clear should also offer to discard copies (today it leaves them on the canvas).

```
Before                                        After
┌ Create New Page ────────────────────┐       ┌ Save copies as a page ───────────────────────┐
│ Book Number [ 388   ] Page [ 12 ]   │       │ Notebook [ Field notes v2 (388v2) ▾ ] Page [12b] │
│ 📄 Page B388/P12 already exists      │       │ Page 12b has 210 strokes. The copies are added: │
│ [Cancel] [🔄 Overwrite] [➕ Append]  │       │ ( ) at the top left  (•) below the existing ink │
└──────────────────────────────────────┘       │                      [Cancel] [Save 18 copies]  │
 Overwrite tooltip: "Replace all existing      └─────────────────────────────────────────────────┘
 strokes with new ones" (it doesn't)
```

### ED-05 · The save dialog's change kinds are hard to read · confusing

**Where:** `dialog/SaveConfirmDialog.svelte:180-220` (nine summary tiles, zeros dimmed but shown), `:152` ("💾 Confirm
Save"), `:260` ("Confirm & Save (n)"), `dialog/SaveChangeRow.svelte:43-73` (row stats), `:50` (the "restyled" tooltip
covers both Pressure ink and Not text).

**Problem:**
- The summary always shows Pages, Adding, Editing, Restyling, Retiming, Moving, Deleting, New text and Updated text,
  so a one-stroke save is mostly zeros.
- The symbols differ between the summary (`~3`) and the rows (`✏️ 3 restyled`). ✏️ also means Pressure ink in the
  header and "Strokes" in the view toggle.
- "Restyling" counts the Not text flag, which changes what is transcribed, not how ink looks.
- The three warnings below the list (point edits, moves, deletions) use the same yellow, so the permanent one (point
  data rewritten) doesn't stand out.

**Fix:**
- Summary: one sentence of only the non-zero kinds.
- Rows: the same words as the summary, no symbol-only counts.
- Split "restyled" into "Pressure ink" and "Not text". Both stay in the `modifications` bucket; only the label
  differs. It needs a per-flag count from `computePageChangesFolder()` and the same from `pendingChanges`. Per the
  invariant, change both.
- Make the rewrite warning red, the others amber.
- Title "Save changes", button "Save 3 pages".

```
Before
┌ 💾 Confirm Save ─────────────────────────────────────────────────────────┐
│ Pages: 3  Adding: +42  Editing: ✎0  Restyling: ~3  Retiming: 🕒0           │
│ Moving: →0  Deleting: -5  New text: 1 page  Updated text: 0 pages          │
│ ☑ 📄 Field notes / Page 12    +42 strokes  ✏️ 3 restyled  ✨ New transcription│
│ ☑ 📄 Field notes / Page 13    -5 strokes                                  │
│ ⚠️ Deleted strokes will be permanently removed …                          │
│                                   [Cancel] [Confirm & Save (3)]          │
After
┌ Save changes ────────────────────────────────────────────────────────────┐
│ 3 pages: 42 new strokes, 5 deleted, 3 left out of transcripts, 1 new transcript │
│ ☑ Field notes · p. 12   42 new · 3 Not text · new transcript             │
│ ☑ Field notes · p. 13   5 deleted                                       │
│ ⚠ 5 deleted strokes are removed from the saved pages.                    │
│ Tags, rotation and sketches were saved when you made them.               │
│                                          [Cancel] [Save 3 pages]        │
```

### ED-06 · Clear and Delete look alike, and "Clear" means two things · confusing

**Where:** `header/ActionBar.svelte:174-218` (the Delete and Clear icons are both a trash can; Clear lacks the inner
lines), `:393-396` (below 1560 px both are icon-only, side by side), `:263-269` (order Undo, Clear, Delete),
`:84-105` (Clear canvas, `confirm()` only when unsaved), `canvas/PointEditPanel.svelte:197-204` ("Clear" = clear point
selection), `StrokeCanvas.svelte:2064` ("🗑️ Clear All" = discard copies).

**Problem:**
- On a normal laptop width the title row shows two near-identical trash cans. The second one can empty the whole
  canvas, and when nothing is unsaved it does so without asking.
- "Clear" is three different actions: unload every page, clear a point selection, and discard copies.
- Clear doesn't discard copies, although its tooltip says "Clear all strokes from the canvas".

**Fix:**
- Rename Clear to "Close all pages", with an eject / ✕-stack icon, and move it to the page list's menu (the ✕ on a
  page chip is its single-page form).
- Delete keeps the trash can.
- The point panel says "Deselect points".
- Copies: "Discard copies".

```
Before (≤1560 px)                After
[↶][🗑][🗑 12] │ [✎ Transcribe] [💾●]   [↶ Undo] [🗑 Delete 12] │ [Transcribe 12] [Save ●]
     ^Clear ^Delete                    Pages ▾ → … · Close all pages
```

### ED-07 · Pen dialogs show NCode numbers, and memory delete doesn't check what's saved · confusing (data risk)

**Where:** `dialog/BookSelectionDialog.svelte:73-79` ("Section 3 / Owner 1012 / Book 388"),
`dialog/PenMemoryDialog.svelte:148-156` ("Book 388", "Section 3 / Owner 1012"), `:229-231` (generic warning),
`header/PenChip.svelte:137` ("Delete imported books from the pen"), `dialog/BluetoothDevicePicker.svelte:142`
(truncated raw device id), `:150-154` (up to 45 s "Connecting…" with Cancel disabled and no ✕).

**Problem:**
- Both lists are keyed by NCode numbers, while the rest of the app uses notebook names (`_aliases.json`) and volumes.
- Pen memory says "delete imported books" but never checks whether a book was imported. Nothing shows how many of its
  pages are in the data folder or that the canvas holds unsaved ink from it. One click plus a confirm removes the only
  copy.
- The connect dialog can't be cancelled for up to 45 s.

**Fix:**
- Show the notebook name and the active volume, then the pen's page count beside the data folder's saved page count
  and last capture day.
- In Pen memory, flag a book whose pages aren't all in the data folder, or that has unsaved strokes on the canvas, and
  require an extra tick for it.
- Let Connecting be cancelled. Drop the raw device id, or show it only on hover.

```
Before                                          After
☐ Book 388                                       ☐ Field notes (388, volume 2)
  Section 3 / Owner 1012                           On pen: 64 pages · In data folder: 64 · last 24 Nov
☐ Book 3017                                      ☐ JPI Dotted (3017)
  Section 3 / Owner 1012                           On pen: 12 pages · In data folder: 9 ⚠
⚠️ This will permanently delete books …              3 pages not saved yet. Fetch and save first.
                                                   ☐ Delete anyway
```

### ED-08 · A finished Fetch lands without a word · confusing

**Where:** `lib/pen-sdk.js:1265` (Activity Log "Received N strokes from k book(s)"), `:1258` ("Skipped … already saved
at a changed time"), `header/CaptureProgress.svelte:46-75` (the progress popup closes when done), `header/PenChip.svelte:131`
("Fetch notes"), `CaptureProgress.svelte:48` ("📥 Importing offline data").

**Problem:** After a transfer the popup disappears. Strokes are on the canvas, unsaved, with only the amber dot to
show it. Strokes already in the data folder are merged silently, so nothing tells the user how much of the fetch is
new. The same action is "Fetch notes", "Importing offline data" and "offline import".

**Fix:** End the transfer with a result toast in the Editor that names the new ink and offers the next step. Use one
name, "Fetch from pen".

```
Before                                   After
(popup vanishes; Activity Log:           ┌ Fetched from pen ─────────────────────────────────┐
 "Received 1,204 strokes from 2 book(s)")│ 1,204 strokes: 312 new on 6 pages, 892 already saved │
                                         │ [Show new pages]  [Transcribe new]  [Save…]        │
                                         └────────────────────────────────────────────────────┘
```

### ED-09 · "Pressure ink", "sketch" and ✏️ collide · inconsistent

**Where:**
- `SketchActions.svelte:64` ("✏️ Pressure ink"), `:74` ("✒️ Unmark"), `SketchStylePopover.svelte:53` ("🎚 Style…").
- `StrokeCanvas.svelte:1915` ("✏️ N pressure ink" in the status line), `:2080` ("✏️ Strokes" view toggle), `:1978`
  ("🖼 Make sketch…").
- `PageSelector.svelte:162` ("sketch flag change(s)" in the unload confirm), `SaveChangeRow.svelte:52` ("✏️ restyled").
- Reader: "Mark sketch" (`viewer/ReaderInk.svelte`, `BoxSelect.svelte`), which opens a dialog titled "Make sketch".

**Problem:**
- v3.24.0 renamed the `sketch` stroke flag to Pressure ink so it wouldn't be confused with sketch lines. Two places
  still say "sketch flag" or "restyled".
- ✏️ means Pressure ink, the Strokes view and "restyled".
- "Unmark" doesn't say what it unmarks, and "Style…" doesn't say which style.
- The reader says Mark sketch and the Editor says Make sketch for the same result.

**Fix:**
- Pressure ink is a checkbox item (ED-01), so "Unmark" goes away.
- The style button becomes "Pressure ink style…".
- Reserve ✏️ for nothing, or for the pen.
- Unload confirm and save row: "Pressure ink / Not text changes".
- Use one verb for the sketch-line action in both places: "Make sketch". The reader's box mode can keep its own name
  as a mode label ("Draw a box around the drawing").

```
Before                                         After
status: ✏️ 4 pressure ink                       status: 4 with pressure ink
bottom: [✏️ Pressure ink (3)][✒️ Unmark][🎚 Style…]  More ▾ → Pressure ink ☑ (3 of 12)
view:   [✏️ Strokes] / [📝 Text]                  view: [Strokes | Text]
unload: "2 sketch flag change(s)"              unload: "2 Pressure ink / Not text changes"
reader: Mark sketch → "Make sketch" dialog     reader: Make sketch (box) → "Make sketch" dialog
```

### ED-10 · Not text and sketch-line ink can't be seen on the canvas · confusing

**Where:** `lib/canvas-renderer.js` (no `textless` or kind-line styling), `SelectionTranscriptMenu.svelte:113-121`
(the only place that shows it: counts in the menu), KNOWN-LIMITATIONS "Delete lines and Not text": "The Editor
draws textless strokes like any other (by choice)".

**Problem:** It is a deliberate choice, but in practice the user can't see which strokes Transcribe will skip, which
ink belongs to a sketch line (so Transcribe also skips it), or which strokes are unlinked. Reading those states means
selecting strokes and opening ⋯ to read the counts. The Library's Ink + text shows links; the Editor, where the flags
are set, shows nothing.

**Fix:** Keep the default drawing. Add an opt-in view toggle on the bottom bar, "Show ink roles", which draws Not text
dashed and grey, sketch-line ink tinted with its label at the box corner, and Pressure ink as it is now. It is drawing
only: no store or save changes, and it must keep to the renderer's run-splitting rule (one `lineWidth` per run).

```
Before                               After  [◐ Ink roles]
 ~~~~~ footing F3 ~~~~~               ~~~~~ footing F3 ~~~~~
 ┌──┐  (a box, Not text)               ┌╌╌┐  (dashed grey: Not text)
 └──┘                                  └╌╌┘
 ╱╲╱╲ (drawing in sketch line)         ╱╲╱╲  ▏Sketch: Floor plan (tinted)
```

### ED-11 · The Strokes tab duplicates the page list and shows little · confusing

**Where:** `layout/LeftPanel.svelte:42` (Strokes is the Editor's first tab), `strokes/StrokeItem.svelte:43-53` ("Stroke
#N", "N dots", and `stroke.timestamp` and `stroke.color`, which in-memory strokes don't carry, so time never shows),
`strokes/StrokeList.svelte:111` ("⬇ Import from Folder", tooltip "Merge additional strokes from disk for loaded pages"),
`strokes/StrokeBookAccordion.svelte` (collapsed by default), `canvas/PageSelector.svelte:228-285` (the bottom bar's
"Filter:" lists the same book → page tree with show/hide and ✕).

**Problem:** The default left tab beside the Editor is a list of array positions. It doesn't show the stroke states
users care about: unsaved, marked for deletion, Not text, Pressure ink, linked line, time. The same book → page tree
already sits under the canvas as "Filter:", which squeezes it into the bottom bar.

**Fix:** Turn the Strokes tab into **On canvas**. Keep the tab id `strokes`, since only the label changes. It shows
one row per page with:
- a show/hide tick (replacing the bottom bar's Filter:) and Remove from canvas (✕);
- unsaved badges for that page (+12, −3, 🕒), rotation and tags;
- "Load missing strokes" (today's Import from Folder, which only matters when a page is partly loaded).

Expanding a row lists strokes with time, point count and flags. Clicking one selects it on the canvas.

```
Before (Strokes tab)                After (On canvas tab)
340 strokes across 1 book (2 pages)  2 pages · 340 strokes · 12 selected   [Show all][Hide all]
[⬇ Import from Folder]               ☑ Field notes · p. 12   210 strokes  +42 ● −5   🏷 2  ✕
📚 Field notes (388)  ▶              ☑ Field notes · p. 13   130 strokes  (saved)        ✕
  📄 Page 12   210 strokes  ▾           ▾ 09:14:02  38 pts  Not text
    Stroke #1   45 dots                   09:14:05  12 pts  line 3 "Footing F3"
    Page 12                               09:14:09  51 pts  Pressure ink · unsaved
```

### ED-12 · Dead "Filtered Decorative Strokes" panel · polish (cleanup)

**Where:** `strokes/FilteredStrokesPanel.svelte` (mounted at `StrokeCanvas.svelte:2297`), `stores/filtered-strokes.js:40`
(`setFilteredStrokes`; imported by `stores/transcription.js:6` but never called), `showFilteredStrokes` in
`stores/index.js`.

**Problem:** Deselect Decorative now only deselects (`StrokeCanvas.svelte:1556-1583`), so the panel never appears. Its
copy ("removed before transcription to prevent emoji misinterpretation") describes an older design. Three
`filteredStrokes.set([])` clean-ups (ActionBar, canvas-save, canvas) maintain nothing.

**Fix:** Remove the panel, the store and the show toggle for v4. Decorative's result is already in its log line. A
small toast "Deselected 14 decorative strokes (9 boxes, 5 underlines) · [Undo]" would make it visible.

```
Before                                    After
(never shown)                             ┌ Deselected 14 decorative strokes ─────────┐
🎨 Filtered Decorative Strokes ☐ Show     │ 9 boxes · 5 underlines · 0 circles [Undo] │
These decorative elements were removed    └───────────────────────────────────────────┘
before transcription to prevent emoji…
```

### ED-13 · Shortcuts are partial and the hints contradict them · inconsistent

**Where:**
- `StrokeCanvas.svelte:234-325`: Ctrl+F, Ctrl+Shift+F, Ctrl+D, Ctrl+A, Delete and Escape only. Escape clears only
  copies and drags, never the stroke selection. Delete works but Backspace doesn't.
- `:771-776`: in point edit, Ctrl+click toggles.
- `:1147`, `:1165`: on strokes, Ctrl adds.
- `:2212-2231`: an always-on hint strip ("Ctrl+click to add • Shift+click to remove").
- `PointEditPanel.svelte:207-209`: the panel's hint, "Ctrl+click to add".

**Problem:**
- There is no Ctrl+S, although every other editor offers it and the amber dot invites it.
- There is no Ctrl+Z.
- Escape steps out of point selection but not out of a stroke selection.
- Backspace deletes points but not strokes.
- Ctrl+click means "add" on strokes and "toggle" on points, and both hints say "add".
- The hint strip repeats the same sentence on every visit and grows with each mode.

**Fix:**
- Add Ctrl+S, which opens the save dialog. It stands down under a modal or while typing (`isTypingTarget`), like the
  others.
- Add Ctrl+Z / Ctrl+Y (ED-03).
- Escape clears the stroke selection last.
- Backspace = Delete.
- One modifier meaning: Ctrl toggles in both modes.
- Replace the strip with a "?" button that opens a shortcut card, and keep only the mode line ("Editing points · Esc
  to exit").

```
Before (always on, bottom-left)
Drag to select • Ctrl+D to duplicate • Ctrl+click to add • Shift+click to remove • Alt+drag to pan • Ctrl+scroll to zoom
After
                                                                    [?]
┌ Editor shortcuts ─────────────────────────────┐
│ Ctrl+S  Save…            Ctrl+Z / Ctrl+Y  Undo / Redo │
│ Ctrl+A  Select all       Esc      Deselect / leave mode │
│ Del, ⌫  Delete selected  Ctrl+D   Duplicate             │
│ Ctrl+click toggle · Shift+click remove · Alt+drag pan   │
└───────────────────────────────────────────────────────┘
```

### ED-14 · Loading and unloading pages uses many verbs, and the unload prompt is incomplete · inconsistent

**Where:**
- `EditorEmptyState.svelte:28-38`: "bring saved pages in", "Load a day from the Timeline", "Pick pages…", "a page's
  ✎ button loads it here".
- `saved-pages/PageCard.svelte:172-183`: "Import Strokes", and "Already in the canvas, clear the canvas to import it
  again", although the page list's ✕ removes one page.
- `StrokeList.svelte:111`: "Import from Folder".
- `PageSelector.svelte:230`: "Filter:" (hides), and `:269-278` ✕ (unloads).
- `PageSelector.svelte:158-172`: native `confirm()` that lists unsaved work but leaves out volume moves (the `moves`
  bucket is not in `describePageUnload`, `stores/canvas.js:33-58`).

**Problem:** One idea, putting a saved page on the canvas or taking it off, has six verbs: load, import, bring in,
pick, filter and clear. The Pages card's tooltip tells users to clear everything when removing one page is enough. The
unload confirm is a system dialog, unlike the app's own dialogs, and says nothing about pending volume moves.

**Fix:** Use **Load** and **Remove from canvas** everywhere ("Import" stays for files from outside the app). The
Pages card says "On the canvas · Remove (✕ in the page list) to load again". The page list's header says "Show" rather
than "Filter". The unload prompt becomes an app dialog that also counts volume moves.

```
Before                                          After
Pages card: [Import Strokes]                    Pages card: [Load]
  (disabled) "Already in the canvas — clear       (disabled) "On the canvas. Remove it from the
  the canvas to import it again"                  page list (✕) to load it again"
Bottom bar: Filter: All (2) [All][None]         On canvas tab: Show [all][none]
Empty: "…or bring saved pages in" [Pick pages…] Empty: [Load a day from the Timeline] [Load pages…]
```

### ED-15 · Page names come in five formats inside the Editor · inconsistent

**Where:**
- `SaveChangeRow.svelte:15-19`: "Field notes / Page 12", or "Book 388 v2 / Page 12".
- `CanvasPageTags.svelte:146`: "B388 / P12".
- `PageSelector.svelte:20`: tooltip "S3/O1012/B388/P12".
- `StrokeCanvas.svelte:2194`: "B388/P12".
- `CreatePageDialog.svelte:343`: "B388/P12".
- `strokes/StrokeBookAccordion.svelte`: "Field notes (388)" and "Page 12".
- `PenMemoryDialog.svelte:149`: "Book 388".
- `RetimeDialog.svelte:183`: the raw key.
- `CaptureProgress.svelte`: "B3017/P51".

**Problem:** The same page appears as an alias with "Page 12", a B/P code and an S/O/B/P tuple, sometimes in one
dialog. Volume and suffix are shown in some formats and dropped in others.

**Fix:** Use one formatter, as the Library's reader title does. Name ("Field notes · p. 12b", with "v2" when a volume
applies) in body text, and the B/P code only where space is tight, as a secondary label. Never show the S/O tuple.

```
Before                                   After
Field notes / Page 12                     Field notes · p. 12
B388 / P12                                Field notes · p. 12     (B388/P12 on hover)
S3/O1012/B388/P12 (chip tooltip)          Field notes · p. 12 · Tags: 6226-001, footings
Book 388 (pen memory)                     Field notes (388)
```

### ED-16 · The Transcribe button's count reads as a ratio · polish

**Where:** `header/ActionBar.svelte:230-239` ("Transcribe {selectedUntranscribed}/{transcribeCount}", "Transcribed ✓"),
`:77-82` (tooltip).

**Problem:** "Transcribe 12/340" looks like progress (12 of 340 done). It actually means 12 untranscribed strokes in
the 340 selected or shown. "Transcribed ✓" looks like a status, not a disabled button.

**Fix:** Label it with the number of strokes it will send, plus "selection" when there is one. Show the full count on
hover.

```
Before                      After
[✎ Transcribe 12/340]        [✎ Transcribe 12 strokes]   or   [✎ Transcribe selection (12)]
[✎ Transcribed ✓]            [✎ Transcribe] (disabled) · "All strokes on the canvas are transcribed"
```

### ED-17 · Point edit can't be undone, and its labels clash · polish

**Where:** `PointEditPanel.svelte:146-151` ("Snap all" / "Delete" for suspect points), `:186-204` (Snap selected,
Delete, Clear), `:133` ("📍 Edit Points"), `StrokeCanvas.svelte:1991` ("📍 Edit Points" / "📍 Exit Points").

**Problem:** Snap and Delete change geometry (the one case the save dialog warns is permanent) with no undo before
Save, so the only way back is unloading the page. Two buttons in the panel are both called "Delete", one for suspect
points and one for selected points. "Clear" clashes with ED-06. "Edit Points" and "Exit Points" differ by one letter
on a toggle.

**Fix:**
- Point edits join the undo stack (ED-03).
- The buttons say "Delete suspect points" and "Delete selected points", and "Clear" becomes "Deselect points".
- The toolbar toggle is a pressed-state button, "Edit points", shown pressed while active, plus "Done" in the panel
  header.

```
Before                                   After
📍 Edit Points                      ✕     Edit points                     [Done]
⚠️ 6 suspect [Select][Snap all][Delete]   ⚠ 6 suspect points [Select] [Snap all] [Delete all 6]
[📍 Snap selected (2)][Delete][Clear]     [Snap 2 selected] [Delete 2 selected] [Deselect]
                                          Changes are kept until Save · Ctrl+Z undoes
```

---

## 3. Vocabulary table

| Concept | Label or verb in the Editor | Where |
|---|---|---|
| Save | "Save" / "Saving…" (button), tooltip "You have unsaved changes — click to save" | `header/ActionBar.svelte:167`, `:67` |
| Save | "💾 Confirm Save", "Confirm & Save (n)", "Select pages to save", "Nothing to save: …" | `dialog/SaveConfirmDialog.svelte:152`, `:260`, `:168` |
| Save | "Unsaved until you Save the page" | `canvas/RetimeDialog.svelte:209` |
| Save | "Saved as you change them" (tags) | `canvas/CanvasPageTags.svelte:143` |
| Save | "📄 Save as Page…" → dialog "Create New Page", "Create Page" | `StrokeCanvas.svelte:2043`, `CreatePageDialog.svelte:259`, `:391` |
| Save kinds | Adding / Editing / Restyling / Retiming / Moving / Deleting / New text / Updated text | `SaveConfirmDialog.svelte:189-217` |
| Save kinds | "+n strokes", "✎ n edited", "✏️ n restyled", "🕒 n retimed", "→ n moved", "-n strokes", "✨ New transcription", "📝 Updated transcription", "required" | `SaveChangeRow.svelte:37-72` |
| Unsaved | amber dot on Save (no label) | `ActionBar.svelte:168-170` |
| Edit | "📍 Edit Points" / "📍 Exit Points", "Snap all", "Snap selected", "Delete", "Clear" | `StrokeCanvas.svelte:1991`, `PointEditPanel.svelte:133`, `:148`, `:188`, `:197-204` |
| Edit | "Edit" (Pages card transcript), tooltip "Edit line structure and merge/split lines" | `saved-pages/PageCard.svelte` (transcript section) |
| Transcribe | "Transcribe n/m", "Transcribing…", "Transcribed ✓" | `ActionBar.svelte:230-239` |
| Re-transcribe | "↺ Reset" (Pages card), tooltip "…so it can be re-transcribed" | `saved-pages/PageCard.svelte` (transcript section) |
| Relink | "Relink selection…" | `canvas/SelectionTranscriptMenu.svelte:125` |
| Not text | "Leave out of transcripts" / "Include in transcripts"; log "(Not text)" | `SelectionTranscriptMenu.svelte:116`, `:120`, `:66` |
| Delete | "Delete" (+count), tooltip "can be undone until you save"; log "Marked n strokes for deletion" | `ActionBar.svelte:178`, `:188`, `:109` |
| Delete | "🗑️ Delete n" (copies), "🗑️ Clear All" (copies) | `StrokeCanvas.svelte:2053`, `:2064` |
| Delete | "Delete Selected Books (n)", "Yes, Delete from Pen" | `PenMemoryDialog.svelte:242`, `:275` |
| Remove | "Remove … from the canvas (saved data is not deleted)" (✕) | `PageSelector.svelte:274` |
| Remove | "Clean up n strokes" / "Remove" (duplicate ids) | `DuplicateStrokesDialog.svelte:182` |
| Undo | "Undo" (deletions only), tooltip "Undo last deletion" | `ActionBar.svelte:195`, `:202` |
| Clear | "Clear" (unload all), "Clear" (point selection), "Clear All" (copies), "✕ Clear" (search) | `ActionBar.svelte:216`, `PointEditPanel.svelte:203`, `StrokeCanvas.svelte:2064`, `CanvasSearch.svelte` |
| Select | "Select All", "Deselect", "🎨 Decorative" (deselects), "n of m selected" | `StrokeCanvas.svelte:1890`, `:1898`, `:1967`, `:1918` |
| Tag | "🏷 Tags" (+count), popover "Selected pages" / "Page tags" / "Pages shown" | `CanvasPageTags.svelte:126`, `:142` |
| Task states | none in the Editor canvas (the Transcripts tab's) | n/a |
| Sketch (line) | "🖼 Make sketch…" | `StrokeCanvas.svelte:1978` |
| Pressure ink (`sketch` flag) | "✏️ Pressure ink (n)", "✒️ Unmark (n)", "🎚 Style…", "Pressure ink style", "✏️ n pressure ink", "sketch flag change(s)" | `SketchActions.svelte:64`, `:74`, `SketchStylePopover.svelte:53`, `StrokeCanvas.svelte:1915`, `PageSelector.svelte:162` |
| Copies | "Duplicate" (Ctrl+D), "n pasted", "Duplicated strokes (green)", "duplicated stroke(s)" | `SelectionTranscriptMenu.svelte:129`, `StrokeCanvas.svelte:1910-1912`, `:2214`, `CreatePageDialog.svelte:275` |
| Notebook / book / volume | "📚 Volume n", "➕ New Volume n", "Book Number", "book"/"books" (Strokes tab), "Book n/k" (transfer), "Select Books to Import", "Order: Book" | `StrokeCanvas.svelte:2008-2014`, `CreatePageDialog.svelte:287`, `StrokeList.svelte`, `CaptureProgress.svelte`, `BookSelectionDialog.svelte:100`, `CanvasControls.svelte:54` |
| Page | "Page n", "B388/P12", "B388 / P12", "S3/O1012/B388/P12", "Field notes / Page 12" | ED-15 |
| Load / import | "Load a day from the Timeline", "Pick pages…", "Import Strokes", "Import from Folder", "Import n Books", "Fetch notes", "Importing offline data" | `EditorEmptyState.svelte:31-33`, `PageCard.svelte:183`, `StrokeList.svelte:111`, `BookSelectionDialog.svelte:143`, `PenChip.svelte:131`, `CaptureProgress.svelte:48` |
| Library / Timeline / Editor | "Editor" (pane title), "Load a day from the Timeline", "In the Library, a page's ✎ button loads it here" | `StrokeCanvas.svelte:1877`, `EditorEmptyState.svelte:31`, `:38` |
| View | "📝 Text" / "✏️ Strokes", "📋 Copy", "Fit", "Reset View", "Layout ▾" → "Reset Layout" / "Reset Sizes", "Order Book / Date", "Filter: All / None" | `StrokeCanvas.svelte:2080`, `:2092`, `:2129-2156`, `CanvasControls.svelte:41-56`, `PageSelector.svelte:230-239` |
| Rotate | ↺ / select / ↻, "Rotate … (display only)" | `viewer/OrientationControl.svelte` |
| Time | "🕒 Set time…", "Set time for n strokes", "Apply", "Reset" | `StrokeCanvas.svelte:2027`, `RetimeDialog.svelte` |
| Export | "Export ▾" → SVG / JSON / Markdown / "⇪ LogSeq" | `StrokeCanvas.svelte:2265-2290` |
| Cancel / close / done | "Cancel" (save, retime, create page, picker, pen memory), "✕" with aria "Cancel" (save) or "Close" (others), "Close" (pen memory done, duplicates done), no "Done" anywhere | `SaveConfirmDialog.svelte:153`, `RetimeDialog.svelte:210`, `PenMemoryDialog.svelte`, `DuplicateStrokesDialog.svelte` |
| Pen | "Connect Smartpen", "Connect pen", "Pen: not connected", "Connect" | `BluetoothDevicePicker.svelte:101`, `EditorEmptyState.svelte:35`, `PenChip.svelte:115` |

---

## 4. Cross-area notes

- **Shell:** the pen chip's "Fetch notes", "Manage pen memory" and "Delete imported books from the pen"
  (`header/PenChip.svelte:131-137`) are worded in the shell. ED-07 and ED-08 propose new wording.
- **Shell:** outside the Editor, the header shows Save only (`ActionBar.svelte:257-261`). It saves canvas pages from
  any view, but nothing near it says it is the Editor's canvas being saved.
- **Shell / docs:** CLAUDE.md's "15-minute undo window" for deletion marks has no code behind it (ED-03).
- **Library:** the reader says "Mark sketch" and the dialog says "Make sketch" (ED-09). Rotate is the same
  `OrientationControl` in both, which is consistent.
- **Library:** the reader's Ink + text shows linked lines, but the Editor shows no ink roles (ED-10). Any "ink roles"
  legend should match the reader's colours.
- **Timeline:** TL-08 ("Loads add to the canvas without saying so") matches ED-14. One "added to the canvas" toast
  could serve both, and the Fetch result toast in ED-08.
- **Transcription:** the Editor's left tabs are Strokes / Transcripts / Pages (`LeftPanel.svelte:42-44`). The Pages tab
  card's "Import Strokes", "↺ Reset" and "Edit" carry the load and re-transcribe vocabulary (ED-14).
- **Transcription:** Transcribe's label (ED-16) and where a selection's transcription goes are shared with the
  Transcripts tab.
- **Settings / Maintenance:** "Clean up duplicate strokes" uses "duplicate" for strokes that share an id, while the
  Editor's Duplicate (Ctrl+D) makes copies. Renaming the Editor's verb to "copies" (ED-04) removes the clash.
- **Tags-tasks:** the canvas tags popover names pages "B388 / P12" (`CanvasPageTags.svelte:146`) while TagPages and
  tiles use notebook names (ED-15).
