# Date marks: relative dates in the ink — spec

Status: **decisions settled** (Josh, 2026-12-01, all recommendations accepted; D8 deferred until Phase 3 is in use);
**Phase 1 built** (v4.2.0, 2026-12-01: parser, `lineDays`, `stores/date-refs.js`, Tasks When); **Phase 2 built** (v4.3.0,
2026-12-02: "Pointed here", `lib/pointed-here.js`, `PointedHere.svelte`); **Phase 3 built** (v4.4.0, 2026-12-02: ink marks
in the reader, `lib/viewer/date-ink.js`, `DateMarkLayer.svelte`, `DateMarkChip.svelte`, View ▾ → Date marks); **marks on the
Timeline's strips** (v4.5.0, 2026-12-02, D7 revised: `lib/viewer/feed-date-marks.js`, `FeedStrip.svelte`); Phase 4 not
started (D8: decide after Phase 3 is in use). Phase 2 as built: the
list sits under the day heading, not in it; a row shows the day written, not the time (`lineDays` holds days); a D3
guess is listed with "?".
Built differently from the text below, on purpose: the task summary gained `lineIndex` (it carried no line index);
`refsByPage` anchors on the raw index (see 1.3); a written date over a year from its anchor is no mark ("dated 7/27/94"). Mockup:
[DATE-REFS-MOCKUP.html](DATE-REFS-MOCKUP.html). Feasibility review on the same day: about 75% at a moderate effort
for Phases 1–3; Phase 4 is optional.

## Goal

Josh writes "tomorrow", "Friday", "next week", "12/14" in his notes. Each of those means a day, and the app knows
when the ink was written, so it can work the day out. Make that day **live**:

1. **Tasks get a When.** A task whose own text names a day shows that day, and overdue when it has passed
   ("Send IFR set to city Friday", written Tue Dec 1 → Fri Dec 4).
2. **A day lists what pointed at it.** The Timeline's day head shows earlier notes that named that day
   ("Roof Trusses come tomorrow", written Wed Nov 4 → under Thu Nov 5).
3. **The ink carries the mark.** In the Library reader a faint underline sits under the strokes of the date words, the
   resolved day shows on hover, and a click opens that day in the Timeline. Josh reads ink, not transcript text, so
   the mark has to be on the strokes.

Out of scope: times of day ("at 3pm"), calendar export (the planner `.ics` idea in KNOWN-LIMITATIONS stays separate,
though it could later read the same refs), and writing anything back into a transcript.

## What the data says (2026-12-01)

A search of the data folder found about 15 genuine forward references for "tomorrow", "Friday" and "next week" alone,
and as many false hits: "Next to Grace…", "2 week notice", "50-75 cars per week", "week long Revit training",
"John Crew **called** Friday" (a past Friday). The grammar below is narrow on purpose: a missed date costs nothing,
a wrong mark costs trust.

Pages span days: P96 (JPI Dotted) holds ink from May 11 to Oct 23. **A date must be resolved against its own line's
ink, never the page's date** (CLAUDE.md, Capture dates: capture date comes only from stroke `startTime`).

## Phase overview

| Phase | Release (tentative) | Contents | Depends on |
|---|---|---|---|
| 1 | 4.1 | Parser `lib/date-refs.js`; per-line anchor day in `_timeline.json`; Tasks When column | none |
| 2 | 4.1 | Timeline day head: "Pointed here" | 1 |
| 3 | 4.2 | Reader ink marks (underline, hover, click) | 1 |
| 4 | later, optional | Word-exact ink for newly transcribed pages (MyScript word boxes kept for date words) | 3 |

**No PageDoc change in Phases 1–3.** Refs are computed when read, from text the scan already holds and an anchor the
capture-date index already reads. Phase 4 adds one optional line field; `PAGE_DOC_VERSION` stays `"2.0"`.

---

## Phase 1 — Parser, anchor, Tasks When

### 1.1 The parser (`src/lib/date-refs.js`, pure)

`findDateRefs(text)` → `[{ start, end, phrase, rule, args }]`: character spans in one line's text, unresolved.
`resolveDateRef(ref, anchorDay)` → `{ from, to, unit: 'day'|'week'|'month', dir: 'ahead'|'back'|'same', firm }`,
day keys (local, `lib/timeline.js` `dayKey`). Two steps, so the spans can be found once per text and resolved per
anchor.

The grammar, everything else is plain text:

| Written | Means | Unit |
|---|---|---|
| today, tonight, tomorrow, tmrw, yesterday, last night | ±0 / +1 / −1 day | day |
| Monday … Sunday, Mon / Tue / Tues / Wed / Thu / Thur / Thurs / Fri / Sat / Sun (whole word, any case; three-letter forms only with a capital, so "sat" and "sun" stay words) | the next such day on or after the anchor (D1) | day |
| this / next / last + weekday | D2 | day |
| this / next / last week; end of week, EOW, early / end of next week | the Monday-to-Sunday week (Timeline columns use Monday weeks) | week |
| this / next / last month; end of month, EOM | calendar month | month |
| in N days / weeks; N days / weeks ago; N weeks from now | N counted from the anchor | day / week |
| Dec 14, December 14th, 14 Dec; 12/14, 12/14/26, 12/14/2026 | that date; with no year, D4 | day |

Never a date: a month name alone ("may", "march"), a bare number, "next" or "last" without a time word after it
("next to", "next step", "last one"), "per week", "a week", "N week notice", "weekly", "week long". Numeric dates are
read month first, as `search-query.js` already does; reuse its month table, but not its year rule (D4 differs: search
looks back from today, a note looks around its own day).

**Past tense** (D3): a weekday with no this / next / last, in a line where one of a short list of past-tense verbs
comes before it (called, met, said, was, were, had, did, went, came, sent, got, found, talked, spoke), resolves to the
previous occurrence and is marked `dir: 'back'`, `firm: false`. A `firm: false` ref shows a "?" on hover and is never
a task's When.

Tested in `src/lib/__tests__/date-refs.test.js` with the real phrases above (hits and misses) and the boundaries:
year end ("tomorrow" on Dec 31), a weekday on its own day, "next Friday" on a Thursday and a Saturday, 2/29.

### 1.2 The anchor: which day a line was written

Add **`lineDays`** to each `_timeline.json` entry: an array aligned with `transcript.lines`, each element the index
into the entry's sorted day keys of the earliest `startTime` among the strokes linked to that line, or `null` (no
linked ink). Built in main's `timelineEntry()` beside `extractCaptureDays()` / `pageLinked()`, which already read the
file; cached by mtime + size like the rest of the entry, so it costs nothing on a warm start. `TIMELINE_VERSION`
3 → 4 (a version-3 cache is re-read once). An index rather than a day key keeps the file small (~30 small integers a
page).

The renderer picks a line's anchor:

1. the line's own day, when `lineDays[i]` is set **and** the page is `linked` (a trustworthy transcript; on an
   untrusted page the links are wrong, CLAUDE.md, Transcription);
2. else the page's only capture day, when the page has one;
3. else **none**: the ref is found but not resolved. It never reaches a task's When or a day's list; the reader shows
   it as "date, day written unknown".

Alignment holds because `transcriptionText` has one row per transcript line (`buildTranscriptionText`, both mirrors);
a write changes mtime, so `lineDays` and the scan record are rebuilt together. If the row count and `lineDays.length`
ever differ, treat the page as rule 2.

### 1.3 The store (`src/stores/date-refs.js`)

Derived from the scan records (`transcriptionText`, `tasks`) and the **filtered** capture-date index
(`timelineIndexFiltered`, as every derived timeline store must). Holds:

- `refsByPage`: `"<bookKey>/<pageId>"` → `[{ lineIndex, start, end, phrase, from, to, unit, dir, firm, writtenDay }]`,
  parsed once per record and cached by `lastUpdated` + the index entry's `mtimeMs`.
  *As built:* anchors come from the **raw** `timelineIndex` entry (a tag filter's scoped entry has other `days`, and
  `lineDays` indexes the raw ones), and `refsByPage` covers every page (the Tasks view is not a Timeline view, as
  `libraryPageDates` is unfiltered); only `refsByDay` is limited to the pages in `timelineIndexFiltered`.
- `refsByDay`: day key → refs whose range covers it (day refs on their day; week refs on each day of the week; month
  refs left out in this release, see D6).

Cost: ~12k lines at 400 pages, one regex pass each, on scan load and on `refreshAfterSave(pages)` for the written
pages only. No page reads.

### 1.4 Tasks: When

`lib/tasks.js` `buildTaskRows()` gains `when: { day, firm }`: the first **firm** ref in the task's own text (not its
`heads`, D5), matched to the task by line index (`tasks` entries already carry it). The Tasks view adds a When column
(sortable, the pill in the mockup) and an **overdue** pill when the task is open (TODO or WAITING, `openTasks()`) and
`when.day` is before today. A task with no ref shows nothing. Nothing is stored; editing the text or re-transcribing
moves the When with it.

## Phase 2 — "Pointed here" on a Timeline day

The day head (`TimelineHead` / `TimelineHeadNotes`; pick the one that already holds per-day notes) shows
**N notes pointed here** when `refsByDay` has entries for the day, collapsed to the count by default, open to rows:
how long before it was written ("1 d before"), the line's text, the notebook and page (`pageLabel()`), and the
writing time. A row opens the page in the Library at that line (`openPageInLibrary`). Week refs list under "Sometime
this week". Refs written on the day itself about the day itself ("today") are left out: they add nothing to the day's
own sittings.

Respects every Timeline filter: a page excluded by notebook, type or tag filter contributes no rows (it reads
`timelineIndexFiltered`). Under a tag filter only refs inside the tags' blocks count (`lib/timeline-tags.js` scope,
by line).

## Phase 3 — Ink marks in the reader

*As built (v4.4.0):* step 3's word split is driven by the text's word count, not a fixed gap threshold. On the real
folder (83 trustworthy pages, 124 date phrases on lines with ink) a fixed threshold matched the word count on at most
28% of lines; splitting at the N − 1 widest gaps, trusted only when those gaps stand out (`MIN_CONTRAST`) and every
word sits near its share of the text (`MAX_MISS`), places about 90% of phrases on their own ink. Added for what real
pages do: a wrapped line's rows are read end to end; stray ink of the next line linked to this one (dashes, dots, a
sparse row) is left out; each row alone is tried too (the next line's ink posing as a wrap); a dash is read both joined
and apart ("schedule-just" written "schedule - just"); a line with much less ink than text (under 0.45 strokes per
letter) gets no mark. Marks that can't go on the ink (untrusted page, too little linked ink) are listed in a
**"N dates not marked"** list at the foot of the page's ink, not in the page header (PageHeader is left its size).
Not built: the same chip on the transcript row in Ink + text (TranscriptLines is at the component guideline).

### 3.1 Finding the strokes of a phrase

On a trustworthy page, `lib/viewer/date-ink.js` `phraseStrokes(lineStrokes, text, start, end)`:

1. Take the strokes linked to the line, in the page's reading frame (`strokesInTranscriptionFrame()`, so a rotated
   page works).
2. Sort them by x and split into **word clusters** at horizontal gaps wider than a threshold scaled to the line's
   height (the threshold is the one number to tune against the real data folder, as Deselect Decorative was).
3. Count the words of the line text before and inside the phrase. When the cluster count equals the word count, the
   phrase's clusters are those words.
4. Otherwise pick the clusters nearest the phrase's character position in proportion (character offset / text length
   ≈ x offset / ink width); if that is ambiguous, underline the whole line's ink and say so on hover ("in this line").

Indented and wrapped lines work because clusters come from the line's own linked ink. A task line's box (☐ / ☑) is
ink with no word in `text` (`parseTaskMarker` stripped it), so on a task line (`checked` not null) the leftmost
cluster is dropped before counting.

On an untrusted page: no underline; the reader's page header shows a small "N dates on this page" chip listing them,
anchored by rule 2 or unresolved.

### 3.2 Drawing and clicking

A `DateMarkLayer.svelte` beside `SketchMarkLayer` in `ReaderInk`: one thin underline per mark under its clusters'
box, accent colour for `ahead` / `same`, a muted second colour for `back`, the resolved day in a chip on hover or
focus (`dayLabel()`), Enter / click → `openTimelineAt({ day: from })`. A week opens at its Monday. Marks are
keyboard-focusable in reading order. A reader toggle **Date marks** (localStorage through `lib/safe-storage.js`,
default on, D7) hides them. Shown in Ink and Ink + text; in Ink + text the transcript row also gets the same chip.

Performance: marks are computed when a page opens from strokes the reader already holds (`doc`), only for lines with a
ref; no page read of its own, nothing during pen capture. The Editor shows no marks (it is for changing ink, and its
lines may be unsaved).

*As built on the Timeline (v4.5.0, D7 revised):* the feed's sitting strips (`FeedPart` → `FeedStrip`) carry the same
underlines and hover chip. FeedDay computes each page's marks once from the doc it already read for the strip
(`lib/viewer/feed-date-marks.js` `feedPageMarks`: `docDateRefs` on the RAW index entry, then `pageDateMarks` only on a
trustworthy page, memoised per doc, entry and turn), so a page without a date phrase costs one scan of its lines and no
extra map. A collapsed strip marks only dates whose ink is at least half in the sitting's own (black) strokes
(`marksInSitting`); the whole page marks every one; each mark is drawn in the first strip that holds its ink
(`marksByView`). There is no "N dates not marked" list on the feed. The strip body is a `div role="button"`, so a click
on a mark opens its day and never expands the strip, and Enter on a focused mark never toggles it. Opened from the
Timeline, the jump is its own Back / Forward entry (`pushCurrentView()`), since every Timeline view shares one history key.

## Phase 4 — Word-exact ink (optional, new pages only)

MyScript already returns every word's bounding box (the request asks for `bounding-box` and `words` in JIIX,
`myscript-api.js` `buildRequest`), and `parseMyScriptResponse` uses them only for line heights. At transcription, for
each word inside a date phrase (`findDateRefs` on the new line), find the strokes whose box lies in the word's box (x
and y converted with the batch origin, as `yBoundsToNcode()` does for y) and store on the line:

```jsonc
"dateInk": [{ "text": "tomorrow", "strokes": ["s1765313505107", "s1765313505311"] }]
```

Optional, written only when non-empty, ignored by older builds and by every other reader. `dateInk` is a hint: Phase 3
uses an entry only when its `text` is still found in the line's text and its strokes are still linked to the line, else
falls back to clusters. Every path that copies a line must carry it (the `kindFields()` / `markerField()` pattern), so
this phase touches the merge, `applyEditorLines`, Reset, Relink, Library Edit and the MCP's untouched-line check:
that list is why it is optional. Relink could fill it for old pages in the same write.

## Decisions (settled by Josh, 2026-12-01)

| # | Question | Decision |
|---|---|---|
| D1 | "Friday" written on a Friday | That day (today). |
| D2 | "next Friday" | The Friday of next week (Monday weeks), so on a Monday "next Friday" is 11 days away and "Friday" is 4. "this Friday" = the coming one. |
| D3 | Past tense ("called Friday") | Flip to the previous occurrence, mark as a guess (?), never a task's When. |
| D4 | A date with no year ("12/14") | The occurrence nearest the day written (Dec 14 written in Jan = last December). |
| D5 | A parent line "Monday meeting" with task children | Not inherited in this release; a task's When comes from its own text only. |
| D6 | Month refs ("next month", "EOM") on the Timeline | Marked in ink and offered as a When, not listed on Timeline days. |
| D7 | Date marks shown by default | On, in the Library reader and (revised 2026-12-02, v4.5.0: Josh reads the Timeline more) on the Timeline's strips; never in the Editor. One switch, View ▾ → Date marks, for both. |
| D8 | Phase 4 | Decide after Phase 3 has been used on real pages. |

## Risks

- **Misread handwriting** ("Friclay"): no mark. Accepted; a fix through Edit transcript brings the mark.
- **Wrong cluster** on cramped writing: the hover says "in this line" when unsure, and the whole line is underlined.
- **Wrong direction** on past events not caught by D3's verb list. The hover always shows "written Wed Nov 4", so a
  wrong day is visible.
- **`_timeline.json` growth**: ~30 small integers a page; measure at 1,000 pages before shipping Phase 1.

## Later, not in this spec

- MCP: `list_tasks` returns `when`; global search accepts `due:friday`, `pointed:dec 4`.
- Agenda view: everything pointing at the next 14 days.
- The planner `.ics` export reading `refsByDay`.
