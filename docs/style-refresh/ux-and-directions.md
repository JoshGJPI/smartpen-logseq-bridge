# UX findings and visual directions

Written 2026-12-16 against v4.14.0 (`50baffc`), from the code and docs. The app was not run, so nothing here was seen on screen; check
layout claims against a screenshot before acting on them. Names and project numbers in examples are invented. Sizes: **S** = up to a day,
**M** = a few days, **L** = a week or more, in developer time. Paths are under `src/`; `components/` is left off.

## 1. UX findings, ranked

v4 fixed the structure (one dialog shell, one menu each, one undo, one vocabulary). What is left is mostly about **meaning**: the app says
where ink is stored, when it was written and how many strokes it has, but rarely what it is about.

### 1. Nothing says what a page or a sitting is about (M, small behaviour change)
- **What the user meets:** a Timeline card reads "Sitting · 9:12 – 10:04 · 52 min · 812 strokes", then "JPI Dotted · P42". A page tile reads
  "P42", a date and a ✓. Finding the right meeting means reading ink strips or remembering a page number. Cards do show tags and open tasks
  (v4.0), but the stroke count, a machine number, is on nearly every card and header.
- **Evidence:** `viewer/FeedCard.svelte:66-67`, `:111`; `viewer/FeedPart.svelte:144-147`; `tags/PageTile.svelte:69-74`;
  `viewer/PageHeader.svelte:76`; `viewer/TimelineHead.svelte:80`.
- **Change:** lead with words. Tiles show the first top-level transcript line as a title. A sitting card shows up to two lines written in
  that sitting. Stroke counts move to tooltips (keep them in the Editor, where they matter).
- **Prior decisions:** two limits apply, and the change fits inside both. "No transcripts on cards" was because stroke links were unreliable
  (CHANGELOG, Timeline feed entry; KNOWN-LIMITATIONS "Timeline"), so show sitting text only where `isTrustworthyTranscript()` passes and
  otherwise say "Not transcribed" or nothing. "Reading pages to fill the cards" was rejected, so tiles use the scan's `transcriptionText`,
  with no page read. The feed already reads its pages.

### 2. Loose ends are scattered over six places (M, behaviour)
- **What the user meets:** pages not transcribed, lines to relink, suggested numbers, untagged pages, PRELIMINARY blocks to assign and
  overdue tasks each live somewhere else. Two of them show only after switching the Library to Tag grouping or opening a tag. There is no
  way to list untranscribed pages at all.
- **Evidence:** Suggestions `viewer/LibraryHomeHead.svelte:82-86`; untagged count only when grouped by tag, `:40`; relink under each
  notebook card `viewer/NotebookCard.svelte:80-86`; "to assign" only in the Tags list `library-nav/TagNav.svelte:77-79`; overdue only as a
  pill `tasks/TaskRow.svelte:52`; search facets have nothing for transcription state (`lib/search-query.js:66-73`).
- **Change:** one **Punch list** card at the top of the Library home, one row per kind with a count: "6 pages not transcribed · 12 to relink
  · 3 numbers suggested · 4 blocks to assign · 2 tasks overdue". Each opens the screen that exists today. Add a *Not transcribed* filter to
  page grids. All counts come from data already in memory; no new write path.
- **Prior decisions:** v4-review does not mention it, as done or as rejected.

### 3. Project numbers appear without their names (S, visual)
- **What the user meets:** Tasks groups, tag page titles and chips say `9021-014`, not "Harbor St. Canopy", even when the name is filled in. The
  chip's tooltip repeats the number. The name shows only in the Tags sidebar and in a tag page's small details row.
- **Evidence:** `lib/tags.js:359-360` returns the bare number; `tags/TagChip.svelte:37`; `tasks/TasksView.svelte:116-118`;
  `tags/TagPages.svelte:93-96`. The sidebar does it right: `library-nav/TagNav.svelte:68`, `:73`.
- **Change:** number + name in headings (Tasks groups, tag page title, tag cards); number only on inline chips, name in the tooltip. Leave
  `tagLabel()` alone, since the MCP and matching read it; add a display helper.
- **Prior decisions:** names on chips were *deferred*, not rejected (`docs/PAGE-TAGS-SPEC.md:42`). Names can now be filled in by Claude
  (v4.11.0), so this pays off more than it did then.

### 4. Tasks can't answer "what is due now?" (M, behaviour)
- **What the user meets:** Tasks groups by project, person, date *written* or notebook. Due dates found in the ink only sort rows inside a
  group, and the default sort is date written. An overdue task can sit far down the list. The header badge is all open tasks, a number that
  rarely changes what you do.
- **Evidence:** `lib/tasks.js:573-586`, `:591`; `tasks/TaskRow.svelte:42-43`, `:51-52`; `tasks/TasksButton.svelte:19`.
- **Change:** add *When* to Group by: Overdue · Today · This week · Later · No date. Tint the badge only when something is overdue. Guessed
  dates keep their "?" and never count as overdue.

### 5. Transcribing a page from the Library sends you through four places (L, behaviour)
- **What the user meets:** an untranscribed page offers "Transcribe in Editor". That loads it onto the canvas, where you press Transcribe,
  review in the left panel's Transcripts tab, Save, then find your way back.
- **Evidence:** `transcription/TranscriptLines.svelte:203-206`; `viewer/PageSpreadView.svelte:267` (the button only loads);
  `stores/canvas-transcribe.js:147` (switches to the Transcripts tab).
- **Change:** **Transcribe this page** in the reader: progress in place, the Edit transcript dialog on the result, Save, stay put. v4.14.0
  built this pattern for the live pen window (`keepTab: true`, `ReviewRequestHost`). The page must still be on the canvas, because MyScript
  only sees loaded strokes; the request stays behind a click.
- **Prior decisions:** v4 made re-transcribing a three-step list in the Transcripts tab (deferred-report, TR-14). It didn't look at a first
  transcription from the reader.

### 6. One colour does several jobs (M, visual)
- **What the user meets:** amber means unsaved, suggested, PRELIMINARY, filter notice, sketch, point editing, marked line and the task
  badge. A suggested number and a PRELIMINARY chip are almost the same dashed amber pill. Violet means a person, WAITING and Pressure ink,
  yet WAITING is amber in the Pointed here column.
- **Evidence:** `tags/TagChip.svelte:90-92`; `layout/Header.svelte:136`; `tasks/TasksView.svelte:183`; `transcription/SketchRow.svelte:137`;
  `canvas/EditorToolbar.svelte:187-188`; `tasks/TaskRow.svelte:115` against `viewer/PointedHerePanel.svelte:179`;
  `canvas/CanvasStatusLine.svelte` (`.sketch-indicator`).
- **Change:** a table of colour jobs (section 2), and shape before colour: projects squared, people rounded, topics plain text, suggestions
  dashed, states by glyph. v4 unified the *glyphs* (V4-21), not the colours.

### 7. The text that places things is the hardest to read (M, visual)
- **What the user meets:** a task's parent line, page and date are 11.5 px grey on white. Empty states and "done" text too.
- **Evidence:** `tasks/TaskRow.svelte:83-86`, `:81`; `viewer/LibraryHome.svelte` `.lh-msg`. Across components, 73 rules set text to `#999`
  (2.8:1 on white) or `#888` (3.3:1 on `#f5f5f5`), and 84 rules use 10–11.x px. 4.5:1 is the usual floor.
- **Change:** one muted ink at 5:1 or better, 12 px minimum, and weight or position rather than paleness for hierarchy. The v4.8 review
  fixed exactly this in one component (`docs/v4-review/pointed-here-panel-review.md`, item 6).

### 8. A dark frame around a light app (L, visual)
- **What the user meets:** a navy shell and left panel around light grey panes; View ▾ drops a dark menu over white content while Filter ▾
  beside it drops a light one. No real dark mode and no real light one.
- **Evidence:** `App.svelte:313-330` (root tokens, dark only) against `viewer/TimelineFeed.svelte:361`; `layout/ViewMenu.svelte:178-192`;
  `dates/BookFilterMenu.svelte:41` (a `theme` prop to bridge the two). Component files hold 254 distinct hex values, 47 font sizes and 19
  radius values.
- **Change:** one token layer, two complete themes, an explicit toggle. This is the real cost of *any* direction below, so do it first, with
  no visual change intended. The amount of hard-coded colour is why it is L.

### 9. Extra rows of chrome above Timeline ink (S, mostly visual)
- **What the user meets:** header, a row that only says "Timeline" and holds View ▾, the range row, the activity strip (plus chips and notes
  when present), then the sticky day heading. Newest / Oldest is offered twice.
- **Evidence:** `layout/PaneToolbar.svelte:95-96`; `viewer/TimelineHead.svelte:66-97`; order at `:78` and again in `lib/pane-toolbar.js:38`.
- **Change:** on the Timeline, move View ▾ into the range row and drop the pane toolbar; keep order in one place. v4.11.0 did this for the
  Editor (one title row); the Timeline was not touched.

### 10. The left panel is 450 px wide for lists that need about 260 (S–M, visual)
- **What the user meets:** Contents is small page-number buttons and Days is a day list, yet both take 450 px (380 px up to 1400 px wide).
  On Josh's laptop that left a 1059 px Timeline pane, which is why the Pointed here column first never showed.
- **Evidence:** `App.svelte:361`, `:390`; `saved-pages/LibraryContents.svelte:214`; `viewer/TimelineFeed.svelte:80`.
- **Change:** width per destination: about 280 px for the Library and Timeline, the current width for the Editor's Transcripts. Fold-to-rail
  exists already; this makes it less needed. No width review found in v4-review.

### 11. The keyboard stops where the app opens (M, behaviour)
- **What the user meets:** the app opens on the Timeline, which has no keys of its own. Tasks is drawn as the fourth destination but Ctrl 4
  does nothing, and rows can't be walked with the arrows.
- **Evidence:** `lib/shortcuts.js:20-74` has no Timeline or Tasks group; `:110` maps only 1–3.
- **Change:** Timeline: J / K next and previous day, T today. Tasks: Ctrl 4, ↑ ↓ rows, Space ticks, Enter opens the page. All listed in
  `SHORTCUT_GROUPS`; ticks still go through `changeTask()`.

### 12. A few words point at nothing (S, wording)
- The Editor's empty state names "a page's ✎ button" that v4.0 removed (`canvas/EditorEmptyState.svelte:38`; see the header comment of
  `viewer/PageHeader.svelte`).
- The switch says "Pointed here", the column it opens says "References" (`viewer/TimelineHead.svelte:85`,
  `viewer/PointedHerePanel.svelte:50`). Use one.
- "Choose a data folder (Settings → Data Folder)" is plain text in four views (`viewer/LibraryHome.svelte:57`, `tasks/TasksView.svelte:107`,
  `tags/PageTagsStrip.svelte:67`, `tags/PageTagsInline.svelte:59`); the Timeline has a real button (`viewer/FeedStatus.svelte:47`).

**Left alone on purpose:** Editor tools that stay drawn while disabled (no reflow under the pointer, v4.0 and v4.11); the ⤓ saved-now mark;
D3 (two edit engines); remembered notebook filters (D4); a command palette (rejected in v3.0).

## 2. Visual directions

### What every direction shares
- **The ink is the only thing allowed to look handwritten.** No script fonts, no fake pen lines in the chrome.
- **Colour jobs, one each:** *link / selected*, *needs attention*, *destructive*. Saved and done are quiet ink, not green. A tag's type is
  shown by shape first. Sketch and point-edit marks use the link colour.
- **Task states by glyph:** open box TODO, box with a tick DONE, box with a clock WAITING, struck box CANCELLED; the word is shown for
  WAITING and CANCELLED. No other states.
- **Dark themes dim the paper rather than invert it** (except Drawing Set). Ink stays `#1A1A2E` on a grey sheet, so Neo's printed page
  images still work. The proposed sheets keep ink at 11.7:1 or better. Recolouring is display only; stored points and print don't change.
- **Motion:** 120–160 ms, colour or opacity only, no hover lifts, no bounce, no loops. One global reduced-motion rule.
- **Fonts** are bundled as woff2, nothing fetched. All are SIL OFL: licence files were checked in the `google/fonts` repo, and in Routed
  Gothic's own README. Tabular figures were **not** checked; test them before choosing, since the lists need them.
- Contrast for each palette was computed, not judged by eye: muted text is 5:1 or better on both ground and surface.

### A. Bench (most restrained)
**Idea.** A well-made instrument: flat grey-blue housing, white sheet, one petrol accent. It removes boxes rather than adding character, and
the ink becomes the most vivid thing on screen.

| | Ground | Surface | Sheet | Rule | Text | Muted | Link | Attention |
|---|---|---|---|---|---|---|---|---|
| Light | `#E7EBED` | `#F8FAFA` | `#FFFFFF` | `#C9D0D4` | `#1B2226` | `#55616A` | `#00586B` | `#A63C14` |
| Dark | `#14181B` | `#1D2327` | `#D3D9DB` | `#364047` | `#E3E8EA` | `#9AA7AF` | `#6CB9CB` | `#F0935F` |

- **Type:** Atkinson Hyperlegible Next, with Atkinson Hyperlegible Mono for numbers. They are drawn to separate 0/O and 1/l/I, which suits
  project numbers read by a recogniser.
- **Paper and ink:** plain white sheets with a hairline, no shadow. **Chips:** 2 px-corner outlines, no fills. **Tasks:** rows on hairlines,
  not in a card; due date in a fixed right column. **Navigation:** text tabs with a 2 px underline.
- **Signature:** the *margin scale*, a thin ruler beside each sitting marked in clock time, so height reads as duration.
- **Motion:** colour changes only.
- **Risks:** could still look generic, which is Josh's complaint; the type and the scale carry all of the character.
- **Helps:** 6, 7, 8, 9. Cheapest to build.

### B. Field Book
**Idea.** A surveyor's book: the left page is a ruled table, the right page is grid for sketches and remarks, the cover is safety orange.
The app already has that split (transcript and ink), so the metaphor arranges real content instead of decorating it.

| | Ground | Surface | Sheet | Blue rule | Text | Muted | Link | Cover / attention | Red column |
|---|---|---|---|---|---|---|---|---|---|
| Light | `#DFE6E1` | `#F7FAF7` | `#FFFFFF` | `#A9C4D6` | `#1E2A2E` | `#4F5E59` | `#1F5C8C` | `#B3430B` | `#B8382F` |
| Dark | `#151B18` | `#1F2723` | `#D2DAD3` | `#3A4E58` | `#E1E8E2` | `#9BAAA2` | `#86B9DC` | `#F0803C` | `#E07B71` |

- **Type:** Zilla Slab for headings (like a stamped cover), Public Sans for lists, Overpass Mono for page, time and project numbers.
- **Paper and ink:** faint blue row rules under lists and transcripts, a faint grid only on blank sheet area, never behind dense ink.
  **Chips:** projects look like a stencilled tab, people like initials in a ring plus the name. **Tasks:** a ruled table with a red column
  line: box | task | project | when | page. **Navigation:** index tabs on the sheet's top edge.
- **Signature:** the *red column line*. The same vertical rule runs through the Timeline (times to its left), Tasks (boxes to its left) and
  the transcript (glyphs to its left), so every screen has one margin that tells you when or what state.
- **Motion:** none on content; tabs change colour in 120 ms.
- **Risks:** rules behind rules can shimmer (keep them above 1.2:1 and below about 1.8:1 against the surface); orange must stay on small
  areas; the light-theme orange is 4.4:1 on the bare ground, so use it on surfaces or for large marks only.
- **Helps:** 1 (a remarks column wants words), 2, 4, 6, 7.
- **Source note:** the table-left, sketch-right layout is documented by survey teaching sources. The red rule and orange cover are familiar
  from commercial books, but the search didn't confirm them as a standard.

### C. Drawing Set
**Idea.** Every screen is a sheet in a set: a border, a title block that says what you are looking at, and callouts for cross-references.
Light is bond paper; dark is a blueprint with pale ink.

| | Ground | Sheet | Heavy line | Light line | Muted | Callout / link | Redline / attention |
|---|---|---|---|---|---|---|---|
| Light | `#DFE3E5` | `#FFFFFF` | `#1A1D1F` | `#A7AFB3` | `#50595E` | `#0B57A4` | `#C4161C` |
| Dark | `#0C2238` | `#123252` | `#DDE9F2` | `#3F6283` | `#A3BBCF` | `#8CC7FF` | `#FF9486` |

- **Type:** Routed Gothic (based on drafting-template lettering) for labels and title blocks, Barlow Semi Condensed for lists.
- **Paper and ink:** line weight replaces shadow and fill: heavy for the sheet, medium for sections, hairline for rows. In dark, ink draws
  as `#DDE9F2` on the blue, with the printed page image off. **Chips:** squared tags with a leader. **Tasks:** a schedule with a header row.
  **Navigation:** sheet tabs, "L Library · T Timeline · E Editor · K Tasks".
- **Signature:** the *detail bubble*. A page reference is a split circle: page above the line, notebook short name below. An engineer reads
  it as "see that sheet", and it replaces "JPI Dotted · P42" wherever the same reference repeats in a list.
- **Motion:** none, except a redline underline on the item just changed, which fades after 2 s.
- **Risks:** nearest to costume; a title block costs height, so it must *replace* a row (finding 9), not add one. The blueprint theme needs
  inverted ink in every renderer and thumbnail. Bubbles need the full name in a tooltip (D2 page naming).
- **Helps:** 3 (title blocks carry project names), 6, 8, 9.

### D. Day Journal (toned down)
**Idea.** An orderly bullet journal kept by someone with a job: each day is a page, tags are strips of paper tape, and the dot grid shows
only where nothing is written. It keeps the calm of joshin-code and drops the animation.

| | Desk | Card | Sheet | Dot | Text | Muted | Link | Attention |
|---|---|---|---|---|---|---|---|---|
| Light | `#CBD5D8` | `#FCFCFA` | `#FFFFFF` | `#C4CBCB` | `#2A2733` | `#54505E` | `#5B3A6B` | `#9A3B2E` |
| Dark | `#1B2126` | `#262E34` | `#D9D8D3` | `#3E474E` | `#E6E4E0` | `#A7A9AD` | `#C9A6DA` | `#F0998B` |

Tapes, the same in both themes, with dark text (8.4:1 or better): sage `#BFD3B8` projects, sky `#B5D0E2` people, mustard `#E9CF74` needs
attention, rose `#E7B9B5` overdue.
- **Type:** Alegreya for day headings, Alegreya Sans for everything else. Both have a calligraphic build, so they sit well beside
  handwriting without imitating it.
- **Paper and ink:** dots below the baseline (joshin-code's "floor, not rail"), none inside lists. **Chips:** flat tape with square ends and
  no tilt. **Tasks:** a dot list whose bullet is the task box. **Navigation:** ribbon markers on the top edge.
- **Signature:** the *day page*. The Timeline's day heading is a large date with a month strip, and Pointed here becomes the page's margin
  column, "From other days".
- **Motion:** tape fades in over 150 ms. Optional, off by default: new transcript lines ink in within 0.8 s after Transcribe.
- **Risks:** tape colours multiply (cap them at four); it reads personal in front of a client; Alegreya's old-style figures need lining
  figures switched on for numbers.
- **Why not kraft:** the joshin-code ground is lovely for a site, but mid-tone under hours of dense lists, and warm cream plus serif is the
  default look this brief wants to avoid. The desk is blue-grey instead.
- **Helps:** 1, 6, and the pleasure of opening the app.

### E. Almanac (most expressive)
**Idea.** A tear-off day calendar crossed with a Swiss poster: huge date numerals, black on white, no boxes at all. Time is the hero, which
fits an app that opens on the Timeline.

| | Ground | Second ground | Sheet | Text | Muted | Link | Today / attention |
|---|---|---|---|---|---|---|---|
| Light | `#FFFFFF` | `#EFEFEF` | `#FFFFFF` | `#111111` | `#555555` | `#1D4FA3` | `#C81E28` |
| Dark | `#101010` | `#1C1C1C` | `#D6D6D6` | `#F1F1F1` | `#A6A6A6` | `#8DB4F2` | `#FF7B7B` |

- **Type:** Archivo at its widest and heaviest for numerals, Archivo Narrow for lists.
- **Paper and ink:** ink sits straight on the white ground in light, with no sheet edge; separation is by space and one thick rule per day.
  **Chips:** none; tags are bold (project), regular (person) or grey (topic) text after a slash. **Tasks:** grouped under numerals: a red "2
  overdue", a black "5 today". **Navigation:** four large words, the current one in black, the rest grey.
- **Signature:** the *hanging date*. A 96 px day number stays pinned in the left margin while that day's sittings scroll past.
- **Motion:** the pinned number swaps instantly at the day boundary; nothing else moves.
- **Risks:** the space it wants is the density Josh needs; weak for the Editor and tag pages; big black type can out-shout fine ink.
- **Helps:** 4, 9, and 1 only if titles exist.

## 3. Ranking, and what to mock up

1. **B. Field Book.** The only one whose metaphor does work: the red column fixes scanning on three screens, the ruled table suits dense
   lists, and it is both Josh's trade and a notebook. Nobody else's notes app looks like it.
2. **C. Drawing Set.** Strongest professional identity, and its dark theme is the most distinctive. Held back by costume risk and the cost
   of inverted ink. Its detail bubble could be borrowed by B.
3. **A. Bench.** Safest, cheapest, best for long hours, least memorable. It is also what B and C look like halfway through the token work,
   so it is the natural fallback.
4. **D. Day Journal.** Warmest, and nearest to what Josh liked elsewhere. Better on the Timeline than in Tasks or the Editor.
5. **E. Almanac.** Worth showing to widen the choice. One idea is worth keeping whatever wins: the hanging date.

**Suggested path:** tokens first (finding 8), then B, taking C's bubble and E's pinned date. Findings 3, 9 and 12 are small and need no
direction chosen, so they can ship before it.

**Screens that show the differences best** (the same invented content in every direction, light and dark):
1. **Timeline, one day:** two sittings, one with a title and one untranscribed, plus Pointed here. Shows paper, ink, time, navigation, and
   findings 1, 9 and 10. If only one screen gets built, build this.
2. **Tasks grouped by When:** 12 to 15 rows with all four states, two overdue, projects with names. The density test, where D and E are most
   likely to fail. Shows findings 3, 4, 6 and 7.
3. **Library reader, Ink + text:** one page beside its transcript with a task, a sketch line, a date mark and the tag strip. Shows whether
   the chrome competes with the handwriting.

Use drawn placeholder strokes for the ink, never a real page. Show at least one of the three at 1280 px wide.

## Sources
- Field books: [field-note
  layout](https://open-exam-prep.com/study-guides/nsps-cst-1/field-operations-notes-communication/field-note-bookkeeping), [physical
  format](https://jerrymahun.com/index.php/home/open-access/18-ii-meas-doc/64-meas-doc-c?showall=1)
- Drawing callouts: [cross-referencing and
  revisions](https://open-exam-prep.com/study-guides/are/ch17-pdd-documentation-specifications/pdd-cross-referencing-revisions) (a study
  guide, not the National CAD Standard itself)
- Fonts: [google/fonts OFL folder](https://github.com/google/fonts/tree/main/ofl), [Routed Gothic](https://github.com/dse/routed-gothic),
  [Atkinson Hyperlegible Next](https://fontsource.org/fonts/atkinson-hyperlegible-next/about)
- Sibling note: [joshin-code-inspiration.md](joshin-code-inspiration.md)
