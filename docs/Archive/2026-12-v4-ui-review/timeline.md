# v4 UI/UX review: Timeline and date browsing

Area: the Timeline destination (`TimelineFeed`, `TimelineHead`, `RangeMenu`, `ActivityStrip`, `StripScroll`, `FeedDay`,
`FeedCard`, `FeedPart`, `FeedEnd`), the Library's hover-to-Timeline (`SittingHover`, `SittingInk`), the Days panel
(`DatesTab`), the filter menu (`BookFilterMenu`, `TagFilterColumn`) and the stores and libs behind them
(`stores/timeline.js`, `lib/timeline*.js`, `lib/book-types.js`, `lib/storage/load-range.js`).

Method: read the code at `6f41066` (v3.30.1). Nothing was run. Line numbers are as of that commit.

Earlier review (`docs/TAGS-TASKS-UX-REVIEW.html`, Oct 2026): its Timeline items were **G15 / T15** (no tags or
open-task count on feed cards). **Still open:** `FeedPart` has no tag or task row, and `KNOWN-LIMITATIONS.md` still
lists "no tags on Timeline cards". The v3.25/3.26 tag filter covers *filtering* by tag, not *seeing* tags on a card.
Not raised again below.

## 1. Summary

- **Filters are strong but hidden and unevenly remembered.** Books, notebook type and tags all sit behind one button
  labelled "All books". Book exclusions persist across launches, the type filter is shared with the Library home and
  persists, and tags are session-only. The app opens on the Timeline, so a filter from last week can quietly hide
  today's ink.
- **What the feed shows is not what a load brings in under a tag filter.** Cards and counts are narrowed to the tags'
  blocks. "Load sitting / day / range into Editor" ignores block scope and loads all the ink in that time window.
- **Block scope is barely explained.** The filter's help text says "keep pages with any of them". The feed actually
  shows only the tagged blocks, and the only explanation is a grey legend on each strip and a "narrowing…" suffix.
- **You lose your place.** Open page → Library → Back returns to the Timeline scrolled to the top, because the feed
  remounts. The strip's zoom is remembered but the feed's position is not.
- **The range changes behind your back.** Endless scroll widens the range itself, so the Range ▾ label, the summary,
  ‹ › and "Load range into Editor" all change as you scroll. Coming in from the Library replaces the range with one day.
- **First run and empty states are dead ends.** An empty data folder gives a blank grey pane and "Pick a range" with
  disabled presets. Several "nothing here" notes name a fix but offer no button for it.
- **"Sitting" and "day" are core words with no explanation.** The 20-minute rule appears nowhere in the UI, and load
  actions sit at different depths depending on how many pages a sitting touched.
- **Smaller wording drift:** "Dates tab" in help text (the tab is "Days"), books vs notebooks, no year on day
  headings, presets that overlap Today.

## 2. Findings

### TL-01 · Filters from last session silently hide ink at launch
**Severity:** confusing (borders on bug)
**Where:** `src/stores/timeline.js:57-103` (book exclusions in localStorage), `:110-113` (type filter, shared with the
Library home via `bookTypeFilter`), `:122-123` (tags, session-only), `:320-325` (default day),
`src/components/dates/BookFilterMenu.svelte:83`

**Problem:** The three filters persist differently. Book exclusions survive a restart, type survives and is shared with
the Library, and tags reset. The app opens on the Timeline, and the only sign of a filter is a blue tint on a button
that still says "All books" when only a type is set. The default day is picked from the book exclusions only, not the
type or tag filter (`timeline.js:322`), so the feed can open on a day that the type filter empties ("No ink in … for
this filter").

**Fix:** Show active filters as removable chips in the head, with one "Clear filters" action, whenever any filter is on.
Pick the default day from `timelineIndexByBooks` (books + type). Either make book exclusions session-only like tags,
or keep them and add a one-time hint at launch ("Filter kept from last time · Clear").

```
Before
‹ 3 November 2026 ▾ ›  Today  1 day with ink · 2 pages · 310 strokes     [⏷ All books ▾] [Load range into Editor]
                                       (type "Work" is on; blue tint is the only clue)

After
‹ 3 November 2026 ▾ ›  Today  1 day with ink · 2 pages · 310 strokes     [⏷ Filter (2) ▾] [Load range into Editor]
Filtered:  [Work ×]  [P2026-141 ×]   Clear filters        ← kept from last session
```

### TL-02 · Under a tag filter, loads bring in more ink than the card shows
**Severity:** inconsistent (wrong result for the user)
**Where:** `src/components/viewer/TimelineFeed.svelte:264-281`, `src/lib/storage/load-range.js:59-170`
(`importWindow` splits on `startTime` only), `src/components/viewer/FeedDay.svelte:88-97`

**Problem:** The card and the head's counts use only the tagged blocks' strokes (`narrowDayPages`, `scopeIndex`). The
three loads pass only pages and a time window, so every stroke in that window comes in as live ink, including ink
outside the tag. The head says "310 strokes" and the Editor receives 1,800. The load-range comment ("nothing else on
those pages can fall inside it") no longer holds once a sitting is built from scoped strokes.

**Fix:** When a tag filter is on, pass the scoped stroke ids (or the scope) to the import. Load them as live strokes
and load the rest of each page as context ink, which is exactly what the card draws. Until then, say so on the
action: "Load sitting (whole pages, tag filter ignored)".

```
Before   card: 1 sitting · 42 strokes (tagged block, rest grey)
         ⋯ Load sitting into Editor  →  Editor: 380 live strokes

After    ⋯ Load sitting into Editor  →  Editor: 42 live strokes, 338 grey context
         (toast) Loaded 42 strokes in the P2026-141 blocks; the rest of the page is grey context
```

### TL-03 · One "All books" button hides three filters with three separate resets
**Severity:** confusing
**Where:** `src/components/dates/BookFilterMenu.svelte:64-68` (label), `:96` (type select), `:102` ("All"),
`:122` (help note), `src/components/dates/TagFilterColumn.svelte:25` ("Any")

**Problem:** The button's label leads with books even when only tags are set ("All books · P2026-141"). Nothing in the
closed state says tags or types can be filtered there. Resetting takes "All" for books, "Any" for tags and the type
select, and nothing resets all three. The help note says "Applies to the Dates tab", but that panel is labelled
**Days** (`LeftPanel.svelte:47`). "Only" appears only on hover.

**Fix:** Label the button "Filter", with a count when active. Add a footer "Reset all" that clears books, type and
tags. Use the same word, "All", for both column resets. Fix the note to "Days panel" (or drop it). Show "Only" faintly
at all times.

```
Before                                    After
[⏷ All books · P2026-141 ▾]               [⏷ Filter · 1 tag ▾]
┌ Notebook type [Work ▾] ─────────────┐   ┌ Notebook type [Work ▾] ─────────────┐
│ INCLUDE BOOKS   All │ TAGS     Any  │   │ NOTEBOOKS   All     │ TAGS      All   │
│ ☑ JPI Dotted  4,210 │ ☑ P2026-141 3 │   │ ☑ JPI Dotted 4,210 Only│☑ P2026-141 3 Only│
│ ...                 │               │   │ ...                 │                 │
│ Book counts are strokes, … Applies  │   │ Shows only the tagged blocks. Counts: │
│ to the Dates tab, the timeline …    │   │ strokes / pages in the range.         │
└─────────────────────────────────────┘   │                       [Reset all]     │
                                          └─────────────────────────────────────┘
```

### TL-04 · Block scope is applied but barely explained
**Severity:** confusing
**Where:** `src/components/dates/BookFilterMenu.svelte:88` ("narrowing…"), `:122` ("Ticked tags keep pages with any
of them"), `src/components/viewer/FeedPart.svelte:101-106`, `:194-196`, `src/lib/timeline-tags.js:102-110`

**Problem:** The help text promises pages, but the feed shows only the blocks under the tag, with the rest of the page
grey. The only explanations are "· narrowing…" on the button and a legend inside each strip. "Whole sitting shown:
relink this page to narrow it to the tag" names a fix but sits inside the zoom button with `pointer-events: none`, so
there's nothing to click. The `whole-page` reason (tag named nowhere on the page) and `unreadable` show no note, so
some cards are narrowed and others aren't with no visible reason.

**Fix:** Add a line to the head summary while a tag filter is on ("Only the blocks under P2026-141"). Make the
scope note a real control under the strip ("Not narrowed: transcript not linked to ink · Relink…", which opens the
existing Relink dialog for that page). Give `whole-page` its own note ("Tag not written on this page: whole page
shown").

```
Before
┌ JPI Dotted · P42 ───────────────────── [Open page] ⋯ ┐
│  ~~~ ink ~~~                [▬ Grey: outside the tagged blocks…]
│  ~~~ ink ~~~          [Whole sitting shown: relink this page…]   (not clickable)
└──────────────────────────────────────────────────────┘

After
1 day · 2 pages · 310 strokes · only the blocks under P2026-141
┌ JPI Dotted · P42 ───────────────────── [Open page] ⋯ ┐
│  ~~~ ink ~~~                [▬ Grey: outside the tag]  │
├──────────────────────────────────────────────────────┤
│ ⚠ Not narrowed: this page's lines aren't linked to ink.  [Relink…] │
└──────────────────────────────────────────────────────┘
```

### TL-05 · Open page → Back returns to the top of the feed
**Severity:** confusing (high frequency)
**Where:** `src/App.svelte:269-270` (feed unmounts off-destination), `src/components/viewer/TimelineFeed.svelte:188-197`
(`lastKey = ''` → `toTop()` on every mount), `src/components/viewer/ActivityStrip.svelte:21-24` (the strip *does*
keep its view)

**Problem:** Opening a page from a card is the feed's main action. Coming back with Back (or the Timeline tab) remounts
the feed and scrolls it to the top of a range that endless scroll may have grown by weeks. The card you opened is
gone, and the strip beside it keeps its zoom, which makes the reset feel like a glitch.

**Fix:** Keep the in-view day (and the opened card's key) in a module-level variable, like `savedView` in
ActivityStrip. On remount, when the range and filter key are unchanged, jump to that day instead of `toTop()` and
briefly outline the card you opened.

```
Before                                   After
Timeline (scrolled to Tue 28 Oct)        Timeline (scrolled to Tue 28 Oct)
  [Open page] → Library → ‹ Back           [Open page] → Library → ‹ Back
Timeline — top: Mon 3 Nov                Timeline — Tue 28 Oct, card outlined ┃
```

### TL-06 · Coming in from the Library drops the sitting and can land on a filtered-out page
**Severity:** confusing
**Where:** `src/components/viewer/PageSpreadView.svelte:186-191` (`openTimelineDay(day)`),
`src/components/viewer/PageInk.svelte:234` (the hover dispatches `startTime`, which is dropped),
`src/components/viewer/SittingHover.svelte:176` ("Timeline ›"), `src/components/layout/SearchField.svelte:116-119`

**Problem:** Clicking ink ("Timeline ›") or a written-on chip replaces the Timeline's range with that one day and opens
the feed at the top of the day. It doesn't scroll to the sitting that was clicked. If the page's notebook, type or tag
is filtered out, the feed says "No ink in 3 November 2026 for this filter", about the page you were just reading.

**Fix:** Pass `startTime` through and jump to (and flash) that sitting's card with `requestFeedJump`. If the source
page is filtered out, show a one-line banner with a temporary include: "JPI Dotted is hidden by your filter · Show it
this time". Optionally keep the old range so Back restores it (see cross-area notes).

```
Before                                        After
Library: hover ink → "Tue 28 Oct, 9:10 Timeline ›"
Timeline: 28 October 2026                     Timeline: 28 October 2026
  No ink in 28 October 2026 for this filter     ⓘ JPI Dotted is hidden by your filter. [Show it this time]
                                                9:10 ┃ JPI Dotted · P42   ← outlined
```

### TL-07 · Scrolling widens the range, and Load range follows it
**Severity:** confusing
**Where:** `src/components/viewer/TimelineFeed.svelte:16-23`, `:126-138` (`extendWhileNear` → `setTimelineRange`),
`src/components/viewer/TimelineHead.svelte:29-32`, `:62-65`, `src/lib/timeline-feed.js:320-331` (‹ › step by the length)

**Problem:** This is by design, so the Days panel and the loads match the feed. To the user, though, the range they
picked ("3 November") becomes "24 October – 3 November" after a scroll. "Load range into Editor" then loads all of it,
with a confirm only above 12,000 strokes. ‹ › now jump by 11 days.

**Fix:** Keep the behaviour but make it visible and undoable. While the range is wider than the one picked, show
"+ 8 earlier days from scrolling · Back to 3 Nov" under the range. Put the size on the load button ("Load 4,210
strokes into Editor").

```
Before
‹ 24 October – 3 November 2026 ▾ ›  Today   5 days with ink · 9 pages · 4,210 strokes   [Load range into Editor]

After
‹ 24 October – 3 November 2026 ▾ ›  Today   5 days with ink · 9 pages · 4,210 strokes   [Load 4,210 strokes…]
  grown by scrolling from 3 Nov · Back to 3 Nov
```

### TL-08 · Loads add to the canvas without saying so
**Severity:** confusing
**Where:** `src/lib/storage/load-range.js:47-49` (merge, never replace), `src/components/viewer/TimelineFeed.svelte:246-252`
(`afterLoad` also sets the canvas order to date)

**Problem:** Loading a sitting, then a day, leaves both on the canvas. The only feedback is an Activity Log line. The
merge is the right, safe rule because it can't discard unsaved work, but the user isn't told about it. The load also
switches the Editor's page order to "date" with no notice.

**Fix:** When the canvas already holds strokes, say what will happen before navigating: "Adds 312 strokes to the 1,240
already in the Editor." Offer "Clear canvas first" only when there are no unsaved changes. After loading, show a
toast in the Editor naming what was added.

```
Before                                  After
⋯ Load day into Editor → Editor         ┌ Load Tue 28 Oct into the Editor ─────────────┐
  (canvas now: yesterday + today)       │ Adds 312 strokes to the 1,240 already there. │
                                        │      [Clear canvas first]  [Add]  [Cancel]   │
                                        └──────────────────────────────────────────────┘
```

### TL-09 · First run: a blank pane that says "Pick a range"
**Severity:** confusing (first impression)
**Where:** `src/components/viewer/TimelineFeed.svelte:298-336` (footer only `{#if range.from}`),
`src/components/viewer/TimelineHead.svelte:29-32`, `src/components/viewer/RangeMenu.svelte:73-76` (presets disabled
without an extent), `src/components/viewer/ActivityStrip.svelte:171` (no strip)

**Problem:** The app opens here. A new data folder with no ink has no range, so the feed renders nothing, the head says
"Pick a range", the Range ▾ presets are disabled, the strip is absent and Load is greyed out. With no folder at all,
the text says "Choose a data folder in Settings" and has no button.

**Fix:** Add a proper empty state with the two real next steps.

```
Before                                   After
‹ Pick a range ▾ › Today  Pick a range   ┌──────────────────────────────────────────────┐
                                          │  No ink yet                                  │
   (empty grey pane)                      │  Write with the pen, or bring in what's in   │
                                          │  its memory. Pages appear here by day.       │
                                          │  [Connect pen]  [Import from pen memory]     │
                                          │  Data folder: D:\Smartpen  ·  Change…        │
                                          └──────────────────────────────────────────────┘
```

### TL-10 · "Sitting" is never explained, and its actions move with the page count
**Severity:** confusing
**Where:** `src/components/viewer/FeedCard.svelte:59-68`, `:82-109`, `src/components/viewer/FeedPart.svelte:131-134`,
`src/components/viewer/FeedDay.svelte:160-167`, `src/lib/timeline-feed.js:37` (`SESSION_GAP_MS` = 20 min)

**Problem:** "Sitting" is the feed's unit and appears in "Load sitting into Editor" and "Show only this sitting", but
nothing says what it is: ink with no break longer than 20 minutes, across pages. A one-page sitting puts its Load in
the page's ⋯. A multi-page sitting puts it in a second ⋯ in a card header, and each page has its own ⋯ without it. The
same action sits at two depths.

**Fix:** Give the rail's time dot a tooltip and the card meta a short explainer on first hover ("One sitting: writing
with no gap over 20 min"). Always draw the slim card header with one ⋯ for the sitting (Load, Print). Keep page-level
⋯ for "Show the whole page" only.

```
Before (1 page)                         Before (2 pages)
9:10 ● ┌ JPI · P42  9:10–9:55 [Open] ⋯┐  9:10 ● ┌ JPI · P42, P43  9:10–10:30 · 2 pages  ⋯┐
       │  ink                          │         ├ JPI · P42  9:10 · 210 strokes  [Open] ⋯┤
                                                 
After (both)
9:10 ● ┌ Sitting 9:10–9:55 · 45 min · 210 strokes ⓘ                 ⋯ ┐ ← Load / Print
       ├ JPI Dotted · P42                         [Open page] ⤢  ┤ ← whole page toggle
```

### TL-11 · Day headings and the Days panel omit the year
**Severity:** polish
**Where:** `src/components/viewer/FeedDay.svelte:135-137`, `src/components/dates/DatesTab.svelte:56-60`,
`src/components/viewer/TimelineFeed.svelte:322-324` ("— nothing written" gaps)

**Problem:** The range label has a year, but "Tuesday, 28 October" does not. Scrolling back past New Year, or using a
30-day preset across it, gives sticky headings that don't say which year.

**Fix:** Add the year when it isn't the current year.

```
Before  Tuesday, 30 December                    After  Tuesday, 30 December 2025
```

### TL-12 · Range presets overlap Today and "1 day" is ambiguous
**Severity:** confusing
**Where:** `src/lib/timeline-range.js:14-38`, `src/components/viewer/RangeMenu.svelte:62-77`,
`src/components/viewer/TimelineHead.svelte:56-57`

**Problem:** The menu offers "Latest day with ink", "1 day", "7 days" and "30 days", and the head has Today. "1 day"
means "the end day of the current range", which nobody can guess, and it reads the same as Today and Latest. "To" has
no max while "From" does.

**Fix:** Show the resulting dates under each preset and use clearer names: "Last day with ink · 3 Nov",
"Just 3 Nov (the end day)", "7 days to 3 Nov", "30 days to 3 Nov". Give "To" the same max.

```
Before                     After
[Latest day with ink]      [Last day with ink   3 Nov]
[1 day] [7 days] [30 days] [Week to 3 Nov  28 Oct–3 Nov]  [30 days to 3 Nov]
```

### TL-13 · Activity strip gestures and markers are undiscoverable
**Severity:** polish
**Where:** `src/components/viewer/ActivityStrip.svelte:170-227`, `:198-200` (red spy line has a `title`, but
`pointer-events: none` hides it), `src/components/viewer/StripScroll.svelte:38`

**Problem:** You can drag to pick, drag the window, drag its edges, zoom with the wheel and use ←/→. None of this is
shown. The red line ("day at the top of the feed") has no legend or tooltip it can show, and red is otherwise the
app's error / accent colour.

**Fix:** Show a one-line hint under the strip on first hover ("Drag to pick days · drag the box to move · wheel to
zoom"). Draw the spy line in the window's blue with a small ▾ marker, and say what it is in the hint.

```
Before   ▁▃▅█▂▁  ┃[▆█▃]▁▂   (red line, no legend)
After    ▁▃▅█▂▁  ▾[▆█▃]▁▂
         Drag to pick days · drag the box to move · wheel to zoom · ▾ = day at the top of the feed
```

### TL-14 · The Days panel looks interactive where it isn't, and says nothing about filters
**Severity:** confusing
**Where:** `src/components/dates/DatesTab.svelte:80-100`, `:103`

**Problem:** The panel's title line has the tooltip "Set the range from the date at the top of the Timeline" but isn't a
control. The page chips look like buttons but are plain spans, so they can't open the page. When a filter is on, the
panel doesn't say so, and its empty text ("No ink captured in this range.") differs from the feed's ("No ink in … for
this filter").

**Fix:** Make the chips open the page in the Library, as the feed's Open page does. Replace the tooltip with plain
text. Add a "Filtered: Work · 1 tag" line that opens the filter. Use the feed's empty wording.

```
Before                                  After
5 days with ink · Fri 24 Oct – Mon 3 Nov 5 days with ink · Fri 24 Oct – Mon 3 Nov
                                        Filtered: Work · P2026-141   (click to change)
Mon 3 Nov  [In view]   310 strokes · 2 pg Mon 3 Nov  [In view]   310 strokes · 2 pages
 (JPI · P42 210) (JPI · P43 100)         [JPI · P42 210] [JPI · P43 100]   ← open in Library
```

### TL-15 · Dead-end messages name a fix but don't offer it
**Severity:** polish
**Where:** `src/components/viewer/TimelineFeed.svelte:299`, `src/components/viewer/FeedEnd.svelte:30-32`, `:44-46`,
`src/components/viewer/FeedDay.svelte:188`

**Problem:** "Choose a data folder in Settings" has no button. "No ink in … for this filter" has no "Clear filters".
"No ink for this day on disk any more — the capture-date index may be out of date" has no Refresh, even though
`loadTimeline({ force: true })` exists and the error state already uses it for Retry.

**Fix:** Add the button that each message implies.

```
Before  No ink in 3 November 2026 for this filter
After   No ink in 3 November 2026 for this filter   [Clear filters]

Before  No ink for this day on disk any more — the capture-date index may be out of date.
After   This day's ink isn't on disk any more.   [Refresh dates]
```

### TL-16 · Feed order lives in a different menu from the feed's controls
**Severity:** polish
**Where:** `src/components/layout/ViewMenu.svelte:94-103`, `src/lib/pane-toolbar.js:37`,
`src/components/viewer/TimelineHead.svelte:46-67`

**Problem:** Newest / Oldest first is in the pane toolbar's View menu, the only View option on the Timeline. It
changes where the feed scrolls to, what endless scroll grows, ‹ › direction words ("Show later days") and the Days
panel order. The head that holds every other feed control doesn't show it.

**Fix:** Add a small order toggle beside Today ("Newest first ⇅"). Keep the View menu entry or drop it.

```
Before  ‹ 3 Nov ▾ › Today  …                 After  ‹ 3 Nov ▾ › Today  ↓ Newest first  …
```

## 3. Vocabulary table

| Concept | Label / verb in this area | Where |
|---|---|---|
| Load into Editor | "Load range into Editor" | `viewer/TimelineHead.svelte:64` |
| | "Load day into Editor" | `viewer/FeedDay.svelte:161` |
| | "Load sitting into Editor" (tooltip "The rest of each page comes along as grey context") | `viewer/FeedCard.svelte:60-61` |
| | "Put this range's ink on the Editor canvas" (tooltip) | `viewer/TimelineHead.svelte:63` |
| | confirm "Load N strokes into the Editor? That is a lot of ink for one canvas…" | `viewer/TimelineFeed.svelte:276-278` |
| Open in Library | "Open page" (tooltip "Open this page in the Library") | `viewer/FeedPart.svelte:149-153` |
| Library → Timeline | "Timeline ›" on hovered ink | `viewer/SittingHover.svelte:176` |
| Page name | "{alias} · P{id}" (alias-only) | `viewer/FeedCard.svelte:94, 104`, `dates/DatesTab.svelte:65`, `viewer/FeedDay.svelte:203` |
| | multi: "{alias} · P149, P167 + {alias2} · P3" | `viewer/FeedCard.svelte:56` |
| | (Library uses "{alias} — P{id}", Editor "… / Page N") | `viewer/PageSpreadView.svelte:148`, `transcription/TranscriptionView.svelte:67` |
| Book / notebook | "All books", "N of M books", "Include books", "Show only this book" | `dates/BookFilterMenu.svelte:64, 101, 113` |
| | "Notebook type", "All types", "No type", "No notebooks of this type." | `dates/BookFilterMenu.svelte:96, 117`, `lib/book-types.js:131-132` |
| | "No tagged pages in these notebooks." | `dates/TagFilterColumn.svelte:47` |
| Tag | "Tags", "Any", "Find a tag", "Only", "Show only this tag", "No tag matches." | `dates/TagFilterColumn.svelte:24-49` |
| | "· N tags" / "· {tag label}" in the filter button; "· narrowing…" | `dates/BookFilterMenu.svelte:66-67, 88` |
| | "Ticked tags keep pages with any of them. Applies to the Dates tab, the timeline and loads into the Editor." | `dates/BookFilterMenu.svelte:122` |
| Block scope | "Grey: outside the tagged blocks, or other times" | `viewer/FeedPart.svelte:102` |
| | "Whole sitting shown: relink this page to narrow it to the tag" / "…: not transcribed yet" | `viewer/FeedPart.svelte:105-106` |
| Relink | "relink this page" (text only, no action) | `viewer/FeedPart.svelte:105` |
| Sitting | "Load sitting into Editor", "More for this sitting", "Show only this sitting" | `viewer/FeedCard.svelte:60, 88`, `viewer/FeedPart.svelte:132` |
| | "Times · Hover ink to see when it was written" (the Library's sitting hover) | `layout/ViewMenu.svelte:107-110` |
| Day | "Days" (panel tab) | `layout/LeftPanel.svelte:47` |
| | "Dates tab" (in help text) | `dates/BookFilterMenu.svelte:122` |
| | "N days with ink · N pages · N strokes" | `viewer/TimelineHead.svelte:30-31` |
| | "N strokes · N pg" / "In view" | `dates/DatesTab.svelte:89-90` |
| | "— nothing written" (gap), "N later" (between sittings) | `viewer/TimelineFeed.svelte:323-324`, `viewer/FeedDay.svelte:148` |
| | "More for this day" | `viewer/FeedDay.svelte:160` |
| Range | "Pick a range", "Change the range", "From", "To" | `viewer/RangeMenu.svelte:56-57, 66, 70` |
| | presets "Latest day with ink", "1 day", "7 days", "30 days" | `lib/timeline-range.js:14-19` |
| | "Earlier range" / "Later range", "Today" | `viewer/TimelineHead.svelte:49, 53, 56-57` |
| | "Earlier / Later days load as you scroll", "Show earlier days" / "Show later days" | `viewer/FeedEnd.svelte:34, 37` |
| End / empty | "No ink in {range}[ for this filter]", "Nothing written[ matching this filter] yet", "That's everything — the first ink … is from …", "You're up to date — the last ink … is from …", "Back to top" | `viewer/FeedEnd.svelte:31-55` |
| | "No ink captured in this range." | `dates/DatesTab.svelte:103` |
| Loading | "Reading capture dates…", "Reading N pages…", "N of M", "Loads as you scroll closer", "Loading…", "Retry" | `viewer/TimelineFeed.svelte:302-304`, `viewer/FeedDay.svelte:192-206`, `dates/DatesTab.svelte:76-78` |
| Errors | "Couldn't read this day's pages: …", "No ink for this day on disk any more — the capture-date index may be out of date." | `viewer/FeedDay.svelte:188, 197` |
| Page view | "Show the whole page" / "Show only this sitting" | `viewer/FeedPart.svelte:132, 159` |
| Print | "Add page to print list", "Add N pages to print list", "Add the day's N pages to print list" | `viewer/FeedCard.svelte:66`, `viewer/FeedDay.svelte:165` |
| Order | "Newest first" / "Oldest first" (View menu) | `layout/ViewMenu.svelte:99-101` |
| Save / edit / transcribe / delete / task states / sketch | none in this area: the Timeline is read-only and shows no transcript, tags or tasks on cards | n/a |
| Cancel / close / done | No buttons; menus close on Escape or an outside click; the large-load confirm uses `window.confirm` (OK / Cancel) | `viewer/RangeMenu.svelte:44`, `dates/BookFilterMenu.svelte:75` |
| Destinations | "Library", "Timeline", "Editor" used consistently; "timeline" lower-case in one help note | `dates/BookFilterMenu.svelte:122` |

## 4. Cross-area notes

- **Library:** `PageInk.svelte:234` dispatches `startTime` on a sitting click; `PageSpreadView.svelte:186` drops it (see TL-06).
- **Shell / Back–Forward:** view history doesn't record the Timeline range or scroll. Timeline (range R) → page →
  written-on chip (range X) → Back → Back gives the Timeline on X, not R (`stores/view-history.js:40-49`).
- **Shell:** every destination switch unmounts the pane (`App.svelte:269-280`), so all Timeline state that isn't in a
  store is lost (TL-05).
- **Shell:** the View menu's only Timeline option is Order (`lib/pane-toolbar.js:37`, TL-16).
- **Editor:** a Timeline load silently sets `canvasPageOrder` to "date" (`TimelineFeed.svelte:248`), which overrides
  the Editor's own order control.
- **Editor:** loads merge into the canvas (`load-range.js:47`), and under a tag filter they ignore block scope (TL-02, TL-08).
- **Library / tags:** `bookTypeFilter` is shared by the Library home, Contents and the Timeline. Changing it in the
  Timeline filter changes the Library too, with no hint in either place.
- **Tags-tasks:** earlier review G15 / T15 (tags and open-task count on Timeline cards) is still open.
- **Docs:** `KNOWN-LIMITATIONS.md:18` ("range can be set in two places") is stale: the Days panel lost From / To in
  v3.14.0. `:128` ("one tile per page, filed under its first day") looks stale too: `DatesTab` lists the page under
  each day via `pagesOnDay`. `DatesTab.svelte:9-12` header comment still says it "keeps the range fields".
- **Transcription / relink:** `KNOWN-LIMITATIONS.md:127` says cards show no transcript because stored `lineId`s are
  unreliable. With Relink (v3.21) and `isTrustworthyTranscript`, trusted pages could now show the sitting's lines
  under the strip. That's a v4 opportunity, not a defect.
