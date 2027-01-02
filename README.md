# smartpen-bridge

A Windows desktop app (Electron) for reading, finding and editing your handwritten
notes from a NeoSmartpen (Lamy Safari). It captures strokes from the pen over
Bluetooth, transcribes them with MyScript, and keeps every page as a plain JSON file
in a folder you choose: `<data folder>/pages/B###/P##.json`.

> **Reading first (since v3.0.0, October 2026).** The app opens on your writing, not on an
> empty canvas. Three destinations, **Library**, **Timeline** and **Editor**, replace
> the old Book View / Books / Timeline modes; the Library opens on your notebooks;
> a header search (Ctrl K) finds pages by text, date or notebook. Your data folder
> opens unchanged: PageDoc files stay at version `"2.0"` (current release: v4.8.0). The repository is still
> called `smartpen-logseq-bridge` for history's sake; v1 stored notes in LogSeq, v2
> moved them to the local folder.

## Quick start

1. Build the installer (`npm install && npm run electron:build:win`, output in
   `release/`) or run from source (`npm install && npm run dev`).
2. Settings (gear) → **Data Folder** → Browse, and pick a folder, e.g.
   `Documents/stroke-data`. An existing folder from v2 works as it is.
3. Click **Connect** in the header and pair your pen in the Bluetooth dialog.
4. Write. On the **Timeline** your ink shows as you write it, at the end of today; from the Library it
   switches to the **Editor**. Click **Save** when done.
5. Optional: add your MyScript keys (Settings → MyScript Configuration) to
   transcribe handwriting. The free tier allows 2,000 requests a month.

## Finding your way around

The header holds the three destinations, the search field, an **Unsaved** marker
when anything is unsaved, the pen chip (state, battery, Connect; with the pen
connected, click its name to manage pen memory) and Settings. The capture bar
(Save, Undo, Delete, Clear, Transcribe, Fetch Notes) appears only when there is
capture work: in the Editor, with the pen connected, or with unsaved work.
The left panel follows the destination and folds to a rail with the chevron or `[`.

### Library: read your notebooks
- **Home**: a card per notebook, with a fan of its most recently written pages, page
  count, when it was written, a **Vol 2** badge for a second volume, and how much is
  transcribed. Sort by Recently written, Name or Most pages. **Recent pages** shows
  what you last opened.
- **A notebook**: every page as a thumbnail, with the day it was written, ✓ when
  transcribed, and its tags. **Go to page** takes `42`, `P42` or `151b`.
- **Tags** (3.1): tag a page beside it in the reader (keywords like `beam`, or project
  numbers like `P2026-141` / `2327-018`); project numbers found in a page's transcript
  are suggested with the line they came from (✓ adds, ✕ dismisses). **Group by Tag**
  on the home shows a card per tag, plus Untagged. Any page grid filters by tag
  (Any / All) and **Select** tags or untags many pages at once. **Suggestions (n)**
  on the home reviews every suggested number at once. Settings → Tags → **Manage Tags**
  renames, merges and deletes tags. Tags are saved as you go, beside your pages, and never
  change a page.
- **Tasks** (3.4; WAITING 3.4, CANCELLED 3.5): a ☐ / ☑ (or `TODO` / `DONE`) written
  on paper becomes a task when transcribed. The header's **Tasks** button, or the home's
  Tasks card, lists every task as Open / Waiting / Done / Cancelled / All, grouped by
  project, date or notebook, with a search box; a row's page link opens the reader on
  that line. Tick tasks in the reader's transcript; ⋯ sets WAITING / CANCELLED, **Not a
  task** or **Make task** (Undo in the toast). Ticking never changes the ink.
- **Print** (3.8, preview 3.9): header **Print**, a page's printer menu or **Print…** in a
  page grid's Select bar. Strokes, Transcript or Both, Auto / 1 / 2-up layout on Letter,
  A5 or Tabloid, line width in millimetres, a live PDF preview; **Save PDF** or send to a
  printer. The print list can mix notebooks. The Editor's Export ▾ → **Print
  selection…** prints only the selected strokes.
- **Reading a page**: a two-page spread or a single page, as **Strokes**,
  **Transcript** or **Ink + text** (View ▾). Zoom and Fit act on both pages; ← / →
  turn pages. The header says when each page was written; hover a day chip to light
  that day's ink, click it to open that day in the Timeline. With **Times** on
  (View ▾), hovering ink shows when it was written.
- **Transcripts**: edit in place (Tab / Shift+Tab indent), **Copy all** as LogSeq
  markdown, or copy one line and everything under it.
- **Rotate** a page written sideways with the control on its corner (display only).
- **Load into Editor** (the pencil in a page's header) puts the page on the canvas.
- The **Contents** tab in the left panel lists every notebook and page.

### Timeline: read by date
The writing in a date range as one scrolling feed, a card per sitting (writing with
no pause longer than 20 minutes). The date strip at the top shows the days with ink: **Month / Year / All** zoom it
(so does the mouse wheel), drag on it to pick a range, and the date button beside it picks a month, a year or a span.
**Today** sits above the month at the left. **Filter** narrows by notebook, type or tag. **Transcript** shows each
sitting's text beside its ink, and **Points to today** lists notes written on other days that point at this one. A
card's page name opens it in the Library; ⋯ loads a sitting, a day or the whole range into the Editor. **N open** on a
card lists that page's open tasks, to tick or set WAITING / CANCELLED in place.

**Writing with the pen connected** shows a live window below today's cards, with each line as you write it. **Transcribe**
sends that ink to MyScript without underlines, boxes and circles, then opens the transcript for you to correct;
**Apply**, then **Save…**, writes it. Settings → Pen can switch to the Editor instead.

### Editor: capture and edit
The live canvas. Strokes from the pen, Fetch Notes (pen memory), pages loaded from
the **Pages** panel (the Editor's left rail; closed until opened), or a Library / Timeline load all land here.
- Select: drag a box (Ctrl adds, Shift removes), Ctrl/Shift+click single strokes,
  Ctrl+A for everything visible.
- Duplicate (Ctrl+D), drag duplicates, and **Create page** from them.
- Delete strokes (marked until Save; 15-minute undo), **Edit Points** to remove or
  **Snap** a stray point (a pen tap that draws a line to the page corner),
  **Decorative** to filter boxes and underlines.
- **Set time…** (3.6) shifts the selected strokes in time, for ink written while the
  pen's clock was wrong.
- Pan with Alt+drag, zoom with Ctrl+scroll; drag page labels to move pages and
  corner handles to resize them (display only).
- **Transcribe** selected strokes or the whole canvas with MyScript; review the
  result in the Transcripts tab.
- **Save** writes each page atomically and append-only: only strokes you deleted are
  removed from disk, and new strokes are de-duplicated by id. The save dialog shows
  exactly what changes per page.
- Export: SVG, JSON or Markdown, and **Export to LogSeq** (see below).

### Search
- **Header field / Ctrl K** (any destination): words in transcripts, dates (`Oct 14`,
  `2026-10-14`, `10/14`, `yesterday`), notebook names and tags. Results are grouped
  Tags / Pages / Notebooks / Days. **Enter** opens the page in the Library (and lights the matching
  line where the page's line links are reliable), a notebook's pages, or a day in
  the Timeline; **Shift+Enter** loads a page into the Editor; **Esc** closes.
- **Transcripts → Search** in the left panel (Ctrl+Shift+F in the Editor) lists every
  transcribed page with Import and Open buttons.
- **Ctrl+F** in the Editor finds a page that is already on the canvas and pans to it.

### Notebooks and volumes
Settings → **Notebooks** names each notebook and, when two physical notebooks share
an NCode book id, says which volume new writing goes to. A volume is its own
notebook everywhere (folder `B388v2`).

### Export to LogSeq (optional)
Settings → **Publish to LogSeq** → choose your graph folder (the JPI Tools
plugin, v1.9.66+, renders the sketches). **Export to LogSeq** in the Editor
publishes only the strokes you select, adds to what the page already has, and never
includes the transcript. LogSeq does not need to be running.

## Data folder

```
<data folder>/pages/
  B3017/P42.json        one PageDoc per pen page (P151b.json: a variant page)
  B388v2/P1.json        volume 2 of NCode book 388
  _aliases.json         notebook names
  _volumes.json         active volume per NCode book
  _orientation.json     page rotations (display only)
  _tags.json            page tags and dismissed suggestions (display only)
  _retimed.json         pen stroke ids retimed away (not a cache: keep it)
  _timeline.json        capture-date index (a cache; safe to delete)
```

Writes are atomic (`.tmp`, rename, fsync). Settings and display preferences live in
the app's local storage; strokes and transcripts live only in the PageDocs. The
format is in [docs/LOCAL-STORAGE-PIVOT-SPEC.md](docs/LOCAL-STORAGE-PIVOT-SPEC.md) and
[CLAUDE.md](CLAUDE.md). A v1 LogSeq export can be imported with
`node scripts/migrate-from-logseq.cjs <folder-of-md-files> <data folder>`.

## Development

```bash
npm install
npm run dev              # Vite dev server on localhost:3000; opens the Electron window on it
npm run build            # production build into dist/, which Electron loads
npx electron .           # run the desktop app from dist/
npm test                 # Vitest, single pass
npm run electron:build   # Windows installer into release/
```

Stack: Svelte 4, Vite, Electron, web_pen_sdk (NeoSmartpen Web SDK), MyScript Cloud
API (proxied through the main process), Canvas and SVG. Web Bluetooth needs Chromium,
which Electron provides.

Debug tracing (pen messages, recognition dumps, render steps) is off by default. In
DevTools run `localStorage.setItem('smartpen-debug', '1')` and reload; errors and
the Activity Log (Settings → Troubleshooting) are always on.

Documentation:

| Doc | For |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Rules that must not be broken (storage, book keys, dates, rendering) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Component tree, stores, libraries |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Why each feature is built the way it is |
| [docs/TESTING.md](docs/TESTING.md) | Test inventory and the manual checklist |
| [docs/READING-UX-SPEC.md](docs/READING-UX-SPEC.md) | The v3.0.0 reading-first design |
| [docs/VOLUMES-SPEC.md](docs/VOLUMES-SPEC.md) | Notebook volumes |
| [docs/PAGE-TAGS-SPEC.md](docs/PAGE-TAGS-SPEC.md) | Page tags (v3.1.0) |
| [docs/MCP-SERVER-SPEC.md](docs/MCP-SERVER-SPEC.md) | The read-only MCP server's plan and decisions |
| [docs/MCP-WRITE-SPEC.md](docs/MCP-WRITE-SPEC.md) | Claude's transcript edits through the running app (v3.18.0) |
| [docs/Archive/ARCHIVE-INDEX.md](docs/Archive/ARCHIVE-INDEX.md) | Superseded v1-era docs, and which of them still hold |
| [docs/NEOSMARTPEN-SDK-USAGE.md](docs/NEOSMARTPEN-SDK-USAGE.md) | Pen SDK usage |
| [docs/EDITOR-IMPORT-SPEC.md](docs/EDITOR-IMPORT-SPEC.md) | The handwriting editor's import formats, which the JSON / Markdown exports follow |

## Reading the notebooks from Claude (optional)

`mcp/` is a read-only MCP server over the data folder: list notebooks and pages, fetch
transcripts, search, list tasks, check a transcript against its ink and render ink as PNG,
with the app closed. Setup and the ten tools are in [mcp/README.md](mcp/README.md).
Optionally (v3.18.0) Claude can also correct a page's transcript through the running app:
off unless both the MCP (`SMARTPEN_MCP_WRITES=1`) and Settings → Data folder → "Allow
Claude to edit transcripts" turn it on ([docs/MCP-WRITE-SPEC.md](docs/MCP-WRITE-SPEC.md)).

## Troubleshooting

**The pen won't connect.** Check Bluetooth is on, turn the pen off and on, make sure
no other app (Neo's phone app) holds the pen, or remove it from Windows Bluetooth
devices and pair again. A low battery can cause timeouts.

**The pen's memory is full.** With the pen connected, click its name in the header
chip (Manage Pen Memory) and delete books you have already imported.

**Ink doesn't appear.** Use Ncode paper and check the pen chip says connected. Ink
written while a Library transcript edit is unsaved is still captured; switch to the
Editor to see it.

**"Folder: not set" or "Folder: missing".** Settings → Data folder → Browse, or
Verify after moving the folder. Choosing a different folder reloads the Library,
search and Timeline from it.

**A page or notebook is missing from the Library.** Click **Rescan** on the Library
home. Saves made in the app refresh it automatically.

**MyScript fails.** Check both keys in Settings → Handwriting recognition (Test
keys), that the application is active and has Text recognition, and the monthly
quota. Transcribe fewer strokes at a time if a page returns nothing.

**The canvas is slow.** Above about 2,000 strokes per page, use the page selector to
show fewer pages.

## Version history

- **5.4.0** (Current) - The Timeline lists only a planner's dotted pages, with their dots drawn; size sliders for the pages and the right column
- **5.3.1** - The planner's hours show on every day, and the Timeline has a single scroll
- **5.3.0** - Planner notebooks: set the year in Settings, and the Timeline shows each day's planner column beside that day
- **5.2.0** - Sheets: lay out pages and sketches on large paper, any size, with title blocks, and export true-size PDF, PNG or SVG; typed words in your own handwriting; thinner lines when printing drawings
- **5.1.0** - Timeline projects by number or name; Points to today chips open the tag page; project page print of only the project's blocks, as stacked ink or text with sketches drawn
- **5.0.0** - Field Book look: Timeline month strip, Tasks by project number, focus mode in the reader, Editor rail; background colors; tasks ticked on the Timeline; faster Library and start
- **4.14.0** - Live pen window on the Timeline, with Transcribe; lines with a saved line's words are no longer dropped
- **4.13.0** - Tasks follow the notebook type filter
- **4.12.0** - Sketches exported as SVG for reports, through Claude
- **4.11.0** - Editor toolbars fit a laptop; Claude fills in project details
- **4.10.0** - Empty Timeline days with a header; a tag's blocks as ink
- **4.9.0** - Send a sketch to LogSeq from a tag page
- **4.8.0** - "Pointed here" column beside each Timeline day: the notes from other days that name it, with their blocks
- **4.7.1** - Tag pages follow the notebook type filter; closed projects hidden in the Tags sidebar
- **4.7.0** - A tag's details and Merge into… on its own page
- **4.6.0** - PRELIMINARY placeholder project; assign its blocks from the tag page
- **4.5.0** - Date marks on the Timeline's sitting strips
- **4.4.0** - Date marks on the ink in the Library reader
- **4.3.0** - "Pointed here" on a Timeline day
- **4.2.0** - Relative dates in the ink ("Friday") resolved to a task's When
- **4.1.0** - Search tab in the left panel; Ctrl K from any one-line field
- **4.0.0** - UI/UX cleanup: destination switch, one dialog shell, one undo stack (4.0.1–4.0.3: task project, faster saves, tag pills open tag pages)
- **3.32.0 / 3.31.0** - One vocabulary; fix-first wave (in-app confirmations, shared toast, MyScript error banner)
- **3.30.0 - 3.27.0** - Relink refinements, Mark sketch stroke by stroke, pages still to relink
- **3.26.0 / 3.25.0** - Timeline tag filter, narrowed to tagged blocks
- **3.24.0** - Sketch lines
- **3.23.0** - Block scope, Person pages, people on tasks
- **3.22.0** - Tag types and details
- **3.21.0** - Relink old transcripts
- **3.20.0** - Delete lines in Edit Transcription; "Not text" ink
- **3.19.0** - Tag pages from the Editor (toolbar 🏷 Tags, Pages tab cards)
- **3.18.0** - Claude edits transcripts through the running app (opt-in); duplicate stroke ids:
  save guard and a cleanup dialog
- **3.17.0** - Re-transcribe a saved page; move transcript lines as a group
- **3.16.0** - MCP `check_transcript` and the check-transcription skill
- **3.15.0** - Notebook types and a type filter; the reader opens on Ink + text
- **3.14.0** - UX review: one header, a left panel that follows the Library, quieter grids
- **3.13.0** - Back / Forward between views (header ‹ ›, Alt+← / Alt+→, mouse side buttons)
- **3.12.0** - Task state chips toggle; a tag's page lists its tasks
- **3.9.0** - Print preview (the real PDF) and line width in millimetres;
  Snap for stray points; a rewritten Deselect Decorative; pen import opens the Editor.
- **3.8.0** - Print to PDF or a printer, a cross-notebook print list, Print selection…
  (never bumped in `package.json`; shipped inside 3.9.0)
- **3.7.0 / 3.7.1** - Not a task, Make task, Merge in Library Edit; tag and task fixes
- **3.6.0 – 3.6.2** - Set time… for strokes; a task's project is its nearest project
  number; the read-only MCP server (`mcp/`)
- **3.3.0 – 3.5.0** - Task boxes become TODO / DONE; Tasks view, WAITING, CANCELLED
- **3.2.0** - Tag reading order, tag manager in the Library
- **3.1.0** - Page tags: keywords and project numbers on pages, suggested
  from transcripts; Group by Tag, tag filters and bulk tagging in page grids, a
  suggestions queue, Settings → Tags, tags in Ctrl K. No PageDoc change.
- **3.0.0** - Reading first: Library | Timeline | Editor; Library home with notebook
  cards and page grids; page reader with shared toolbar, Go to page, written-on
  ribbon and Ink + text; Timeline range menu and activity strip; global search
  (Ctrl K); slim header, capture bar on demand, collapsible left panel. No data
  format change.
- **2.10.0** - Hover times in Book View; page rotation for pages written sideways
- **2.9.0** - Opens on the Timeline at your most recent day with ink
- **2.8.0** - Neo page backgrounds behind the ink; Timeline order
- **2.7.0** - Book View Timeline: the Dates range as a scrolling feed of sittings
- **2.6.0** - Load the canvas by capture date with stroke-level filtering
- **2.3.0** - Export to LogSeq: manual, selective, additive
- **2.2.0** - Book View transcript editor
- **2.1.0** - Book View: saved pages as spreads, Load into Editor
- **2.0.0** - LogSeq → local-folder storage (PageDoc JSON files)
- **0.3.0** - Electron desktop app
- **0.2.0** - Svelte 4, stroke manipulation, LogSeq database integration
- **0.1.0** - Pen connection, capture, MyScript transcription

## Credits

[NeoSmartpen Web SDK](https://github.com/NeoSmartpen/WEB-SDK2.0) ·
[MyScript](https://www.myscript.com/) · [Svelte](https://svelte.dev/) ·
[Vite](https://vitejs.dev/) · [Electron](https://www.electronjs.org/).
Developed by Josh Gannon.
