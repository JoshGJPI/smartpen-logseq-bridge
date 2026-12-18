# smartpen-bridge: the current look (as of v4.14.0, read from source only)

For a designer drawing mockups. Nothing was run; all names in examples are invented. Paths are under `src/`.

**One-line picture.** A dark navy desktop shell (header + left panel + Editor frame) holding **light grey/white "reading" panes** (Library, Timeline, tag pages, Tasks) with white cards and blue accents. Two palettes in one window: dark chrome, light content. There is no light/dark switch and no `prefers-color-scheme`; the app is dark-shell only.

## 1. Design tokens

**Mechanism.** Only 19 CSS variables exist, all in `App.svelte:312-335` (`:root`). They are used ~990 times, but only in the dark chrome (77 of 213 components). The light panes are hard-coded.

| Token | Value | Used for |
|---|---|---|
| `--bg-primary` | `#1a1a2e` | window, dialog body, page text on light (ink colour) |
| `--bg-secondary` | `#16213e` | panels, header switch, pen chip, menus |
| `--bg-tertiary` | `#0f3460` | buttons, inputs, hover fill (a saturated blue; the loudest dark token) |
| `--accent` / `-hover` | `#e94560` / `#ff6b6b` | Transcribe, badges, Undo hover, selection box (red-pink) |
| `--text-primary` / `-secondary` | `#eaeaea` / `#a0a0a0` | dark-shell text (`--text-tertiary` used 14x but never defined) |
| `--success` `--warning` `--error` | `#4ade80` `#fbbf24` `#ef4444` | status dots, toasts |
| `--border` | `#2a2a4a` | every dark hairline |
| `--selected-bg` / `-border` / `-line` | `#262650` / `#4a4a8a` / `#5b8def` | "on" state: raised navy + 2px blue underline (`inset 0 -2px 0`) |
| `--destructive` (+hover) | `#7d2f3b` (`#9b3a49`) | Delete, danger buttons |
| `--ok-solid` (+hover) | `#2f7d4f` (`#3a9560`) | Save |

**Hard-coded colour cost.** About 1,295 hex literals + 198 `rgba()` across 137 files (83 files have hex and no `var(--)` at all); 324 are `#fff`/`white`; 0 `hsl`. Top values: light-pane blue `#4a7cf7` (72, in 44 files, hover/focus/selected border), `#2f5fd8` (41, link blue), `#2c56c4` (28, "on" text), `#62626e` (27, grey text), `#eef3ff` (25, "on" fill), `#dcdce2`, `#f2f2f4`, `#f0f0f0`, `#e0e0e0` (borders/hover), `#f59e0b` / `#f5b942` (amber), `#16a34a`, `#7c5cff`. **A retheme of the dark shell is cheap (edit one block). A retheme of the light panes means touching ~130 component `<style>` blocks**; plan a token pass first (map the ~25 recurring hexes to ~12 variables), then a mechanical replace.

**Fonts.** `'Segoe UI', system-ui, sans-serif` on `body` (`App.svelte:344`), `line-height: 1.6`. Buttons use `font-family: inherit` (30x). Mono: `ui-monospace, Consolas, monospace` (log/code, ~10 uses). No web fonts, no `@font-face`, no icon font.

**Type sizes.** No scale; mixed px and rem. Most used: 12px (148), 0.75rem (81), 0.8/0.85rem (45 each), 13px (44), 11px (40), 0.7rem (34), 0.78rem (28), 12.5px (25), 11.5px (22), 14px (20). Practical roles: body 13-14px; page/day titles 15-18px (600-650); section heads 12px/600 UPPERCASE `letter-spacing: 0.06em` (`TagTasksPanel`, `TagBlocksList`, `FoldHeading`) or `0.5px`; meta 11.5-12.5px grey; badges 10.5-11px bold. `font-variant-numeric: tabular-nums` on times and counts.

**Spacing.** Hand-set, no scale. Window `padding: 0 20px`; main grid gap 20px; light panes `padding: 18px 24px 24px`; card body `10px 12px`; header row 44px high, gap 14px; common gaps 4/6/8/10/12px.

**Radii.** 6px (105), 4px (71), 8px (57), 5px (44), 3px (27), 99px pill (22), 7px (20), 10px (20, cards), 50% (19), 12px (12, panels, big panes).

**Shadows.** Rare. Cards at rest have none or `0 1px 2px rgba(20,20,40,.05)`; hover `0 2px 10px rgba(74,124,247,.15)` + `translateY(-1px)`; menus `0 8px 24px rgba(20,20,40,.16)`; dialogs `0 12px 36px rgba(0,0,0,.35)`; toast `0 6px 18px rgba(0,0,0,.25)`; paper `0 2px 12px rgba(0,0,0,.22)`. Selection = inset underline (`inset 0 -2px 0 var(--selected-line)`, 12 uses) or inset left bar (`inset 2px 0`).

**Transitions.** `all 0.15s` (11) / `all 0.2s` (15), plus `border-color/box-shadow/transform 0.15s` on cards. Two `prefers-reduced-motion` rules only. Pulsing amber "unsaved" dot (`dirty-pulse 2.4s`).

**Icons.** Mostly text glyphs and emoji (⋯ ✎ ✕ ⤓ 🏷 🩺 ⚙ ‹ › ▾ ↻ ☐ ☑; ~2,000 glyph occurrences by loose count) plus 30 inline stroke SVGs (left-panel tabs, chevrons) at `stroke-width 2`, 16-18px.

**Scrollbars.** 19 `::-webkit-scrollbar` rules, ad hoc (`#3a3a60` thumb on the dark side).

## 2. Screen anatomy

Window: Electron 1600×1000, min 1200 wide, `backgroundColor #1a1a1a`, native frame/menu. Layout (`App.svelte:351-399`): header row on top; below, a grid `450px | 1fr` (380px under 1400px, 48px rail when collapsed, single column under 1000px), 20px gap. Left panel = dark `.panel` (`#16213e`, 12px radius, 20px/15px padding, 1px border). Right = the destination.

**Header** (44px, border-bottom 1px, then 12px margin). Left to right: `‹` `›` history buttons · segmented switch **Library · Timeline · Editor · Tasks [n]** (dark pill-group, active = `#262650` + blue underline; Tasks count badge amber `#b45309`) · spacer · search field 300px "Search notes, tags, dates, notebooks…" with `Ctrl K` kbd · spacer · [amber pill "Unsaved: <page> ›" when needed] · capture bar (only with pen/unsaved work: Undo, Redo, Transcribe in red-pink, Save in green; 28px high) · Print-list button · pen chip (pill, dot + name/Connect, green glow when connected) · ⚙ (amber dot if folder not ready).

**Left panel.** Collapsible. Heading style (one tab): tiny uppercase 0.75rem grey label ("CONTENTS", "DAYS", "TASK GROUPS") with a 2px border under it, plus a collapse chevron. Tab-row style (Editor: **On canvas · Transcripts [badge] · Pages**; Search joins while open): text tabs 0.9rem, active = primary text + 2px blue underline. Rail mode: 34px icon buttons, active = navy + blue left bar. Contents are trees/lists of notebooks and pages with orange "to relink" dots.

**Library home** (light pane `#f5f5f5`, 12px radius, 1px `#e0e0e0` border). Below it a breadcrumb row (outside the pane, on the dark): `Library` · right-aligned `View ▾`. In the pane (padding 18/24): header row "LIBRARY" (15px uppercase grey `#888`), summary text, segmented **Notebook | Tag**, sort chips **Last written · Name · Most pages**, type select, spacer, amber "Suggestions [n]" button, ⋯. Then "Recently opened" row of 132px thumbnails (96px high, white cards), a white **Tasks card** (max 980px: title, counts TODO/WAITING/DONE/CANCELLED in amber/purple/green/grey, 3 sample tasks), then a grid `repeat(auto-fill, minmax(230px,1fr))`, gap 16, of **notebook cards**: 168px fan area (`#f3f3f1`) holding three rotated paper thumbnails (±5deg), under it name 15px/600, blue "Vol 2" pill, grey type pill, "N pages · M strokes", date range, 5px progress bar (`#6ea8fe`) "62% transcribed"; optional "↻ 12 to relink · Relink all…". Grouped by Tag: tag cards (128px fan) or pills.

**Library reader (Ink + text).** Breadcrumb `Library › Notebook › P12–P13  12 of 48` + shared zoom (− % + Fit), Go to page, Book|Tag order, `View ▾` (Ink / Text / Ink + text, Single/Spread, backgrounds). Pane `#f5f5f5`; each page = **PageHeader** (white, 6/12 padding, border-bottom: title 14px/600 "JPI Dotted · P42", "385 strokes", day chips like `Dec 3`, optional blue "Relink…", ⋯) over an area `#f9f9f9` split left/right: ink (white sheet "on a desk" with shadow, rotate ⟳ appears on hover in the corner) | text pane (white, "TRANSCRIPT" 13px uppercase toolbar, body 14px/1.6, task boxes and ⋯ per line). A spread shows two pages with a 3px grey gradient spine and text under ink. ‹ › turn buttons float on the ink. Right edge: tag strip (chips for the page).

**Timeline.** Pane `#f5f5f5`; breadcrumb just "Timeline" + `View ▾`; feed head has Range ▾ and filters (chips + "Clear filters"). Column max 780px centred (1120px with filters/"Pointed here"). Each **day**: sticky head (17px/650 date, grey "3 sittings · 214 strokes", blue "Load day" link) on `#f5f5f5` with bottom rule. Under it a rail 84px wide: 2px grey line, 12px white dot with `#1a1a2e` ring, start time 12px/600 on the left; to the right a white **sitting card** (10px radius, 1px border) with a `#fafafb` head ("Sitting · 09:14–10:02 · 3 pages", ⋯) and page ink strips (`#fdfdfb`, SVG, blank gaps cut with dashed lines). Gaps appear as italic grey "…" rows. Optional 300px "Pointed here" column. Today ends with the live pen window (pill + sheet + Transcribe).

**Editor.** Left tabs as above. Right: a dark `.panel` with a 1-row toolbar: "Editor" · Select ▾ · search · stroke-count status · | · selection tools (Decorative, Make sketch…, Edit points, Volume ▾, Set time…, ⋯, Text, Copy, rotate, 🏷 Tags, Layout ▾) · spacer · Undo · Redo · **Transcribe** (red-pink) · **Save** (green). Tool buttons: 0.75rem on `#0f3460`, 4px radius. Below: a **white canvas** (8px radius, min 400px high) drawing pages as sheets in black ink; empty state "Nothing on the canvas" + "Load a day from the Timeline" / "Open pages in Editor…". Bottom bar: zoom · Fit · Reset View · Pressure ink · page chips · Export ▾.

**Tasks.** Light pane. Sticky head: "Tasks" 18px, state chips **TODO · WAITING · DONE · CANCELLED** with counts + "Open only", search "Find in tasks, notebook, page, tag, date… or person:tom", selects "Group by" (Project tag / Person / Date written / Notebook) and "Sort". Then groups: uppercase 12px grey group heading (a tag chip + count) over a white 8px-radius list; each row = 24px task box, text 13.5px, right-aligned teal date pill, second line grey "Notebook · P12 · under: …" with blue page link and ⋯ menu.

**Tag page.** Light pane. Head: small "Job" / "Proposal" / "Person" / "Topic" / "Preliminary" label (18px/600), the tag chip (14px), "12 pages · 3 notebooks", Merge into…, Print…, sort segment (Recent …). Details strip (name, client, aliases, note, Edit). Then side-by-side (max 980 wide): **Tasks** panel (460px, chips + rows) and **Blocks** list (Text | Ink toggle, day-grouped folds with `#f6f7fa` group heads). Then folding "Sketches", "Mentioned" (people), "Pages" (page tile grid with notebook labels, tags, select checkboxes). PRELIMINARY swaps Blocks for a "To assign" list with a project picker.

## 3. Recurring parts

- **Buttons.** Three unrelated dialects. (a) Dark shell: 28-30px high, `#16213e` fill, 1px `#2a2a4a` border, 6px radius, 0.8125rem/500; hover border turns red-pink `--accent`. Primary = solid `#e94560` (Transcribe); Save = `#2f7d4f`; danger = `#7d2f3b`. (b) Light panes: white fill, 1px `#ddd` border, 6-7px radius, 12px text `#555`, hover `#f2f2f4`; primary in a transcript = `#4a7cf7`. (c) Global `.btn` (12px/20px padding, 8px radius, hover lifts 1px) exists but is barely used. Dialog footer `.dlg-btn`: 6/14 padding, `.primary` = `--accent`, `.danger`.
- **Segmented controls.** Dark: `--bg-secondary` group, active `#262650` + blue underline. Light: white, 1px `#ddd`, 7px radius, active `#262650` + `#4a7cf7` underline (Library) or `#eef3ff`/`#2c56c4` (tag page): inconsistent.
- **Filter chips.** 12px, 14px radius, white, 1px `#ddd`; on = `#eef3ff` fill, `#4a7cf7` border, `#2c56c4` bold. Task state chips add per-state tints when on (WAITING `#f1eafe`/`#6d28d9`, DONE `#e8f5ec`/`#2f7d4f`, CANCELLED `#eef0f3`/`#5f6368`), each with its task glyph.
- **Tag chips** (`TagChip.svelte:72`). Pill (99px), 11.5px, padding 1/8: **topic** `#eef0f3` on `#555`; **project** (job `2327-018`, proposal `P2026-141`) `#e3f5f2` on `#0f766e`, 600, tabular nums; **person** `#f1ebfb` on `#6a3fa8`, 600 (shown with its display name, e.g. "Tom Reyes"); **PRELIMINARY** `#fff6e0` on `#8a5a00`, **dashed** `#d9a640` border, 700, spaced caps; **suggested** (`s`) `#fff8e1` on `#9a6700`, dashed, with ✓/✕ round buttons. Selected = 2px `#4a7cf7` outline. Closed projects are filtered out, not restyled.
- **Task boxes** (`TaskGlyph.svelte`). 3px-radius square, 1.6px border, white fill, glyph inside: TODO amber `#b26a00`, WAITING purple `#6d28d9`, DONE green `#2f7d4f` (filled), CANCELLED grey `#8a8f98`. Rows get status words "WAITING"/"DONE"/"CANCELLED" as 10.5px bold tinted tags; done text is grey and struck through. Never DOING/NOW/LATER.
- **Cards.** White, 1px `#e0e0e0`, 8-10px radius, overflow hidden; hover = blue border + soft blue shadow + 1px lift (notebook, tag, page tiles). Containers behind them `#f5f5f5`.
- **Tabs.** Text tabs with 2px underline (left panel); icon rail; segmented switch in header. Crumbs: grey links, current page bold, `›` separators at 60% opacity.
- **Menus** (`OverflowMenu.svelte:166`). Fixed-position white panel, 1px `#dcdce2`, 8px radius, 4px padding, items 13px with 5px-radius `#eef3ff` hover, uppercase 10.5px headings, 11.5px grey hints. Trigger: 30px square, 1px `#dcdce2`, 6px radius, "⋯" dots (quiet variant borderless).
- **Dialogs** (`Dialog.svelte:96`). Dark: `--bg-primary` body, 10px radius, border `--border`, shadow `0 12px 36px`, backdrop `rgba(0,0,0,.4)`; head 15px/600 + ✕, 12px grey subtitle, body 12/16 padding, footer right-aligned with top rule. Settings is a two-pane dialog (210px dark nav list with status line per section: Pen, Notebooks, Data folder, LogSeq export, Handwriting recognition, Claude, Maintenance). Some inner content (Edit transcript, Relink review) is light-on-dark, again mixed.
- **Toast** (`AppToast.svelte:61`). Bottom centre, `#262650`, 8px radius, 12.5px white text, blue `#9db8ff` action links + "Ctrl Z" kbd, 3px coloured left border by kind (amber/red/green).
- **Pills/badges.** Count badges 99px: red-pink (panel tabs), amber `#b45309` (Tasks), amber `#e0a200` (Suggestions); teal date pill `#d8eef0`/`#0f7c8a`.
- **Inputs.** Search 30px, 7px radius, 1px `--border`, transparent; light inputs white 1px `#ddd`, 14px radius for search-like, 6px for selects; focus = `#4a7cf7` border, no ring.

## 4. What makes it look generic (evidence)

1. **Stock "dark dashboard" palette.** `#1a1a2e / #16213e / #0f3460 / #e94560` is the widely copied navy-and-coral set; `App.svelte:313-317`.
2. **System UI font, no typographic voice.** Segoe UI only, 12-13px everywhere, ~40 distinct sizes in 0.68-1rem; no display face for dates, titles or page names (`App.svelte:344`, `FeedDay.svelte` titles are 17px Segoe). Handwritten material has no handwriting-adjacent or paper-adjacent type.
3. **Two stacked themes.** A dark navy frame around a grey `#f5f5f5` Bootstrap-ish body: `BookViewer.svelte:293`, `TimelineFeed.svelte:361`, `FeedDay.svelte` sticky head. The seam between them reads as a webapp, not a notebook.
4. **Uniform white rounded rectangles.** Every object (notebook, sitting, task list, block list, tile) is a white 8-10px card with a 1px grey border (`NotebookCard.svelte:97`, `FeedCard.svelte:130`, `TasksView` `.rows`, `TagBlocksList` `.list`). Hierarchy comes only from size.
5. **One interaction colour for everything.** Blue `#4a7cf7` is hover, focus, selected, link and primary across 44 files, while red-pink is reserved for one button; chips, links, segments and menus are all blue-tinted `#eef3ff`.
6. **Emoji and text glyphs as icons.** ⋯ ✎ ✕ 🏷 ⤓ 🩺 (no icon set), mixed with 30 one-off inline SVGs.
7. **Everything is 12px grey.** Meta text `#888/#999/#62626e` at 11.5-12.5px dominates cards and rows; uppercase 12px section heads repeated (`TagTasksPanel`, `FoldHeading`, `TasksView .grp h3`).
8. **Notebook identity absent.** A "Work" notebook and a "Dotted" notebook look the same; only the thumbnail fan differs. No colour, texture, cover or paper feel for notebooks, days or projects.
9. **No motion language beyond hover lift.** `transition: all 0.15s` and `translateY(-1px)` only.
10. **Inconsistent controls** (three button dialects, two segmented styles) read as unplanned, which is part of the cookie-cutter impression.

## 5. Constraints a restyle must respect

- **Ink and paper are fixed.** Saved ink draws `#1a1a2e` (SVG, `PageInk.svelte:222,225`) on a white sheet (`#fff`, `PageInk.svelte:273`); canvas ink `#000000`, selected `#e94560`, context ink `#c3c7d4` (`canvas-renderer.js:118`; `PageInk.svelte:276` repeats it), pressure-ink and point-handle colours `#2563eb`, `#f59e0b`, `#e94560`. Highlight overlays: `#3b82f6`, `#e8590c`, amber `rgba(251,191,36,.55)`. Page-bound chrome (`#f9f9f9` ink pane) must stay light and neutral so ink contrast holds. Per-day colours in the Editor are a ten-colour rgba list (`canvas-renderer.js:131-140`); a restyle must keep them distinguishable from each other and from ink.
- **The Editor canvas is white and 2D (Canvas API).** Keep it white or near-white; dark-mode canvas would invert the meaning of black ink and Neo backgrounds.
- **Neo page backgrounds** (the printed Neo notebook images, drawn as SVG `<image>` inside the same transform as the strokes; `PageInk.svelte:215`) appear only in Library and Timeline, never the Editor, 1:1 with ink and unrotated by CSS (rotation is one SVG transform). They are Neo's artwork, so mockups should use blank paper or invented grid art, not Neo's images, and keep them out of commits. Thumbnails go through `viewer/thumbs.js` and stay light too.
- **Contrast.** Light panes: text `#222` on `#fff` and `#62626e` on `#f5f5f5` pass; `#999`/`#aaa`/`#bbb` meta and empty-state text (used widely) fail 4.5:1 and should not be copied. Dark shell: `#a0a0a0` on `#16213e` ≈ 6:1 fine; placeholder and `.nav-status` 0.72rem are small. Task colours must stay distinguishable from each other (amber/purple/green/grey) and not by colour alone (the glyph differs).
- **Performance-sensitive surfaces.** Live pen window and Editor: dots never go through Svelte stores or repaint; one segment per dot on a plain canvas (`lib/viewer/live-sheet.js`); no CSS effects (blur, filters, big shadows, animated gradients) over ink surfaces or the canvas. The Timeline feed uses `overflow-anchor`, sticky day heads, and loads SVG per page near the screen; avoid per-card `backdrop-filter`, heavy shadows and transitions on `all` over hundreds of cards. Above ~1,000 strokes the canvas culls; do not add overlays that force repaint. Thumbnails and rails use `transform` transitions only.
- **Layout contracts.** `.canvas-section { min-width: 0 }` and the Editor's single-row folding toolbar (`lib/fold-to-fit.js`, items marked `data-fold` hide in order) depend on fixed control heights (28-30px) and nowrap; changing control sizes can break folding. Minimum window width is 1200; left panel 450/380px; dialogs have fixed widths (confirm `min(420px, 92vw)`; Settings `min(74vh, 700px)` high).
- **Fonts: offline and CSP.** There is no CSP meta tag in `index.html`, but the app is a local Electron app (`webSecurity: true`) used offline at job sites, with no `@font-face`, no CDN and no `fonts.googleapis` anywhere. Use **bundled** fonts (Vite imports of `.woff2` in `src/`, or `public/fonts`) or system fonts; never remote font links. Print to PDF renders a self-contained HTML document (`lib/print/print-html.js`) and must not depend on a bundled UI font being loaded. Windows system fonts available without bundling: Segoe UI (incl. Variable), Georgia, Cambria, Consolas, Bahnschrift.
- **Never rename tab ids** (`strokes`, `transcription`, `saved-pages`, `books`, `dates`, `contents`) or the destination labels' semantics; visible labels are free to change (the "one vocabulary" list in `CLAUDE.md`: Notebook, Open in Editor, Re-transcribe…, Not text, Pressure ink; markers are only TODO / DONE / WAITING / CANCELLED).
- **Keyboard and a11y hooks.** Escape/Ctrl Z/Ctrl K/Ctrl 1-3 behaviours, `aria-pressed` states and `aria-modal="true"` (used by `modalOpen()`) must survive; focus rings today are 2px `#4a7cf7` (or `#2f5fd8`) outlines with 1px offset.

## Rough cost of a restyle

- Dark shell only (colour swap): edit `App.svelte:312-335` (+~20 stray `#fde047` / `#3a3a60` / `#8fb0ff` literals); one afternoon.
- Light panes and cards: ~130 files of hard-coded hex; do a token pass first (introduce `--paper`, `--surface`, `--line`, `--ink-text`, `--ink-muted`, `--link`, `--on-fill`, `--on-text`, chip tints per tag type, task colours), then replace by regex per family.
- Component-level changes (card shapes, header, tabs) are local: most pieces are single small `.svelte` files with scoped styles; the biggest are `StrokeCanvas.svelte` (~1,740 lines, mostly logic), `TagManager`, `TranscriptionEditorModal`, `RelinkDialog`.
