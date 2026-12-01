# v4 UI/UX review: app shell, navigation and settings

Area: `src/components/layout/*`, `src/components/header/*`, `src/components/settings/*` and the Maintenance
dialogs, the print / export / log / pen / book dialogs, and how Library, Timeline, Editor and the left-panel tabs are
reached (`lib/navigation.js`, `stores/viewer.js` `navigateTo()`, `stores/view-history.js`).

Read from the code at `6f41066` (v3.30.1). Nothing was run, and no file other than this report was changed. Line
numbers are as of that commit.

The earlier review (`docs/TAGS-TASKS-UX-REVIEW.html`, Oct 2026) covered tags and tasks only. Almost none of its items
fall in this area. Its G6 ("failed tag writes are reported only in the Activity Log") is the tag-specific case of
SHELL-03 below. I haven't re-checked its other items, which belong to the tags-tasks session.

---

## 1. Summary

- **The navigation spine is sound.** Every route goes through `navigateTo()` / `openPageInLibrary()`, Back / Forward
  record from the stores, and the discard prompt has one wording in `lib/navigation.js`. The problems are at the
  edges: a native `OK / Cancel` confirm, two other wordings of "discard", and one-tab tab rows in the left panel.
- **"Save" and "Unsaved" in the header disagree.** A Library transcript draft brings up the header's capture bar,
  but its only button, Save, saves the canvas, so it sits disabled next to a lit "Unsaved" marker that can't be
  clicked (SHELL-01).
- **Feedback goes to a log almost nobody opens.** Pen connect failures, Test keys, Verify folder, Save PDF, Export to
  LogSeq and print failures write only to the Activity Log. The log is three clicks deep under Settings →
  Maintenance, opening it closes Settings, and it keeps only 50 entries (SHELL-03).
- **Settings is a 400–500 px dropdown carrying a whole app's configuration** (notebook names, volumes and types, data
  folder, LogSeq, MyScript, Claude edits, maintenance). Some settings are in odd places: the Claude edit switch sits
  under Data folder, and Pressure ink style is reachable only from the Editor's canvas toolbar although it restyles
  every view (SHELL-05, SHELL-06).
- **The pen dialogs predate the rest of the app.** They use raw NCode ids ("Book 3017", "Section 3 / Owner 1012")
  instead of notebook names, emoji titles, four words for one action (Fetch notes / Import / download / offline
  notes), and an irreversible "Delete from pen" with no hint of which books are already saved (SHELL-04).
- **There are about six dialog shells.** Close glyphs, select-all wording, Escape rules, backdrop clicks and button
  classes differ between them, and the older dialogs are 350–720 lines each. One shared shell would fix the
  inconsistencies and shrink the files (SHELL-09).
- **Shortcuts are unlisted.** `[`, Ctrl K, Alt+← / →, Ctrl F, Ctrl Shift F, Ctrl D and Page Up / Down exist only in
  tooltips or code comments (SHELL-10).
- **LogSeq export is not dead code, but it has five names.** `GraphFolderSettings` drives "⇪ LogSeq" in the Editor's
  Export menu and on Pages cards. Its section, buttons, tooltips, errors and hint each name it differently, and one
  error points to a Settings section that doesn't exist (SHELL-07).

---

## 2. Findings

Ranked by impact. Severity: **bug** (wrong or risky behaviour), **confusing**, **inconsistent**, **polish**.

### SHELL-01 · The header's Save can't save the draft that lights "Unsaved"
**Severity:** bug · **Where:** `src/lib/capture-bar.js:33-37`, `src/components/header/ActionBar.svelte:154-160`,
`src/components/layout/Header.svelte:38-69`

`shouldShowCaptureBar()` shows the bar when `viewerDirty` (a Library transcript draft) is set, but the bar's only
button outside the Editor is the canvas Save, which is disabled with "Nothing on the canvas to save". The "Unsaved"
marker beside it can't be clicked either. The user sees "Save" and "Unsaved" next to each other and neither does
anything. With a pen connected the bar also shows a Save for canvas strokes of pages that aren't on screen.

**Fix:** Don't show the capture bar for `viewerDirty` alone. The Library draft already has its own Save / Cancel in
the transcript pane. Make "Unsaved" a button that goes to the unsaved work: the draft's page, or the Editor for canvas
strokes. Outside the Editor, label the canvas button "Save canvas" so it's clear what it saves.

```
Before (Library, editing P42's transcript, nothing on the canvas)
┌──────────────────────────────────────────────────────────────────────────────┐
│ smartpen-bridge [Library|Timeline|Editor] [🔍 Search…]  ‹ ›   [💾 Save]  ● Unsaved  Print  Tasks  Pen ⚙ │
│                                                              (disabled)  (not clickable)            │
└──────────────────────────────────────────────────────────────────────────────┘
After
┌──────────────────────────────────────────────────────────────────────────────┐
│ smartpen-bridge [Library|Timeline|Editor] [🔍 Search…]  ‹ ›        [● Unsaved: P42 transcript ›]  Print  Tasks  Pen ⚙ │
└──────────────────────────────────────────────────────────────────────────────┘
   click → opens JPI Dotted P42 with its draft; with canvas changes: "● Unsaved: 3 pages on canvas ›" → Editor
   pen connected, outside the Editor: [💾 Save canvas ●]
```

### SHELL-02 · Typing in the data-folder box changes the live data folder on every keystroke
**Severity:** bug · **Where:** `src/components/settings/DataFolderSettings.svelte:81-87`,
`src/components/settings/GraphFolderSettings.svelte:77-83`, `src/stores/settings.js:69`

The text box is bound straight to the persisted `dataRoot` store, which `local-store.js` reads for every page read
and write. While you type `C:\Users\…\stroke-d`, every intermediate path is the live data folder and is saved to
localStorage. Only `on:change` (blur or Enter) verifies the folder and calls `resetForDataFolder()`. Anything that
saves in the meantime (an offline import finishing, a task tick, a Claude edit) uses the half-typed path, and the
views still show the old folder. The graph folder box works the same way.

**Fix:** Bind the box to a local draft. Apply it on Enter, on Browse… or with an explicit Use button: verify first,
then set the store, then `resetForDataFolder()`. Show "Not applied yet" while the draft differs from the live folder.

```
Before                                         After
Data folder                                    Data folder
[C:\Users\josh\Docs\stro|        ]  ← live     [C:\Users\josh\Docs\stro|        ]  [Use]
● Folder: Docs                                  ● Using: stroke-data   · not applied yet
[Browse…] [Verify] [Open in Explorer]          [Browse…] [Open in Explorer]
```

### SHELL-03 · Results and errors land only in the Activity Log
**Severity:** confusing · **Where:** `src/components/header/PenChip.svelte:36,47,57`,
`src/components/settings/MyScriptSettings.svelte:23-26`, `src/components/settings/DataFolderSettings.svelte:56-63`,
`src/components/dialog/PrintDialog.svelte:90-105`, `src/components/canvas/StrokeCanvas.svelte:1509-1534`,
`src/components/saved-pages/PageCard.svelte:79-104`, `src/stores/ui.js:74`

"Connection failed", "MyScript credentials valid!", "Data folder not accessible", "Saved PDF of 4 pages: …",
"Printing failed" and "Export to LogSeq failed" are only `log()` calls. Test keys runs inside the Settings dropdown,
but to read its result you must close Settings, reopen it, unfold Maintenance and click Activity Log, which closes
Settings again. The log keeps 50 entries, so an error from a busy session may be gone by then. The only clue that
something went wrong is the "N problems in the log" status on a folded Settings section.

**Fix:** Show each result where the action was taken: an inline status line under Test keys and Verify, a line in the
pen chip ("Couldn't connect · Try again"), and a confirmation on Save PDF ("Saved · Open folder"). Add one shared
status toast for the rest (McpEditToast and TaskToast already exist; generalise one of them). Put a red dot on the
gear while there are unread errors, with "Activity Log" as the first row of the panel. Raise the cap to a few hundred
entries.

```
Before (Settings › Handwriting recognition)    After
[Test keys]                                    [Test keys]   ✓ Keys work (MyScript answered in 0.4 s)
  … nothing visible …                          [Test keys]   ✕ MyScript refused the keys: 401 Unauthorized

Before (pen chip after a failed connect)       After
( ● Pen: not connected  [Connect] )            ( ● Couldn't connect · pen asleep?  [Try again] )
                                               ⚙• ← red dot: 2 errors since you last opened the log
```

### SHELL-04 · The pen dialogs show raw ids and allow an irreversible delete without saying what is saved
**Severity:** confusing (with data-loss risk) · **Where:** `src/components/dialog/PenMemoryDialog.svelte:148-156,
232-277`, `src/components/dialog/BookSelectionDialog.svelte:73-75,100-143`, `src/components/header/PenChip.svelte:131,137`

Every other view names notebooks by their alias ("JPI Dotted v2"). Here they are "Book 3017" or "Section 3 / Owner
1012 / Book 3017". The pen menu's hint says "Delete imported books from the pen", but the dialog never says whether a
book has been imported or saved, and both "This action cannot be undone" steps rely on the user remembering. One
action has four names: menu "Fetch notes" (hint "Import strokes stored on the pen"), dialog title "Select Books to
Import", body "Found 2 offline notes… Select which books to download", button "Import 2 Books".

**Fix:** Name books with `formatBookName()` (every volume of that NCode book, since the pen doesn't know volumes)
and keep the raw id as secondary text. In Manage pen memory, show per book whether its pages are in the data folder
("all 48 pages saved" / "12 pages not in the data folder"), and untick unsaved books by default. Pick one verb, for
example **Import from pen**, for the menu, the title and the button.

```
Before                                          After
🗑️ Manage Pen Memory                       ✕   Manage pen memory                              ✕
Select books to delete from pen memory:         Pick notebooks to delete from the pen:
Select All | Deselect All  (1 selected)         Select all · Select none   (1 selected)
☑ Book 3017                                     ☑ JPI Dotted (v1, v2)        ✓ all 96 pages saved
  Section 3 / Owner 1012                           NCode 3017
☐ Book 388                                      ☐ Site notebook              ⚠ 12 pages not saved yet
  Section 3 / Owner 27                             NCode 388
⚠️ This will permanently delete…                 Deleting can't be undone. Import unsaved pages first.
        [Cancel] [Delete Selected Books (1)]                         [Cancel]  [Delete 1 notebook]
```

### SHELL-05 · Settings is a dropdown carrying a whole app's configuration
**Severity:** confusing · **Where:** `src/components/header/SettingsDropdown.svelte:84-146,189-200`,
`src/components/books/BooksTab.svelte` (500 lines, embedded)

The gear opens a 400–500 px popover capped at 70 vh. It holds the pen, every notebook's name, type and volume rows
(BooksTab, built for a full-height panel), two folder pickers, MyScript keys, the Claude switch and four maintenance
tools. A click outside closes it, half-typed fields included. Every maintenance tool closes it to open a modal on top.
Settings is now the only home for notebook names and volumes, so this is in daily use, not a set-once panel.

**Fix:** Make Settings a modal (or a right-pane page) with a section list on the left: **Pen · Notebooks · Data
folder · Handwriting (MyScript) · LogSeq export · Claude · Display · Maintenance**. Each section keeps its one-line
status. Clicking outside no longer closes it, Escape does. The Activity Log becomes a section of its own, not a modal
over a closed dropdown.

```
Before (gear popover, 70vh, scrolls)            After (Settings modal)
┌ Settings ──────────────── ✕ ┐                 ┌ Settings ─────────────────────────────────────── ✕ ┐
│ ▸ Pen   remembers Lamy…     │                 │ Pen              │ Notebooks                         │
│ ▾ Notebooks names and vol…  │                 │ Notebooks      ● │ JPI Dotted     Work ▾  96 pages ✎│
│   v1 JPI Dotted Work 48 pp ✎│                 │ Data folder      │   v1 · v2 (capturing)            │
│   v2 …                      │                 │ Handwriting    ⚠ │ Site notebook  —    ▾  31 pages ✎│
│ ▸ Data folder  stroke-data  │                 │ LogSeq export    │                                   │
│ ▸ Publish to LogSeq  off    │                 │ Claude           │ Capture into:  [Volume 2 ▾]       │
│ ▸ Handwriting…  ✓ keys set  │                 │ Display          │                                   │
│ ▸ Maintenance  2 problems…  │                 │ Activity log   2 │                                   │
└─────────────────────────────┘                 └──────────────────┴───────────────────────────────────┘
```

### SHELL-06 · Two settings are in the wrong place: the Claude switch and Pressure ink style
**Severity:** inconsistent · **Where:** `src/components/settings/DataFolderSettings.svelte:112-120`,
`src/components/canvas/SketchStylePopover.svelte:49-61`, `src/components/settings/SketchStyleSettings.svelte:1-10`

"Allow Claude to edit transcripts" is a security-relevant switch tucked under Data folder below the folder hint, and
no section heading shows whether it's on. Pressure ink style (min/max width, response, pen calibration) is a display
preference that restyles every view, the Library and Timeline included, yet it lives in a component under
`settings/` that only the Editor's canvas toolbar can open.

**Fix:** Give Claude its own section with status "on · edits allowed" / "off · read-only". Show Pressure ink style
under Settings → Display too (the same component), and keep the canvas popover as a shortcut to it.

```
Before                                          After
▾ Data folder  stroke-data                      ▸ Data folder   stroke-data
  [path] [Browse…] [Verify] [Open]              ▸ Claude        off · read-only
  Pages are saved to <folder>/pages/…           ▸ Display       Pressure ink: Fine pen
  ☐ Allow Claude to edit transcripts              ▾ Display
  Lets the smartpen-bridge MCP…                     Pressure ink style  [preview ~~~~]  min ▭ max ▭
(Pressure ink style: Editor › canvas toolbar only)  Paper backgrounds, Times on hover (also in View ▾)
```

### SHELL-07 · LogSeq export has five names, and one error points to a section that doesn't exist
**Severity:** inconsistent · **Where:** `src/components/header/SettingsDropdown.svelte:133-134`,
`src/components/settings/GraphFolderSettings.svelte:76,104`, `src/components/canvas/StrokeCanvas.svelte:1510,2287,2290`,
`src/components/saved-pages/PageCard.svelte:80,192,197`, `src/lib/storage/publish-graph.js:66`

It's live code, not a LogSeq-era leftover: it publishes chosen strokes as JPI Tools plugin assets. But the section
is "Publish to LogSeq", the warnings say "choose one in Settings → Publish to LogSeq Graph" (no such section), the
buttons are "⇪ LogSeq", the tooltips say "Publish…", progress says "Exporting…", the log says "Export to LogSeq
failed", the hint says "Target for Export to LogSeq", and the section status is "off" when no folder is set.

**Fix:** Pick one name. I suggest **Send to LogSeq**: button "⇪ Send to LogSeq", section "LogSeq export", status "not
set" / the graph folder's name, and every message pointing to "Settings → LogSeq export". Ask Josh whether v4 keeps
the feature at all. If it doesn't, drop the section and both buttons together.

```
Before                                          After
Settings: ▸ Publish to LogSeq   off             Settings: ▸ LogSeq export   not set
Export ▾: ⇪ LogSeq                              Export ▾: ⇪ Send to LogSeq
warning: "…Settings → Publish to LogSeq Graph"  warning: "Set a graph folder in Settings → LogSeq export"
```

### SHELL-08 · Discard prompts use native OK / Cancel and three wordings
**Severity:** inconsistent · **Where:** `src/lib/navigation.js:19`, `src/stores/viewer.js:307-324`,
`src/stores/view-history.js:96-106`, `src/components/viewer/TranscriptPane.svelte:119`,
`src/components/dialog/TranscriptionEditorModal.svelte:311`, `src/components/header/ActionBar.svelte:85`

Every route asks with `window.confirm`, whose buttons are OK and Cancel, so "Discard them?" makes OK destroy the
edits and Cancel keep them. The same idea is worded three ways: "You have unsaved transcript edits. Discard them?",
"Discard your transcript edits?" and "Discard your edits to this transcription?". The rest of the app uses its own
styled dialogs with clear verbs and dark-red destructive buttons.

**Fix:** One small in-app confirm (`confirmDiscard()`, promise-based) with the buttons **Keep editing** (default,
Enter) and **Discard edits** (destructive style). Keep `DISCARD_PROMPT` as its single text and pass it in through the
existing `confirm` injection, so the tests stay as they are. Use the same component for Clear canvas ("Clear canvas"
/ "Keep").

```
Before (native)                                 After
┌──────────────────────────────────────┐        ┌ Unsaved transcript edits ─────────────────┐
│ You have unsaved transcript edits.   │        │ Your edits to JPI Dotted P42 aren't saved. │
│ Discard them?                        │        │                                            │
│                     [ OK ] [Cancel]  │        │            [Keep editing] [Discard edits] │
└──────────────────────────────────────┘        └────────────────────────────────────────────┘
```

### SHELL-09 · Six dialog shells with different glyphs, wording and Escape rules
**Severity:** inconsistent · **Where:** `src/components/dialog/PenMemoryDialog.svelte` (723 lines),
`BluetoothDevicePicker.svelte` (483), `ExportSvgDialog.svelte` (425), `ActivityLogDialog.svelte` (374),
`BookSelectionDialog.svelte` (348), `PrintDialog.svelte`, `ConvertTaskBoxesDialog.svelte`, `DuplicateStrokesDialog.svelte`,
`RelinkOldDialog.svelte`

| Pattern | Variants found |
|---|---|
| Title | emoji ("🩺 Activity Log", "🗑️ Manage Pen Memory", "📚 Select Books to Import", "⚠️ Permanently Delete…", "❌ Error") vs plain ("Print", "Export SVG", "Clean up duplicate strokes"); Title Case vs sentence case |
| Close glyph | `×` (BookSelection, Bluetooth), `&times;` with title "Cancel" (ExportSvg), `✕` (the rest); RelinkOld uses class `x` |
| Select all | "Select All \| Select None" (BookSelection:111-113) vs "Select All \| Deselect All" (PenMemory:203-205) |
| Escape | ignores `defaultPrevented` (ActivityLog:68, ConvertTaskBoxes:93, DuplicateStrokes:106); PenMemory only in its selection step; Bluetooth not while connecting; Print backs out of Enlarge first |
| Backdrop click | closes Print (losing ad-hoc picks unless saved as a list), ActivityLog, ExportSvg and PenMemory's selection step; the others don't |
| Button classes | `btn-secondary/btn-primary`, `btn-cancel/btn-confirm` (ExportSvg), `sec/pri` (RelinkOld), `btn-danger` vs the `--destructive` token |
| Ellipses | "Connecting...", "Loading books from pen...", "Please wait..." (three dots) vs "Saving…", "Scanning…" (…) |

**Fix:** One `Dialog.svelte` shell (header title, ✕ close, body slot, footer slot, `aria-modal`, Escape with
`defaultPrevented` respected, `busy` blocks closing, backdrop click closes only dialogs with nothing to lose) and one
`SelectAllBar` ("Select all · Select none · n selected"). Sentence-case titles without emoji, "…" everywhere,
destructive buttons on `--destructive`. Moving the older dialogs onto it should take each under ~300 lines.

```
Before                                          After (every dialog)
📚 Select Books to Import              ×        Import from pen                              ✕
Select All | Select None  (2 selected)          Select all · Select none   2 selected
   [Cancel] [Import 2 Books]                                       [Cancel]  [Import 2 notebooks]
🗑️ Manage Pen Memory                   ✕        Manage pen memory                            ✕
Select All | Deselect All                       Select all · Select none
```

### SHELL-10 · Keyboard shortcuts aren't listed anywhere
**Severity:** confusing · **Where:** `src/lib/left-panel.js:62-67` (`[`), `src/lib/global-search.js:280` (Ctrl K),
`src/lib/view-history.js:104` (Alt+← / →), `src/components/canvas/StrokeCanvas.svelte:241,306-313` (Ctrl F, Delete,
Ctrl D), `src/components/dialog/PrintPreview.svelte:139-141` (Page Up / Down)

Ctrl K has a `kbd` hint in the field and `[` / Alt+← appear in tooltips. Ctrl Shift F, Ctrl D, Delete for strokes,
Escape to clear and Page Up / Down in the print preview are found only by accident. The destinations have no
shortcut, and canvas Undo (deletions only) has no Ctrl Z.

**Fix:** A "Keyboard shortcuts" sheet opened with `?` (standing down while typing, like `[`) and from the Settings
panel, grouped Everywhere / Library / Editor / Dialogs. Consider Ctrl+1 / 2 / 3 for Library / Timeline / Editor
(through `navigateTo()`) and Ctrl Z for the canvas's Undo deletion.

```
After (press ?)
┌ Keyboard shortcuts ─────────────────────────────────────── ✕ ┐
│ Everywhere            Library reader        Editor            │
│ Ctrl K  Search        ← →   Turn page       Ctrl F  Find      │
│ Alt ← → Back/Forward  Esc   Clear highlight Ctrl⇧F Transcripts│
│ [       Fold panel                          Del     Delete    │
│ Ctrl 1/2/3 Library/   Print preview         Ctrl D  Duplicate │
│        Timeline/Editor PgUp/PgDn Sheet      Ctrl Z  Undo delete│
└───────────────────────────────────────────────────────────────┘
```

### SHELL-11 · Library and Timeline show a tab row with one tab, and the Library tab renames itself
**Severity:** confusing · **Where:** `src/lib/left-panel.js:85-129`, `src/components/layout/LeftPanel.svelte:51-53,87-113`

`CONTEXT_TABS` gives the Library one tab, `contents`, whose label changes with the view (Contents / Groups / Tags), and
the Timeline one tab, `dates`, labelled Days. A tab strip with one tab can't be switched, so it reads as a selected
tab with its siblings missing, and the label changes under the user when they open Tasks or a tag. The collapsed rail
offers one icon that only expands the panel.

**Fix:** Keep the ids. When a destination has a single tab, render a panel heading instead of a tablist ("Contents",
"Task groups", "Tags", "Days"), with the collapse chevron on the same line. Keep the tab row for the Editor's three
tabs. "Groups" is vague on its own, so "Task groups" is clearer.

```
Before (Library › Tasks)                        After
┌ Groups ─────────────────── ‹ ┐                ┌ TASK GROUPS                 ‹ ┐
│ ═══════                      │                │ By project · By person      │
│ …                            │                │ …                           │
Before (Timeline)                               After
┌ Days ───────────────────── ‹ ┐                ┌ DAYS                        ‹ ┐
```

### SHELL-12 · The header's Print adds the Editor selection to the print list as a side effect
**Severity:** confusing · **Where:** `src/components/header/PrintListButton.svelte:15-19`,
`src/components/dialog/PrintDialog.svelte:143-150,165`

In the Editor with strokes selected, clicking Print first adds the selection to the session print list, then opens
it. Cancel doesn't take it out, so the next Print from the Library still carries Editor strokes. The dialog itself
also offers the selection in its left column, so the auto-add is redundant. There are also two list models: a dialog
opened from a page ("Print", with "Save as print list") and the header's list ("Print list", with "Clear list").

**Fix:** Open the list without adding anything. In the Editor the dialog's left column already starts with "Selected
strokes", so add one click: "+ Add selection (12 strokes, 2 pages)". Name the header button by what it opens: "Print
list" when it has a badge, "Print…" when empty.

```
Before (Editor, 12 strokes selected)            After
[🖨 Print]  → list now has 2 selection items     [🖨 Print…] → list unchanged
             (still there after Cancel)          Left column: Selected strokes  [+ Add 12 strokes (2 pages)]
```

### SHELL-13 · The canvas bar's Delete and Clear share an icon, and Undo is "Undo deletion" only
**Severity:** confusing · **Where:** `src/components/header/ActionBar.svelte:174-218,221-240`

Delete (mark selected strokes) and Clear (empty the canvas, saved pages untouched) both use a trash can, one with
two lines and one without. "Undo" undoes only the last deletion mark: not a retime, a point edit or a Clear.
"Transcribe 3/120" puts untranscribed over total with nothing saying so.

**Fix:** Give Clear a distinct icon (canvas with an ✕, or a broom) and the label "Clear canvas". Rename Undo to "Undo
delete". Write the Transcribe count as "Transcribe 3 new" and keep the "of 120" for the tooltip.

```
Before                                                    After
[💾 Save●] [🗑 Delete 4] [↶ Undo] [🗑 Clear] │ [✎ Transcribe 3/120]
[💾 Save●] [🗑 Delete 4] [↶ Undo delete] [⌫ Clear canvas] │ [✎ Transcribe 3 new]
```

### SHELL-14 · The header mixes navigation, actions and status without grouping
**Severity:** polish · **Where:** `src/components/layout/Header.svelte:41-75`, `src/App.svelte:222-232`

Left to right: app name, the Library / Timeline / Editor switch, search, Back / Forward, (gap), the capture bar,
Unsaved, Print, Tasks, pen chip, gear. Tasks is a navigation target (it opens Library › Tasks) styled as a pill next
to Print, an action. Clicking Library while in the Library goes home: the button's behaviour changes and only its
title says so. Back / Forward sit after the search field, away from the switch they go with.

**Fix:** Group into three clusters: **where** (‹ › then Library · Timeline · Editor, then Tasks as a fourth target
with its count), **find** (search, centred), **do / status** (Unsaved, Save, Print, pen, gear). The app name can go
(the window title has it) to make room at 1200 px.

```
Before
smartpen-bridge [Library|Timeline|Editor] [🔍 Search… Ctrl K] ‹ ›        [Save] ●Unsaved (Print) (Tasks 7) (●Lamy 80%) ⚙
After
‹ › [Library|Timeline|Editor|Tasks 7]      [🔍 Search… Ctrl K]      ●Unsaved › [Save] (🖨 Print) (●Lamy 80%) ⚙
```

### SHELL-15 · The search hint leaves out tag facets, and page names differ inside one result list
**Severity:** polish · **Where:** `src/components/layout/SearchResults.svelte:64-66,91,99`,
`src/components/layout/SearchField.svelte:22-23`

The empty-field hint lists text, dates, notebook names, "a tag" and `has:sketch`, but not the facets that exist
(`person:`, `topic:`, `project:`, `type:person`, `is:job`, `is:proposal`). The placeholder says "notes, dates,
notebooks". In one list, page rows read "JPI Dotted · P42" and sketch rows read "JPI Dotted p.42 · #3".

**Fix:** Add one line of facet examples, clickable to insert, and make the placeholder "Search notes, tags, dates,
notebooks…". Use "P42" everywhere (the crumb and print list already do).

```
Before                                                    After
Search transcribed text, a date (…), a notebook name,     Text, a date (Oct 14, yesterday), a notebook, a tag.
a tag, or has:sketch for sketches.                        Filters: person:tom  project:5444-006  is:job  has:sketch
SKETCH Floor plan  JPI Dotted p.42 · Oct 3 · #3           SKETCH Floor plan  JPI Dotted P42 · Oct 3 · #3
```

### SHELL-16 · Claude's edit toast uses internal ids and offers no way to the page
**Severity:** polish · **Where:** `src/stores/mcp-edits.js:32,142`, `src/components/layout/McpEditToast.svelte:26-31`

"Claude edited B3017/P180: 2 changed, 1 inserted" uses the folder key, not the notebook name, and disappears after 6
s with no way to open the page to check the edit.

**Fix:** Use `formatBookName()` in the toast text (keep `B3017/P180` in the MCP's own replies) and add an **Open**
button that calls `openPageInLibrary()`.

```
Before                                          After
┌ Claude edited B3017/P180: 2 changed, 1 inserted ✕ ┐   ┌ Claude edited JPI Dotted P180: 2 changed, 1 inserted  [Open] ✕ ┐
```

---

## 3. Vocabulary table

User-visible labels in this area for the cross-cutting concepts. Paths are under `src/`.

| Concept | Label / verb | Where |
|---|---|---|
| Save | "Save" · "Saving…" | `components/header/ActionBar.svelte:167` |
| Save | aria "Save changes" / "Save strokes and transcription" / "Save strokes" | `components/header/ActionBar.svelte:62-64` |
| Save | tooltip "You have unsaved changes — click to save (…)" | `components/header/ActionBar.svelte:67` |
| Save | "Save PDF…" · "Saving…" | `components/dialog/PrintDialog.svelte:168` |
| Save | "Save as print list" | `components/dialog/PrintDialog.svelte:149` |
| Save | "Save name" (✓) | `components/books/BooksTab.svelte:222` |
| Unsaved | "Unsaved" · "Unsaved strokes and transcript edits" / "Unsaved transcript edits" / "Unsaved changes on the canvas" | `components/layout/Header.svelte:62-67` |
| Discard | "You have unsaved transcript edits. Discard them?" | `lib/navigation.js:19` |
| Discard / clear | "The canvas has unsaved changes. Clear it anyway and lose them?" | `components/header/ActionBar.svelte:85` |
| Edit | "Allow Claude to edit transcripts" | `components/settings/DataFolderSettings.svelte:114` |
| Edit | "Claude edited B…/P…: …" | `stores/mcp-edits.js:142` |
| Edit / rename | "Rename B…" / "Name B…" (✎) · "Name this notebook…" | `components/books/BooksTab.svelte:242,219` |
| Transcribe | "Transcribe n/m" · "Transcribing…" · "Transcribed ✓" | `components/header/ActionBar.svelte:233-239` |
| Transcribe | "Handwriting recognition" (section) · "Test keys" | `components/header/SettingsDropdown.svelte:138`, `components/settings/MyScriptSettings.svelte:57` |
| Transcript | "Transcripts" (tab, id `transcription`) | `components/layout/LeftPanel.svelte:43` |
| Transcript | View "Show: Strokes · Transcript · Ink + text" | `components/layout/ViewMenu.svelte:69-77` |
| Transcript | Print "Print: Strokes · Transcript · Both" | `components/dialog/PrintOptions.svelte:25` |
| Transcript | "Browse every transcript in Transcripts → Search" | `components/layout/SearchResults.svelte:125` |
| Relink | "Relink old transcripts…" | `components/settings/MaintenanceSettings.svelte:59` |
| Relink | dialog "Relink old transcripts" · "Run on n pages" · "Review" · "Stop" | `components/dialog/RelinkOldDialog.svelte:85,147,130,143` |
| Delete | "Delete" (strokes) · "Delete selected strokes" | `components/header/ActionBar.svelte:188,180` |
| Delete | "Undo" = "Undo last deletion" | `components/header/ActionBar.svelte:195-202` |
| Delete / clear | "Clear" = "Clear canvas" | `components/header/ActionBar.svelte:209-216` |
| Delete | "Delete Selected Books (n)" · "Yes, Delete from Pen" · "Deletion Complete" | `components/dialog/PenMemoryDialog.svelte:242,275,296` |
| Delete / remove | "Remove this name" (✕) | `components/books/BooksTab.svelte:251` |
| Remove | print list "Leave this page out" (✕) · "Clear list" | `components/dialog/PrintPageList.svelte:75`, `components/dialog/PrintDialog.svelte:146` |
| Clear | Activity Log "Clear" | `components/dialog/ActivityLogDialog.svelte:113-119` |
| Clean up | "Clean up duplicate strokes…" | `components/settings/MaintenanceSettings.svelte:68` |
| Forget | "Forget <pen>" | `components/header/SettingsDropdown.svelte:113` |
| Tag | search group "Tags" · "open the tag's pages" | `components/layout/SearchResults.svelte:38,107` |
| Tag | crumb "Tag: beam" · "Untagged" · "Suggestions" · "Manage tags" | `components/layout/PaneToolbar.svelte:58` |
| Tag | left tab "Tags" | `lib/left-panel.js:129` |
| Task | header "Tasks" · "Tasks: n open" | `components/tasks/TasksButton.svelte:11,16` |
| Task | left tab "Groups" (beside Tasks) | `lib/left-panel.js:129` |
| Task | "Convert task boxes…" · "…become TODO / DONE" | `components/settings/MaintenanceSettings.svelte:50,54` |
| Sketch | search "SKETCH" badge · "Sketches" group · `has:sketch` | `components/layout/SearchResults.svelte:89,38,65` |
| Sketch | "Pressure ink style" | `components/canvas/SketchStylePopover.svelte:61` |
| Notebook | "Notebooks" (settings section) · "names and volumes" | `components/header/SettingsDropdown.svelte:119` |
| Notebook | "Sort by notebook" · "Pick pages from the notebooks on the left." | `components/dialog/PrintPageList.svelte:55`, `components/dialog/PrintDialog.svelte:153` |
| Notebook | search "Notebooks" · "Open the notebook's pages" | `components/layout/SearchResults.svelte:38,112` |
| Book | "Book 3017" · "Section n / Owner n" | `components/dialog/PenMemoryDialog.svelte:149-155` |
| Book | "Select Books to Import" · "Section / Owner / Book" · "Import n Books" | `components/dialog/BookSelectionDialog.svelte:100,74,143` |
| Book | "Delete imported books from the pen" | `components/header/PenChip.svelte:137` |
| Book | "B3017" in tooltips and Claude toast | `components/books/BooksTab.svelte:242`, `stores/mcp-edits.js:32` |
| Volume | "Volume n" · "➕ Start Volume n" · "v1" · "capturing" | `components/books/BooksTab.svelte:200-208,211,230` |
| Page | "P42" (crumb, search pages) · "p.42" (search sketches) · "Page 42" (Export SVG) · "pp" (Notebooks) | `components/layout/SearchResults.svelte:99,91`, `components/dialog/ExportSvgDialog.svelte:64`, `components/books/BooksTab.svelte:236` |
| Page | left tab "Pages" (id `saved-pages`) | `components/layout/LeftPanel.svelte:44` |
| Page | View "Pages: Spread · Single" | `components/layout/ViewMenu.svelte:84-89` |
| Library / Timeline / Editor | "Library" · "Timeline" · "Editor"; active Library = "Library home" | `lib/navigation.js:16`, `App.svelte:229` |
| Library | crumb "Library" ("Back to all notebooks" / "Back to the Library") | `components/layout/PaneToolbar.svelte:70,76,89` |
| Timeline | left tab "Days" (id `dates`) | `components/layout/LeftPanel.svelte:47` |
| Back / Forward | "Back to … (Alt+←)" / "Forward to … (Alt+→)" | `components/header/HistoryButtons.svelte:19-20` |
| Pen | "Pen: not connected" · "Connect" · "Connecting…" · "Authorizing…" | `components/header/PenChip.svelte:115,121,112` |
| Pen | "Connect to SmartPen via Bluetooth" vs dialog "Connect Smartpen" | `components/header/PenChip.svelte:120`, `components/dialog/BluetoothDevicePicker.svelte:101` |
| Pen | "Fetch notes" · "Import strokes stored on the pen" · "Manage pen memory" · "Disconnect" | `components/header/PenChip.svelte:131,137,151` |
| Pen | "Connect straight to my last pen" | `components/header/SettingsDropdown.svelte:102` |
| Export | "Export SVG" · "Export n Files" | `components/dialog/ExportSvgDialog.svelte:78,154` |
| Export (LogSeq) | "Publish to LogSeq" (section) · "⇪ LogSeq" · "Exporting…" · "Settings → Publish to LogSeq Graph" | `components/header/SettingsDropdown.svelte:133`, `components/canvas/StrokeCanvas.svelte:2290,1510` |
| Print | header "Print" · title "Print list" / "Print" · "Print…" · "Printing…" | `components/header/PrintListButton.svelte:30`, `components/dialog/PrintDialog.svelte:131,167` |
| Rescan | "Rescan data folder" · "Scanning…" | `components/header/SettingsDropdown.svelte:128` |
| Cancel / Close | "Cancel" (Print, ExportSvg, Bluetooth, BookSelection, PenMemory) | `components/dialog/PrintDialog.svelte:165` et al. |
| Cancel / Close | "Close" (ActivityLog, PenMemory success / error; Convert / Duplicates / RelinkOld after a run) | `components/dialog/ActivityLogDialog.svelte:148`, `components/dialog/ConvertTaskBoxesDialog.svelte:165` |
| Cancel / Close | ✕ "Close" / × / &times; titled "Cancel" | `components/dialog/ExportSvgDialog.svelte:79` |
| Cancel | "Cancel" (✕, alias edit) | `components/books/BooksTab.svelte:223` |
| Done / try again | "Try Again" | `components/dialog/PenMemoryDialog.svelte:343` |
| Select | "Select All \| Select None" vs "Select All \| Deselect All" | `components/dialog/BookSelectionDialog.svelte:111-113`, `components/dialog/PenMemoryDialog.svelte:203-205` |
| Activity Log | "Activity Log" (button, dialog title with 🩺) · "see the Activity Log" | `components/settings/MaintenanceSettings.svelte:41`, `components/dialog/ActivityLogDialog.svelte:82`, `components/dialog/ConvertTaskBoxesDialog.svelte:121` |

---

## 4. Cross-area notes

- **Editor:** `StrokeCanvas.svelte` holds the Export menu (SVG, JSON, Markdown, ⇪ LogSeq) and the LogSeq export
  handler at ~2,810 lines; the Export menu and its handlers would be a natural first split.
- **Editor:** "Pressure ink" (the stored `sketch` flag) and "sketch lines" (`kind: "sketch"`) both say "sketch" in
  places (`SketchStyleSettings.svelte:2-5` still says "Mark as Sketch"); worth a pass over the canvas labels.
- **Editor / Pages tab:** `SavedTranscriptEditor.svelte:50-102` reports with five native `alert()`s, the only
  `alert()` calls in the app.
- **Library:** the Library home's ⋯ menu also has Rescan; keep its label identical to Settings' "Rescan data folder".
- **Library:** the reader's print entry and the grid's Select bar open `openPrintDialog(pages)` (not the list); see
  SHELL-12 for the two-model confusion.
- **Tags-tasks:** TagManager uses four native `window.confirm`s (`TagManager.svelte:80,93,101,106`). SHELL-08's in-app
  confirm would fit them.
- **Transcription:** `TranscriptionEditorModal.svelte:311` says "Discard your edits to this transcription?" and the
  Library pane says "Discard your transcript edits?". One wording would do (SHELL-08).
- **Timeline:** `TimelineFeed.svelte:276` asks a large-load question with `window.confirm`.
- **All areas:** the `BooksTab` footnote (`BooksTab.svelte:258-262`) sends users from Settings to "the Volume menu
  above the canvas". Check that the Editor still labels it "Volume".
- **Docs:** stale comments say "Settings → Troubleshooting" (`ActivityLogDialog.svelte:5`, `LeftPanel.svelte:5`); the
  section is Maintenance.
