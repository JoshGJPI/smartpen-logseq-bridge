# Testing

## Automated unit tests

Run with `npm test` (single pass) or `npm run test:watch` (watch mode).
Framework: **Vitest 4.1.1**, environment: **happy-dom**. Last counted run (2026-11-20, v3.24.0): 108 files, 2,367 tests, all passing (`npx vitest run --exclude '**/.claude/**' --exclude '**/node_modules/**'`). 99 files are in `src/lib/__tests__/` and 9 in `mcp/__tests__/`.

Existing test files (all in `src/lib/__tests__/`):

| File | What it tests |
|------|---------------|
| `stroke-storage.test.js` | ID generation, `convertToStorageFormat` (lineId/blockUuid), `convertFromStorageFormat` round-trip, bounds, deduplication, JSON/MD export builders, `formatTranscribedText` / `formatPageName` / `getPageProperties` |
| `myscript-api.test.js` | `parseMyScriptResponse` — line parsing, Y-bounds from word bboxes, fallback interpolation, indentation, checkbox normalisation; `yBoundsToNcode` (origin mapping, monotonicity, origin shift, 0-0 marker); `batchOriginY` (subset vs page anchor, round-trip with `yBoundsToNcode`, empty/NaN input) |
| `transcript-search.test.js` | `tokenize` (hyphen preservation, property filtering), `searchPages` (partial matching, ranking), `highlightMatches` (HTML escaping) |
| `scan.test.js` | `metaToRecord` — summary fields only (**never** `strokes`/`pageDoc`/`strokeData`: the residency contract), letter-suffix `pageId`/`suffix`, volume book keys split into `ncodeBook`/`volume`, distinct records per volume, numeric book as volume 1, transcribed inference |
| `stroke-filter.test.js` | `filterDecorativeStrokes` / `detectDecorativeIndices` — underlines (slope, short with writing on it, hyphen, strike-through kept, descender), loops (overshooting date oval, 3 mm circled digit, stray-mark loop, double-traced box), task boxes kept, multi-stroke boxes (two Ls, four sides, time gap, L pair, a letter written inside not joining), per-page grouping |
| `capture-bar.test.js` | `shouldShowCaptureBar`: hidden while reading with nothing to do; shown in the Editor, with a pen connected, with unsaved strokes, during transcription / transfer, never for a Library draft alone (v3.31.0); missing fields read as false; `unsavedWork` / `unsavedLabel` (the draft first, volume keys and suffixed pages kept, the canvas only outside the Editor) |
| `v331-confirm-and-draft.test.js` | v3.31.0: the folder draft (`lib/folder-draft.js`: normalise, state, apply only a folder that answers, never a blank one); `afterConfirm` (sync under a boolean, Promise under the in-app confirm); `confirmDiscard` (fallback to `window.confirm` with no host, Keep editing / Discard edits, one question at a time); routes return a Promise and keep the draft on Keep editing; Relink `decisionsChanged` |
| `create-page.test.js` | Save copies as page (v3.31.0): `parsePageTarget` (volume keys, suffixed pages, errors), `placeCopies` (below the lowest stored ink with a gap; top / missing page unchanged; input untouched), `copiesLabel` |
| `pen-memory.test.js` | The pen dialogs (v3.31.0): `penBookStatus` (pages of every volume, unsaved canvas additions, risky), `penBookName`, `penBookStatusText`, `canDeleteFromPen` (Delete anyway per risky notebook), `penImportSummary` |
| `load-range-scope.test.js` | Timeline loads under a tag filter (v3.31.0): `splitWindow` with and without a scope, over `scopedStrokes` (the tagged block live, the rest context) |
| `tag-change.test.js` | Page-tag change labels (v3.31.0): pages that changed only, "already had it", dropped block corrections, several changes, nothing changed; `dismissLabel`, `keysWithout` |
| `myscript-errors.test.js` | MyScript failures (v3.31.0): `MyScriptError`, failure kinds by status and message, the stop rule, plain messages, `batchStopText`, the local monthly counter |
| `timeline-filters.test.js` | The Timeline's filter chips (v3.31.0): none, type + notebooks + tags, Only / Not / n of m notebooks, `filterButtonLabel` |
| `pen-match.test.js` | `electron/pen-match.cjs`: `pickRememberedDevice` (by id, id beats a name that matches another device, unique-name fallback, never between two same-named devices, never on the placeholder name, out of range → null), `normalizeTarget` |
| `plural.test.js` | `plural()`: singular only for exactly one, plural for zero and many, irregular plurals |
| `reading-order.test.js` | `lib/viewer/reading-order.js`: `buildSequence` (notebook then page, volume after its notebook, no Tag order for an unfiltered grid, Untagged always), `sequenceRecords`, `readerPageList` (Tag order only when the open page is in the sequence; book and page matched together) |
| `page-sittings.test.js` | `src/lib/viewer/page-sittings.js` — `pageDayGroups` (empty/missing page, single stroke and its ink box and day, a whole day kept together across long pauses, one group per day ascending, time order vs file order with `groupOf`, split at local midnight by start, untimed strokes in no group, origin dot ignored in bounds, missing `endTime`), `buildHitIndex`/`hitTest` (on-stroke, tolerance edge and end cap, blank paper, nearest wins where groups overlap, exact tie keeps the earlier stroke, multi-cell segments, single-point dots, untimed ink skipped, empty/bad input), `hoverTolerance` (zoom scaling, far-out cap, zero size), `formatSittingLabel` (shared AM/PM, single moment, across noon, across midnight, no start) |
| `page-svg.test.js` | `computeStrokeBounds`, `strokeToPathD` (scaling, normalisation, <2-point skip), `generateThumbnailSVG` (empty placeholder, dimensions); `strokePointPressures` (4th tuple element, NaN for legacy), `strokeToWidthRuns` (run splitting, monotonic ramp, full segment coverage, constant-pressure collapse, flatWidth fallback, scale/profile response) |
| `sketch-width.test.js` | `normalizeProfile` (defaults, swapped/degenerate sanitising, null-vs-zero), presets, `profileKey`, `pressureToUnit` (band/clamp/NaN), `widthForPressure` (endpoints, gamma character), `smoothSeries` (symmetry, spike attenuation, edge windows), `limitSlew` (bidirectional), `widthsForPressures` (full pipeline, gap filling, all-missing → flatWidth), `strokePressures`/`hasPressureData` |
| `sketch-store.test.js` | `stores/sketch.js` (sanitised load, persistence, corrupt JSON, presets, edit-clears-preset, reset, summary) and the `stores/strokes.js` flag helpers (mark/unmark, Set or array, no-op detection, unsaved-changes signalling, `_sw` cache invalidation, `sketchStrokeCount`) |
| `canvas-renderer-sketch.test.js` | Renderer sketch path against a recording 2D-context stub: uniform handwriting (and that width no longer depends on the final dot), multi-width sketch runs, monotonic ramp, full segment coverage, run batching/quantisation, dashed fallback for deleted/decorative, width caching + profile invalidation, pasted-sketch taper; `fitToContent` centring for the computed layout and for a **dragged** page (bounds not at the origin) |
| `save-page.test.js` | `transcriptionOriginY` (recorded origin preferred, id re-derivation, page fallback, id forms, missing strokes); stroke→line matching (mm→Ncode conversion, batch origin vs page bounds, most-overlapping line wins a tie, tolerance reach, unusable yBounds link nothing, existing links preserved); **task boxes** (☐ / ☑ stored as TODO / DONE without the glyph, bare tick stays text, no duplicate of an old line still holding its glyph or lacking one the new reading has, an existing line's `checked` survives re-transcription, an existing WAITING `marker` survives and a new line never gets one); `strokeToStored` (force as 4th element, integer rounding, null-timestamp placeholder, 3-element fallback for missing force, `sketch` omitted when false, key order); `savePageToFolder` sketch-flag sync onto strokes already on disk (mark, unmark removes the key, untouched when absent from canvas, points never rewritten *without the marker*, lineId sync preserved); **point edits** (rewrite gated on `pointsEdited`, refused without it, id/startTime/endTime survive losing the first point, force + sketch flag survive, marker never written to disk, other strokes untouched, bounds recomputed, key order stable, new-stroke case reports `edited: 0`) Textless (v3.20.0): `strokeToStored` writes it only when true with `lineId` null and a fixed key list; canvas toggles sync both ways while a copy without the key leaves the disk alone (and loses a stale link); a textless stroke is never matched to a new line; a line deleted in the dialog is removed and its strokes unlinked, kept and flagged (Not text, the default) or only unlinked (Transcribe again); a merged-away line is never flagged; the ink of a deleted line of an unsaved run is flagged while the kept line keeps its own. Relink (v3.21.0): the 3017/123-like page (28 lines, 5 tasks, one CANCELLED) is trustworthy after, every line field but yBounds and every task unchanged, no stroke deleted, `lastTranscribed` bumped; textless and kind-line strokes and the kind line left alone; Not text leftover and a word fix in the same save; a page written since its run refused as stale; a relink linking no line refused (`noLinks`); a no-ink line saved with `yBounds: null` on the now trustworthy page, and a later transcription merges past it. |
| `point-edit.test.js` | `detectStrayPoints` (origin exact/near/leading, non-finite, interior jump, fast-movement and short-flick non-detections, absolute-floor boundary, short strokes, single reason per point); `detectStrayPointsForStrokes`; `removePointsFromStroke` (order, identity preserved both ends, force + sketch preserved, `dotType` re-tag, cache drop, no mutation, min-points refusal, no-ops, Set input); `snapPointsToNeighbour` (2-point tap keeps 2 points, dot fields and times kept, anchor skips picked points, leading stray, all-picked refusal, no-ops); key helpers; `removeStrokePoints`/`snapStrokePoints`/`clearPointEditMarkers` store behaviour (marker stamping, dirty signalling, partial refusal, per-page clearing); `stores/point-edit.js` mode + selection (entry refusals, derived strokes/point count/strays, key pruning when a stroke leaves the selection, exit when the selection empties, toggle, select/delete/snap strays, snap selected, selection cleared after a delete) |
| `timeline.test.js` | `src/lib/timeline.js` — `dayKey` (local not UTC, so a late-evening stroke stays on its own day), `dayStart`/`addDays` across month and year boundaries, `rangeBoundsMs` (half-open: midnight on the first day is in, midnight after the last is out; reversed range normalised; null rather than an open range on bad input), `inRange`, `eachDay` (gaps included); `pagesInRange` (in-range vs context split, `firstDay` is the earliest day INSIDE the range, ordering, volume keys and letter suffixes kept distinct), `rangeSummary` (days with ink ≠ calendar days; `partialPages` counts only pages that would arrive partly loaded), `pagesOnDay`, `dayTotals`, `timelineExtent`; the book filter — `filterIndexByBooks` (identity when nothing excluded, downstream answers change, volumes filtered separately, original untouched) and `indexBooks` (totals vs in-range, book-key order) |
| `timeline-feed.test.js` | `src/lib/timeline-feed.js` + `viewer/feed-pages.js` — `daySessions` (local-day filter incl. both midnights; the 5/10/12/17/26/37 vs 80-minute chaining example; one session across a page turn with a part per page; one part per page however often it's revisited; cut on a pause measured from the previous stroke's END, across pages too; exactly-the-gap stays together; custom gap; cross-page ordering; distinct ids; stroke identity not ids; id-less strokes), `extendFeedRange` (next ink days in both orders, fewer left, end of ink, empty days skipped), `indexPageStrokes` (minimum frame, wider notebooks, bogus-only strokes dropped), `sessionBand` (padding, minimum height, clamped at both page edges), `sessionBands` (blank page cut out between clusters — the two-ticks case — merge threshold, no overlapping strips), `feedSkeleton` (newest/oldest order, empty runs between days only, reversed range), `nextFeedRange`, `estimateDayHeight`, `formatDuration`; v4.10.0 hybrid empty days: marked days split a gap into empty headers, marks with ink or outside the range ignored, `ahead`, a one-day empty range, `emptyDayMarks` (today and pointed days to 90 days ahead only at the present); the loader's sharing, ref-count release, retry after failure, volume/suffix keying |
| `neo-backgrounds.test.js` | `src/lib/neo-backgrounds.js` — `PT_PER_NCODE` (the SDK's formula), `parseNproj` (identity, `ncode_start_page` numbering, rectangle + `crop_margin`, rejects non-nproj), `frameOfPageItem` (inset by the crop, Ncode units, ~14 px/unit), `summarizeNproj` (uniform / jittered-but-uniform / non-uniform / rotated / empty), manifest build → JSON → `normalizeManifest` round trip and the bad-manifest rejections, `pageNumberOfId` (letter suffix, path-like ids refused), `manifestCoversPage`, zip entry names |
| `backgrounds-store.test.js` | `stores/backgrounds.js` — `resolvePageBackground` (frame + object URL; volume shares its NCode book's paper; suffixed page → integer page; null for no manifest / out of range / missing or empty image / unusable ids / invalid manifest / backend error, never a throw; failed image read not cached), manifest read once per book and image once per page, caches cleared on refresh, `refreshBackgrounds` availability, enabled-preference persistence (mocks `local-store.js`) |
| `left-panel.test.js` | `lib/left-panel.js` + `stores/left-panel.js` + the reveal helpers in `stores/ui.js` — stored value parsing (missing / corrupt = expanded), `isTypingTarget` (input, textarea, select, contenteditable, non-elements), `isPanelToggleKey` (bare `[` and Ctrl / Cmd L, also by `code`; rejects other chords on `[`, Ctrl Shift L / Ctrl Alt L, typing targets, IME, handled keys), store persistence across a simulated reload and a throwing localStorage, `revealLeftPanel`, `setActiveTab` staying passive, `openPanelSearch` (takes the text, expands before it bumps the focus token), `closePanelSearch`, `openTranscriptReview`, the Search tab in `tabsFor` / `resolvePanelTab` only while open |
| `navigation.test.js` | `lib/navigation.js` + `navigateTo` / `openPageInLibrary` in `stores/viewer.js` — destination ⇄ (`viewerMode`, `bookViewMode`) mapping and round-trip, the Editor leaving `bookViewMode` alone; `planNavigation` (same destination is a no-op even when dirty, asks for Editor and Timeline when dirty, never on the way into the Library); store: switch and report, back to the last reading view, same = no prompt, **cancel keeps destination and edits**, accept clears dirty, **unsaved strokes never prompt and stay unsaved**, unknown destination refused, live ink still blocked (not prompted) while dirty; `openPageInLibrary` from the Timeline, asks before replacing a dirty page, no prompt for the page already open |
| `pane-toolbar.test.js` | `lib/pane-toolbar.js` — `viewOptionsFor` (Editor and the Library home grid get nothing; an open page gets content + layout, Times and Date marks whenever ink shows (Strokes, Ink + text), Paper only when available; Timeline gets order, optional Paper and Projects (v5.1.0)), `pageCrumb` ("… of N"; single, spread pairing incl. a suffixed page, last page alone, record without `pageId`, unknown book/page/selection) |
| `page-reader.test.js` | `lib/viewer/page-reader.js` — `pagePosition` (single, spread pairing across a suffix, last page alone, a volume's own count, missing input), `resolveGoToPage` (P-prefix, spaces, case, exact suffixed id, bare number prefers the unsuffixed page, number existing only as suffixed variants, unknown suffix not found, leading zeros, junk), `turnTarget` (single/spread steps, back from the second record, both ends, bad input), `pageTurnKey` (← / → only; never with a modifier, in input/textarea/select/contenteditable, mid-IME, already handled, or while editing), `zoomText` |
| `written-on.test.js` | `lib/viewer/written-on.js` — `writtenLabel` (one day, range in a year, across years, bad keys), `writtenChips` (order, counts in the title, year shown only across years), agreement with `pageDayGroups` at local midnight |
| `library-home.test.js` | `lib/library-home.js` — `pageDates` (first/last/day count/last time, untimed pages absent, missing `lastStroke`, empty index), `notebookCards` (empty books skipped, counts and transcribed % from records, dates from the index not `lastUpdated`, a volume as its own card with its number, fan newest first and topped up from the book's end, a book with no timed ink), `sortNotebooks` (recent with untimed last, name case-insensitive and numeric, most pages, no mutation), `parseSortOrder`, `recentRecords` (gone pages dropped, numeric book keys), `shortDay` / `writtenRange` / `relativeDay`, `pageTiles` (suffixed order, untimed tile); v3.11.0: `tileDateRange` (one day, a range, a past year once or on each side, no ink) |
| `search-query.test.js` | `lib/search-query.js` — month-name, ISO and numeric (month first) dates; no year = latest not after today (incl. Feb 29); today / yesterday across New Year; invalid dates stay words; a month alone, a bare number, job and proposal numbers are not dates; dates removed from the words; several dates deduped; `matchNotebooks` by name words, exact flag, book keys ("390", "B390", "390v2", never a digit prefix); v3.22.0 tag facets: `extractFacets` (every facet, quoted values, unknown `type:` / `is:` values and facets inside a word stay text, never dates), `facetTakesTag` for `person:` / `topic:` / `project:` (key, label or alias, within the type, case-insensitive), `type:` and `is:job` / `is:proposal`, several facets AND, `matchTags` by label, alias and one bare word |
| `global-search.test.js` | `lib/global-search.js` — the index (transcribed pages only, properties dropped), `searchIndex` matches exactly what `searchPages` matches and ranks by words, whole words, recency; `runSearch` groups (words → pages with snippet; a date alone → Days first and every page written that day, untranscribed too; date + words; a day without ink; Day results read the index they are given; an exact notebook name → Notebooks first); `flattenResults`, `matchingLineId`, `bestLine`, escaped `snippetHtml`; `isSearchShortcut` (Ctrl/Cmd K; not bare, with Alt/Shift, in a field, contenteditable, mid-IME, handled, or while editing); v3.1.0 Tags group just above Pages, `matchTags` (a project-number query matches exactly, normalized; partial numbers and words by substring); v3.22.0: facets alone list tagged pages newest first (untranscribed too, deleted pages skipped), facets narrow words and dates, facet tags lead Tags, a bare label / alias finds its tag |
| `thumbs.test.js` | `lib/viewer/thumbs.js` — a page-cache doc used without a read, one read per page and rotation with concurrent asks shared, at most `concurrency` reads at once, SVG LRU eviction and `clear`, a failed read gives '' and the next ask retries, `peekTrust` (the judged doc per page, dropped on invalidate / clear) |
| `date-refs.test.js` | `lib/date-refs.js` (v4.2.0) — real hits ("Roof Trusses come tomorrow-install next week", "Send IFR set to city Friday", "…Friday or Monday morning", "Print out 2 full sets for Aaron tomorrow") and misses ("Next to Grace…", "2 week notice", "per week", "week long", "Next step", fractions, "sat" / "sun"); "called Friday" back and not firm; every grammar row; D1–D4, a two-digit year, a far citation dropped; Dec 31 + tomorrow, 2/29, next Friday on Thu / Sat / Mon; `lineAnchors` rules 1–3, `pageDateRefs` (offsets, sketch rows, unresolved), `refsByDayOf`, `taskWhen`, `isOverdue`, `whenLabel`; `buildTaskRows` `when` and the When sort |
| `feed-date-marks.test.js` | `lib/viewer/feed-date-marks.js` (v4.5.0) — `feedPageMarks` (a trusted page's marks from the raw entry; untrusted, trust read from the doc, inkless marks left out; no doc / lines / phrase), `marksInSitting` (in the sitting or not, the half rule, empty inputs), `marksByView` (first view that draws the ink, one whole-page view, empty inputs) |
| `date-ink.test.js` | `lib/viewer/date-ink.js` (v4.4.0) — synthetic handwriting (a stroke per letter): `textWords` (with and without dashes), word clusters keep an i-dot, `splitAtGaps` contrast and too few gaps; `readingRows` (the next line's dashes stray, a wrapped line as two rows top first, a far speck stray, no ink); `phraseStrokes` word for word, a two-word phrase, a task box dropped, stray ink never marked, a phrase on a wrap's second row, a dash written apart, no clear gaps → near or line, one blob → line, too little ink → null, bad spans; `markShapes` unturned and turned 90 / 180 / 270 (turned back upright = the reading-frame underline), `inReadingFrame` copies only when turned; `docDateRefs` / `pageDateMarks` (indent offsets, textless ink left out, untrusted and inkless lines unmarked, reading order); `markTone`, `markChipText` |
| `pointed-here-panel.test.js` | `lib/pointed-here-panel.js` (v4.8.0) — a row's block (nearest heading, ref line, deeper lines, cap with +N more, a top-level ref, blank lines), task state by `lineIndex` (WAITING / CANCELLED only beside their box), sketch lines (label, never a heading or task), `tagsOnLine` (block scope, whole page), `panelGroups` (day / week / Written later, a guess, empty and null input, a row with no record, the tag filter still applied) |
| `pointed-here.test.js` | `lib/pointed-here.js` (v4.3.0) — a day's rows from `refsByDayOf` over real phrases: one row per line, day vs week ("Thursday next week"), refs written on the day left out, a D3 guess kept and marked, no month or unresolved refs, a day + week ref on one line = one day row; tag filter by block (two projects on a page, a chosen tag not on the page), hand corrections through lines with ids and ignored when they don't line up; `agoLabel` (d / wk / mo, before / after, DST), `scopedLineSet`, `phraseSegments`; v4.10.0 `writtenStartTime` (line's ink that day, else the page's, else null), `filteredInkOnDay` (only the filtered index counts), `pointedDaysIn` (day refs from other days only) |
| `feed-start-pin.test.js` | `lib/viewer/feed-start-pin.js` (v4.10.0) — the open-time pin jumps only while armed and marks its scroll quiet once; released by the user; `firstRangeDay` past the days ahead, null cases |
| `line-days.test.js` | `electron/line-days.cjs` `buildLineDays` (v4.2.0): earliest linked stroke's day index per line, null without ink or with a gone line id; hybrid and fully pretty-printed layouts; null without lines or with bad JSON; an escaped id |
| `ink-trust.test.js` | `electron/ink-trust.cjs` mirrors `isTrustworthyTranscript()` on the same docs; `pageLinked(raw)` on the hybrid and plain layouts, null without a transcript |
| `safe-storage.test.js` | `lib/safe-storage.js` — missing, corrupt and wrong-shaped values fall back, blocked storage never throws, strings stored as-is; `page-order` / `page-scale` load with corrupt values; `modalOpen` |
| `refresh.test.js` | `lib/storage/refresh.js` — `refreshAfterSave` invalidates each saved page (cache and thumbnails) then rescans and reloads dates, does nothing without a data folder; `resetForDataFolder` clears scan, index, selection and notebook, then reloads volumes, scan, backgrounds and dates |
| `library-store.test.js` | `openNotebookInLibrary` (closes the page, shows the grid in the Library; asks with edits, Cancel changes nothing, OK asks once), `readerFocus` (each request new), `librarySort` persistence and a throwing localStorage, `notebookCardList` / `notebookNames` / `globalSearchIndex` derived from the scan and index; v3.1.0: `tagCardList` / `untaggedSummary` from the sidecar and scan (tags on missing pages ignored), Group by and tag sort remembered with junk falling back; v3.11.0: Cards | Pills, folded groups and the tag-page sort remembered, junk → defaults |
| `ink-text.test.js` | `lib/viewer/ink-text.js` — `isTrustworthyTranscript` (fixed-code page trusted, pre-fix signature never, pre-fix page with a fresh `lastTranscribed` still not, before `TRUST_SINCE` not, no links / lines / date / doc, unusable yBounds and dangling links ignored), `strokesByLine` Textless ink is in no line (drawn like other unlinked ink). |
| `timeline-range.test.js` | `lib/timeline-range.js` — `rangePreset` (latest ignores the range, anchors on an in-ink range end, else the last day; null without ink), `dayOffset` across EU and US DST changes, strip view (extent, zoom limits, rebase when the first day moves, fit, keep-in-view slides or widens, zoom keeps its anchor, pan clamps, `monthOf` incl. leap February, `columnUnit`), `stripLayout` (day / Monday-week / calendar-month columns, a week starting before the ink, rebased view, no ink), `stripTicks` / `stripLabels` (step by room, thinning), `dayAtFraction` / `windowFraction` (relative to the view, clamping, clipping, wholly outside → null), `moveWindow` (keeps length, stops at both ends, over-long range pins), `resizeWindow` (ends never cross) |
| `contextual-panel.test.js` | `tabsFor` / `resolvePanelTab` (one set per destination, Transcripts in every set, out-of-set and legacy `'books'` ids fall back), the `panelTab` store following `navigateTo` without rewriting `activeTab`, the ink click's `setActiveTab('dates')` + Timeline, search revealing Transcripts in the Library with the panel collapsed; `contentsOpenBooks`; `buildContents` (bookIds order, empty books dropped, transcribed counts, unlinked counts from the timeline index's `linked`, default name, missing input) |
| `page-orientation.test.js` | `src/lib/page-orientation.js` — `normalizeRotation` (wrap, junk → 0), `rotateBy`, labels; sidecar keys for plain / volume / suffixed pages, non-canonical and path-like keys refused, `normalizeOrientations` (missing or corrupt sidecar → all portrait, invalid entries dropped), `rotationFor`; `rotateFrame`; corners at 90/180/270 in an off-origin frame; round-trip identity at every rotation and four quarter turns; `rotationMatrix` agrees with `rotatePoint` when scaled; `rotateBox` exact; stored-point and canvas-stroke copies keep every other column and never mutate input |
| `preliminary.test.js` | `lib/preliminary.js` (v4.6.0) — `assignPlan`: a middle block (number tag, its root, the line out of PRELIMINARY; scope afterwards), the page's last block (tag off the page, its corrections dropped, dismissed there), a whole-page entry (no dismissal), a number already covering the page (no root added), a number written in the line (root by text), refusals (no longer a root, gone, not a number, untagged page, a whole page that now names it); `projectChoices` order (page tags, written numbers, client numbers, Active, All), filter by number / name / client, a typed new number, never a made-up one; `clientNumbersIn`; `preliminaryEntriesOf` (untranscribed page = whole page, newest first); the store's `assignPreliminary`: one patch after a page read, Undo restoring pages, blocks and dismissals, a whole page, "The page changed. Try again." |
| `tags.test.js` | `lib/tags.js` — `normalizeTag` (project forms: case, en / em dash, minus, spaces, brackets; letters for digits stay a keyword; keyword case, whitespace, accents, 40-char cap without a trailing dash; empty / junk → null), `isProjectTag`, `compareTags` / `normalizeTagList` (projects first, de-duplicated), page keys for volumes and suffixed pages (non-canonical and path-like refused), `normalizeTagsFile` (missing / corrupt / wrong shape → empty), every edit (add / remove across pages, rename, rename onto an existing tag = merge, delete), `diffTagMaps`, `rollbackPatch` (only pages the failed write still owns), `suggestProjectNumbers` (every row of the mockup 2 table, dates / phone / long runs / letters rejected, one per number with its first line, two on a line, excluded when tagged or dismissed, transcription text without ids, no transcript), `splitSuggestionLine`, the index / records / Untagged / cards (pages only on disk count) / sorts / `tagStats`, filters Any / All (All never offers a tag that would empty the grid), `tagOptions`, `planTagCarry` (moves to an untagged target only; dismissals too); v3.11.0: `parseTagView`, `parseCollapsedGroups`, `parseTagPageSort`, `sortTagPageTiles` (notebook: volumes after their book, suffixes after their page; recent: latest stroke across notebooks, ties and untimed pages in notebook order, untimed last); v3.22.0: `normalizeTagInfo` per type (person / topic / project fields, capitals and case-distinct aliases kept, label = key dropped, a type on a project dropped, caps), `tagTypeOf` / `projectKind` / `tagLabel` / `tagNames` / `tagAnswersTo`, `withTagType` (never a project), rename / merge / delete carrying info, `diffTagInfo` / `rollbackInfoPatch` (a later edit wins), old `keywords` collapse → Topics, `groupByTagType`, `createRows`, type-ahead by alias, sort by type; a merge adds the source's display name (and a person's key unless a name reads the same) as aliases, a 0-page target with info is merged into, `renameIsMerge`, `withInfoOnlyTags`; v3.23.0: `blocks` read normalized, `withBlockRoot` / `withoutBlockRoot` (by text vs by hand), `renameTagBlocks` (merge joins), `deleteTagBlocks`, `diffTagBlocks` / `rollbackBlocksPatch`, `planTagCarry` carries blocks (never over the target's own), `dropBlocksForUntagged`; v4.7.1: `isClosedProject` (only a number with Active: No), `withoutClosedProjects` (Active / Not set kept, show all, the open tag kept; v4.8.1 a Set of ticked tags kept) |
| `task-markers.test.js` | `lib/task-markers.js` — `parseTaskMarker`: `☐` / `[ ]` → TODO, `☑` / `☒` / `[x]` / `[X]` → DONE, glyph with no space, stray list dash stripped but a minus in the text kept, leading whitespace, only the first marker; `TODO` / `DONE` whole capital words (colon accepted; `Todo`, `todo:`, `TODOs`, `DONEGAL` left alone), `WAITING` not read; bare `✓` / `✔`, `•` and a mid-line box stay text, unmarked text returned unchanged, marker with nothing after it left as is, empty / null / non-string; `stripTaskMarker` |
| `convert-task-boxes.test.js` | `lib/storage/convert-task-boxes.js` — `mightHaveTaskBoxes` (indented lines, typed TODO, bare tick / empty / null false), `planPageConversion` (glyph and typed markers, other lines left out, agreeing state keeps it and strips the glyph, disagreeing state is a conflict and untouched, no transcript / lines / doc, line without id), `applyPageConversion` (text + `checked` only, `lastUpdated` bumped and `lastTranscribed` kept, strokes untouched, input not mutated, a line edited since the plan skipped, nothing applied returns the same doc), **`isTrustworthyTranscript()` gives the same answer before and after** (trusted and stale pages), `summarizeConversion` (counts, row order, zeros) |
| `tasks.test.js` | `lib/tasks.js` — `taskStateOf` (three states, `marker` ignored unless `checked: false`), `markerField`, `withTaskState` (adds / clears `marker`, keeps other fields, no mutation, unknown state throws), labels and toggle, `taskMenuChoices` (never DOING / NOW / LATER), `summaryWithState`; `buildTaskRows` (page, project tags, date written, overrides win, empty input), `taskCounts`, `filterTaskRows`, `groupTaskRows` by project / date / notebook (ordering, "No project tag" / "No date" last, a volume after its book); v3.23.0 people: Person tags on the page whose blocks hold the task (case-sensitive, never from text alone, whole page when named nowhere, hand corrections, lines with ids), Group by → Person (under each person, No person last), `person:` / `project:` in the search, `personOpenItems` (WAITING naming them anywhere), `agendaMarkdown` |
| `task-summary.test.js` | (v4.2.0: `lineIndex` in both mirrors) the scan's task summary: `electron/task-summary.cjs` and `lib/tasks.js` `buildTaskSummary` give the same result on the shared fixture `fixtures/task-lines.json` and on malformed input; only lines with `checked` and an id, in order; WAITING only beside `checked: false`, CANCELLED only beside `checked: true`; parent from `parentId`, else the nearest shallower line (a dangling `parentId`); text trimmed and clipped; five fields only; `metaToRecord` keeps `tasks` (none from an older main); `normalizeTaskSummary` drops malformed entries; v3.23.0 `heads` from both implementations over the shared fixture (ancestors by indent, outermost first, the nearest three, empty lines skipped, clipped), `normalizeTaskSummary` keeps well-formed heads |
| `task-state.test.js` | `lib/viewer/task-state.js` `setTaskState` — only that line and `metadata.lastUpdated` change (strokes, other lines, `lastTranscribed` and `isTrustworthyTranscript()` untouched); WAITING adds `marker`, TODO clears it; CANCELLED writes `checked: true` + `marker` and reopening clears it; scan record, page cache and `lastTaskWrite` refreshed; no write when already in that state; refused (nothing read or written) on a page with an unsaved draft, not on another page's draft; missing line, missing page, non-task line and unknown state refused; a failed write leaves the record; `docWithTaskState` is pure (mocks `local-store.js`, `page-cache.js`) |
| `tasks-store.test.js` | `stores/tasks.js` — rows derived from scan + tags + capture dates, counts and badge, a tag change regroups without a page read, filter / group choices; `changeTask` optimistic then from the scan record, rollback + Activity Log error on a failed write, a failure on one page leaves another page's change, refused on a dirty page with no flicker, a line removed since the scan is not written, quick toggles written in order, WAITING → DONE clears the marker, a line the scan doesn't list uses the caller's state; `undoTaskChange` once, latest change only (the real write path over a mocked `local-store.js`) |
| `view-history.test.js` | `lib/view-history.js` keys, push / refresh / replace / cap, labels, Alt+arrow and mouse-button gestures; `stores/view-history.js` over the real viewer stores: one entry per route, tag page → page (turned) → Editor and Back twice keeps Tag order, Forward, nothing recorded while restoring, the draft prompt (No stays put), an unsettled change recorded before stepping (v3.13.0); `push` and `pushCurrentView`, a date mark opened on the Timeline is a new entry and Back returns to the day being read, the day already shown adds none (v4.5.0); `pane-toolbar.test.js` covers Date marks in the Timeline's View ▾ |
| `tags-store.test.js` | `stores/tags.js` — load normalises, missing folder and corrupt sidecar → no tags (logged), a reload waits for a write in flight; `setPageTagList` optimistic with only the changed page sent, empty list removes, no write when nothing changed, rollback + Activity Log error, a failed write undoes only its own page and not a later change, invalid keys refused, quick edits all kept; bulk add / remove in one write and rolled back together; rename / merge / delete; empty names refused; derived index and stats; dismiss and reset; `carryTagsForMoves` (one write, dismissals too, nothing for untagged pages, rolled back on failure) (mocks `local-store.js`); v3.22.0: info loads normalized, `setTagInfo` (info-only patch), rollback of an info patch (only that tag, a later edit kept), `setTagType` (project refused), rename / merge / delete send info in the same single patch, a failed rename rolls back pages and info, Undo restores info, edits without info send no section; Add as Person is ONE patch on one page and in bulk and leaves nothing behind when it fails, a rename onto a 0-page tag with info says Merged, Delete of a 0-page tag drops its details; v3.23.0 `blocks`: loads normalized, Tag this block is ONE patch (page, root; a new person's type too), Not this person writes a remove only, a failed write rolls back pages and blocks (a later edit to the page kept), rename / merge / delete and a volume carry move or drop entries in the same write and Undo restores them, edits without blocks send no section; a tag leaving a page (chip ×, bulk remove) drops its corrections there in the same patch, Undo restores them, a failed untag rolls them back, removing another tag keeps them; Mentioned, not tagged never writes until Tag page's click (one page), and the Person page components call no tag write outside that click |
| `retime.test.js` | `lib/retime.js` + the store plumbing — `shiftStroke` (times and numeric point timestamps move, null / force / sketch / lineId don't, first disk id kept, marker dropped on the way back), `isRetimable`, `penPageKey`, `planRetime` (earliest / latest, pasted skipped, per-page days), `findRetimeCollisions` (unselected, disk-only, vacated by the selection or an earlier retime, per page), `retimeEntries`, `dropRetimedPenStrokes`, `formatShift`; `retimeStrokes`, and the disk ids after a retime: retimed-away, deletion and volume move all name the OLD id, `clearRetimedMarkers` leaves moved strokes to `clearMovedFromMarkers`; `computePendingChangesMap` retimes bucket |
| `print-layout.test.js` | `lib/print/print-layout.js` — Ncode → inches, quarter-turn swap, 2-up / 1-up sheets and columns, label row, paper / margin fallbacks, `inkScale` (fit vs actual, never grows), `autoLayout` (A5 → 2-up, any Letter page → 1-up, sideways → landscape, Tabloid), `normalizePrintOptions` (line width clamp / step, old Fine / Normal / Bold, Pressure ink style) |
| `print-list.test.js` | `lib/print/print-list.js` — refs from any notebook, `addRefs` (dedupe, same array when nothing new), `removeRefs`, `moveRef` (up, down, clamped, bad source), `sortByBook` (volume keys, numeric and suffixed pages) |
| `print-selection.test.js` | `lib/print/print-selection.js` — page of a canvas stroke (string book key, suffixed page → integer, floating paste / malformed → null), `groupSelectionByPage` (volume keys sort by NCode book, page order, suffixed page merges into its integer page, stored-format conversion keeps force / sketch / `lineId` and drops in-memory markers, no-force tuples, floating and empty strokes skipped and counted, empty input), `selectionItems` (one item per page, key stable across order and different for other strokes, added once beside its page), `selectionPrintPage` (full paper frame, grown for stray ink, padded ink box without paper, rotation and background carried, ink placed at its paper position, sketch width runs, strokes only even when asked for Both, ink beside a transcript-only page in a mixed list) |
| `print-project.test.js` | `lib/print/print-project.js` (v5.1.0) — a page with two projects prints only this one's block (lines and strokes, an unlinked underline in the block's box included), indent relative to the root, whole page with no root / no transcript, hand add and remove corrections (a removed last root = whole page), untrusted links (block lines by text, whole ink), the heading's note, dates from the printed ink only, `cutBands` (two blocks → two bands in block order, full width, upright on a turned page, a whole page one band), `bandScale` (one scale across pages, life size unless too wide) and `sliceFrame`, a sketch drawn in place in Text (its own strokes, label only when real, life size), `projectItems` order (first day written, undated last), print-list keys, `projectContent` default and junk, Text and Ink HTML (no ink in Text, no transcript in Ink under Ink + text, blocks grouped, SKETCH label, "Not transcribed"), white page under a theme |
| `print-html.test.js` | `lib/print/print-html.js` — `printFrame` (paper, grown for stray ink, padded ink box), `inkSvg` (inches, rotation, line width in mm at any scale, sketch runs scaled with it, background only when asked, sketch runs, their steps and styles at the thinnest widths), `hasPressureInk`, `transcriptHtml` (indent, escape, property lines, TODO / DONE / WAITING / CANCELLED), `buildPrintHtml` (`@page`, column vs page breaks, Strokes / Transcript / Both, labels, no scripts) |
| `retimed-sidecar.test.js` | `electron/retimed-sidecar.cjs` — missing / corrupt / newer files, junk entries dropped, unknown fields kept; recording, chain collapse (`s1→s2→s3` = `s1→s3`), retime back to the pen time removes the entry, idempotent, one bad entry rejects the patch |
| `tags-sidecar.test.js` | `electron/tags-sidecar.cjs` (main's half) — missing / corrupt / newer-version files, unknown fields kept, sections of the wrong shape fixed; patches set and remove per page and leave the rest, two patches both survive, any bad key or tag rejects the whole patch, de-duplication, the accepted tag shapes, serialize round-trip; v3.22.0: `info` set / removed in the same patch as pages, unknown fields (`blocks`) kept, untouched by a patch without info (3.21 writers), bad keys / shapes / types (a type on a project number) reject the whole patch, three concurrent patches through `createLock` all land; v3.23.0 `blocks`: set / removed per page in the same patch as pages and info, untouched by a patch without it, an id in both lists stays an add, bad keys / tags / fields / ids reject the whole patch, block, info and page patches through `createLock` all land |
| `tag-scope.test.js` | `lib/tag-scope.js` (v3.23.0) — names (display name, aliases, the key capitalised), whole-word case-sensitive matching ("Rich update" yes, "rich mix" / "Richard" no, possessives), project roots by pattern, blocks by indent and their ends, nested roots (only themselves and children), hand add / remove, ids no longer on the page ignored, the whole-page fallback, topics none; scope from `transcriptionText` equal to scope from lines (and an empty line ending a block in both); main's and the renderer's `buildTranscriptionText` agree and drop a line's own leading spaces, so indents read back exactly; `coveredLineIds`; tasks in scope by own text, head text, an added head, a removed root, ids; `peopleForTasks` only for people on the page; `blocksOf`, `tagBlockEntries` (newest first; corrected pages need lines with ids), `mentionedNotTagged`, `rootsOnLine` |
| `tag-details.test.js` | `lib/tag-details.js` (v3.22.0) — the Details form from a record (person, proposal, job, no info), back to a record (round trip, Person ↔ Topic, aliases typed on one line with capitals kept, a project never takes a type, an empty form is no record), `detailsChanged`; the tag page summary (v4.7.0: fields per type, Closed shown and Not set not, empty, a label alone is empty) |
| `tag-merge.test.js` | `lib/tag-merge.js` (v4.7.0) — the tag page's Merge into… targets (Became job first when it is a tag, grouped by type, by label, never itself or PRELIMINARY either way) and its confirm (labels, page count, the aliases gained, a detail-less project's number kept) |
| `mcp-edits.test.js` | `lib/mcp-edits.js` (v3.18.0) — each op, numbers meaning the transcript before the call, `expect` mismatch, indent limits (also a child left stranded by a move), delete keeps children, a task delete needs `task_ok`, state words refused, untouched lines identical, 60-op limit, all-or-nothing, the dry-run listing, `editRefusal` for each guard |
| `line-align.test.js` | `lib/line-align.js` (v3.21.0, moved from the MCP's tests) — `movedPairs` (a line out of place paired in the stored line's place; threshold and reference filter); `alignLinesJoined` (a line merged from 2 and 3 rows takes them, `maxJoin`, two separate lines never joined, a stray mark not joined on, the filter); pairs similar lines and leaves missing ones unpaired, empty inputs, order kept, task marker stripped (☑ / [x] / TODO / DONE match a task line; lowercase `todo` stays text), case and punctuation ignored, `editDistance` on strings and arrays |
| `relink.test.js` | `lib/relink.js` (v3.21.0) — what is sent (textless and kind-line strokes never), `textLines` drops any `kind`; `classifyRelink` on the 3017/123-like fixture (28 matched, 5 tasks, line numbers), the 0.85 / 0.60 thresholds, no ink and ink left over, unusable yBounds, kind lines counted apart; word fixes (punctuation kept, none for case only or added words, several applied right to left); defaults and `buildRelinkSpec` (Don't link drops the pair and its fixes, leftover choices); `relinkNeedsNoReview`; `relinkRefusal` refuses on the same four flags as `editRefusal`, plus missing / no text lines / trustworthy / no ink; the cache check; candidates newest first and grouped; a suffixed page on the canvas refused; `linkedCount`; the 3017/180-like page (a meeting stored at the end, written mid-page) gives confirm rows marked moved, below `CONFIRM_AT` or without bounds stays no ink + leftover; lines merged by hand (2 and 3 rows) matched on the joined reading with ⏎ breaks, #8 at 100% with no leftover, no join on a normal page; "Add to #N" (named line, spec; after a no-ink line that line; a Don't-link line takes only the added ink); "Add to" any line (v3.28.0, B553/P1-like: suggestion by shared words, below or a no-ink line; a no-ink line linked with its text kept and fixes offered; any line picked, two leftovers to one, back to Leave; taken fixes kept or dropped; a pick of a missing line ignored); Relink again lets a linked page through, other guards still apply; `plausibleMisreading` (P123's glued run-on refused, boing / boring and teh / the kept, length and distance limits); `afterRelinkSave` never leaves the dialog on saving |
| `relink-newlines.test.js` | New lines edited in the Relink review (v3.30.0) — one line per Add as new line row with the reading as text; typed text and indent taken, blank = the reading; merge only between adjacent new lines, joined readings and both MyScript lines, split back, typed text kept across both, a refused merge changes nothing, a merge dropped when the line above stops being new; the spec's `add` entries; `planRelink` writes the merged line once with both bounds, a typed task box parsed, an indent kept under its line and clamped; `newLinePreview`; bare-index specs still work |
| `relink-plan.test.js` | `planTranscript(…, { relink })` / `planRelink` (v3.21.0) — every line field but yBounds kept and each stroke linked to its own line; a no-ink line kept with its yBounds, its ink unlinked; Don't link; a taken word fix changes text only, never task state; only sent strokes relinked, textless and kind-line strokes untouched, no link to a kind line; leftover ink keeps its strokes (unlinked, or Not text); Add as new line placed by y (first child, sibling, before the first linked line, at the end); unlinked text lines written with `yBounds: null`, kind lines untouched; the written `links`; nothing linked; moved lines linked to their mid-page ink with order, indent, parent and text unchanged, Don't link on one; a merged line takes all its rows' ink and the union of their bounds; a single-index link still works; "Add to #N" gives the ink to that line and widens its bounds, text unchanged; `relinkInk` (v3.27.0): each matched row's preview ink equals what the save links, textless / kind-line / unsent ink never offered, held-back ink apart, untouched sent ink `unread` |
| `line-kinds.test.js` | `lib/line-kinds.js` (v3.24.0) — kind lines and sketches (any `kind` is one, E.7), labels ("Sketch" when empty), `kindFields` / `normalizeKindLine` (never a task, no yBounds), `strokeBox`, `withKindBounds` (recomputed from linked strokes, null with none, same array when unchanged), scan text `[sketch] label` / `[kind] text`, markdown `[sketch: label]`, print's SKETCH tag; `transcriptionText` reads a sketch back at its indent, and block scope from text equals scope from lines with sketch lines in; the scan summary (id, label, line index; clipped; at most 20) equal in main and the renderer; placement by y (under the nearest text line above, one deeper; after earlier sketches above it; ink taken from a line no longer counts for it; none above → start; untrusted or no ink → end); `reinsertKindLines` |
| `sketch-pick.test.js` | `lib/viewer/sketch-pick.js` (v3.29.0) — pickable per mode, box ids (wholly inside), replace / add / subtract, a chosen stroke never demoted by a later box, click toggle (an in-line stroke clicked is taken, clicked again dropped), Leave / Take per line, groups with taken counts and the warning text, page-order ids, marks (sketch's own ink in add / remove), the click hit test |
| `sketch-lines.test.js` | `lib/viewer/sketch-lines.js` (v3.24.0) — create (placed under the line above, linked, bounds; no stroke deleted, no point moved, `lastTranscribed` untouched; untrusted page → end; a text line's stroke taken when asked; Not text cleared on a stroke taken; Pressure ink only when asked; placement in the turned frame), refusals; rename (empty → Sketch, same label → no change), add / remove strokes (only its own unlinked, never deleted; bounds follow), remove (line goes, strokes unlinked, children up a level); the Editor's targets (one per page; unsaved / retimed / moved / point-edited → Save first); the reader's box (wholly inside, Not text ink taken, text-line and other-sketch strokes offered per line with the warning text, Add / Remove modes); `saveSketchLine` (savePage, then the canvas sync with links / Pressure ink / Not text cleared, then `refreshAfterSave`; refused under each guard and the suffixed-page rule, re-checked after the read) |
| `sketch-editors.test.js` | Sketch rows in the editors (v3.24.0) — Library Edit keeps kind and box, never merges a sketch, a deleted sketch is not the ink choice's; its save writes "Sketch" for a cleared label, never a task, and only unlinks a deleted sketch's ink; the dialog: `savedLinesForEditor` carries the kind, merge refused, an emptied label is not a delete, no merge suggestion, `buildEditedTranscript` keeps the sketch; Delete asks first for a sketch (line and block) |
| `sketch-search.test.js` | `lib/sketch-search.js` and the global search (v3.24.0) — a sketch's tags by block scope (a tag named nowhere covers the page; topics always; hand corrections read with ids); `has:sketch` alone, with a project, `person:`, label words, a project facet; words without it find labels only; a tag page's strip; `has:sketch` parsed out of the query; the Sketches group first, Pages narrowed to pages with a sketch; `[sketch] label` searchable as page text |
| `sketch-scan.test.js` | v3.24.0: both task summaries (main and renderer, one fixture) skip sketch lines and other kinds (never a task, a head or a project hint); main's `extractPageMeta` gives `sketches` and the `[sketch] label` text, kept by `metaToRecord` (older mains: none) |
| `relink-cache.test.js` | `electron/relink-cache.cjs` (v3.21.0, temp dir) — one entry per page under `<userData>/relink-cache/<bookKey>/<pageId>.json`, put replaces, drop removes, bad keys and entries without a revision refused, a corrupt entry is a miss |
| `relink-store.test.js` | `stores/relink.js` (v3.21.0, MyScript mocked) — nothing sent without permission, one request then the cache; textless and kind-line strokes never sent; a rotated page sent upright with its origin measured on the turned copies; a page written since its run is sent again; no keys refused; every guard (Library draft, editor hold, pending transcription, reset, no text lines) sends and writes nothing; a save goes through `savePageToFolder`, drops the cache entry, refreshes the views and brings a canvas copy's links in line; a stale save is refused and its cache dropped; the bulk run saves pages that need no review, queues the rest newest first, skips refused pages, costs nothing the second time, stops between pages, carries on after a failure; a page on the canvas with leftover ink saved as Not text has no pending changes after; a suffixed page refused while its page number is on the canvas; a relink linking no line refused; a page with moved lines queued, never saved at once; Relink again: refused without the confirm, sent and saved with it, other guards still apply; `trySaveRelink` turns a throwing save into `ok: false` (the dialog goes back to review) and a success into done |
| `relink-select.test.js` | Relink's decorative filter and Relink selection (v3.21.0, MyScript mocked) — `holdBackDecorative` holds back an underline, never a ☑ task box or its tick, never every stroke; the run sends without it, records and caches `heldBack`; an underline stored upright on a page turned 90° is found on the turned copy; held-back ink saved Not text + unlinked by default, only unlinked when unticked, never with its old link; the bulk run flags it; a cache entry without `heldBack` is sent again. Selection: opens on one page with its ids; refused over several pages, with nothing selected, with unsaved changes (at open, run and save), when all selected strokes are Not text or unsaved; page guards still apply; needs Send, sends only the selection minus Not text, holds nothing back, caches nothing; untrustworthy page: unsent ink unlinked, unlinked lines `yBounds: null`, page trustworthy after; two passes over a table keep pass 1's links and yBounds and link pass 2's, text and task state unchanged; the no-link refusal per pass; a canvas copy takes the links and the selection stays |
| `mcp-tag-details.test.js` | `lib/mcp-tag-details.js` (v4.11.0) — merge (given replaces, null clears, left out kept), proposal casing and job, info-only tags allowed, refused: keyword, PRELIMINARY, a number on no page, unknown / mistyped fields, job on a job; nothing to change, cleared record, shortened fields; the answer text |
| `mcp-tag-details-store.test.js` | `stores/mcp-tag-details.js` (v4.11.0) — switch off and another folder refused; dry run writes nothing; apply is one info-only patch with Undo; person / new number refused; a failed write rolls back |
| `mcp-edits-store.test.js` | `stores/mcp-edits.js` — dry run saves nothing; apply needs the revision, saves through Library Edit's save (task state kept, a deleted line's ink unlinked), logs undo first, refreshes; undo restores exactly, refused once the page was written since; every guard writes nothing |
| `mcp-endpoint.test.js` | `electron/mcp-endpoint.cjs` + `mcp-edit-log.cjs` — endpoint file written and removed, token required, one route, body limit, bad JSON / shape, 503 not ready, 504 timeout (late answer ignored), reload fails what is pending; undo log append / finish / drop / pop, 20 kept, corrupt line skipped, keys checked |
| `planner.test.js` | `lib/planner.js` and `electron/planners-sidecar.cjs` — dates from the first Monday (53 weeks, leap year), month pages with four to six rows, refused records, which column a stroke belongs to, retraced lines left out, the drawn column, the sidecar's missing / corrupt / newer files |
| `planner-days.test.js` | `stores/planner-days.js` — only planners' week pages are read, once per file change, filters, new dates, switch off; the list without week pages and when they stay |
| `book-types.test.js` | `lib/book-types.js` and `electron/book-types-sidecar.cjs` (v3.15.0) — type normalizing, sidecar keys, volume inheritance (never from a later volume), one spelling per type and case joining, the type filter (a type, No type, a type nobody has), `inTypeFilter` / `pageTagsInTypeFilter` (v4.7.1), main's missing / corrupt / newer files, set / clear one book keeping the rest and unknown fields, bad keys and types rejected |
| `canvas-page-targets.test.js` | `lib/canvas-page-targets.js` (v3.19.0) — canvas page keys with volumes (others refused), selection pages (first-seen, missing strokes and page-less strokes skipped, page 0 kept), shown pages (still loaded only), rotate's single target (selection first, else the only page shown), page order (numeric pages, `compareBookKeys`), the Tags popover's list (selection else shown, sorted, capped with a count of the rest, empty), suggestion lines (saved text of the right book key, plus unsaved MyScript lines, none for an unknown page) |
| `tag-suggestions.test.js` | `lib/tag-suggestions.js` + `stores/tag-suggestions.js` — `foundInText` (first line per number, long lines kept short around the match), `pendingFrom` / `countPending`, `groupSuggestions` (by number, most pages first, reading order across volumes, pages no longer scanned skipped), the scanner (transcribed pages only, progress, yields only past its time budget, cache keyed by text and pruned, cancel); the store runs once per scan, never during a scan, updates pending on tag and dismissal at once, clears on a folder change |
| `orientation-store.test.js` | `stores/orientation.js` — load normalises; missing folder / garbage sidecar → portrait; set applies at once and persists by book key + page id; portrait clears; failed write rolls back only its own page; two pages turned in quick succession both kept (mocks `local-store.js`) |
| `canvas-renderer-rotation.test.js` | Editor projection — unrotated pages follow the CLAUDE.md formula exactly and ignore other pages' rotations; at 90/180/270 the layout box is the turned box and `screenToNcode` inverts `ncodeToScreen`; page box holds the turned ink; sideways writing reads left to right; `hitTest` and `findStrokesInRect` pick the stroke drawn there; culling uses the turned box |
| `volumes.test.js` | `src/lib/volumes.js` — `makeBookKey`/`parseBookKey` round-trip, canonical-form rejection (`"388v1"`, `"388v0"`, `"0388"`, `"388v02"`), `compareBookKeys` ordering (`"388"` < `"388v2"` < `"3880"` — the case naive string sort gets wrong), `withVolume`, `bookDirName`/`parseBookDirName`, the disk↔memory `pageInfo` boundary (volume 1 omitted), display helpers, `BOOK_KEY_FRAGMENT` matching |
| `viewer-store.test.js` | `stores/viewer.js` — startup view (the Timeline), `showEditorForLiveInk` (switches from the Library, and from the Timeline when its live window is off, the stroke isn't today's or it is an import; no-op in the Editor, held back by unsaved transcript edits, switches once they clear) |
| `volumes-store.test.js` | `stores/volumes.js` (`activeVolumeFor`, `applyActiveVolume` including its idempotency, `volumesForBook`) and reassignment in `stores/strokes.js` — identity/geometry/sketch preserved, `blockUuid` cleared, first origin kept across a double move, `getMovedAwayStrokeIdsForPage` (the copy→move fix), `clearMovedFromMarkers` no-op pre-check |
| `pending-changes.test.js` | `computePendingChangesMap` — additions vs. the on-disk stroke-state index, explicit deletions, page separation/`isSaved`, missing `pageInfo`; sketch-flag **modifications** (flag on, flag off, absent-vs-false, matching flag, new-and-flagged counted once as an addition, unknown page, deleted stroke excluded, mixed page, modification-only page enters the map); geometry **edits** (fewer points than stored, self-clearing when counts agree, silent on unknown stored count, edited-and-reflagged counted once as an edit, new stroke stays an addition, deleted stroke excluded, edit-only page enters the map, all four categories side by side); `adjustDeletionsAfterRemoval` (shift, marks before the hole untouched, marks on removed strokes dropped, interleaved removals, Set input, empty/null no-op, no renumber collision, undo history cleared) Textless toggles (v3.20.0) are modifications both ways, a copy without the key has no say, a new textless stroke is an addition only, `noteOnDiskStrokeIds` records the flag (same cases as page-changes). |
| `transcript-plan.test.js` | `planTranscript` and the save dialog asking it: a saved transcript stops counting as a change (task boxes parsed, partial transcription onto a transcribed page), new / changed still reported before a save; the **Edit Transcription result** (Editor Review tab): a saved line edited in place with its id and task state kept, unchanged when nothing was edited, a merge removes the merged-away line and remaps its strokes' `lineId`, an emptied line is removed, indent change re-derives `parentId`, new lines parse task boxes, a box typed on a plain line makes a task, lines saved since the dialog opened are kept, a repeat save is idempotent Lines deleted in the dialog (v3.20.0): every line deleted empties the transcript and the save dialog agrees; a MyScript result with no lines changes nothing; only ids the dialog deleted count; a Reset replace never flags. |
| `page-changes.test.js` | `computePageChangesFolder` — the SaveConfirmDialog's own diff against the PageDoc on disk: additions, `strokeModifications` (both directions, absent-vs-false, new-and-flagged once), `strokeEdits` (point-count difference, self-clearing, `strokeTotal` unmoved, edited-and-reflagged once, new stroke stays an addition, error fallback, all four categories side by side), deletions + `strokeTotal` arithmetic, error fallback, transcription new/changed (mocks `getPage`) Textless toggles are modifications both ways, a copy without the key has no say (same cases as pending-changes). |
| `transcript-markdown.test.js` | `linesToLogseqMarkdown` — tab indentation, TODO/DONE/WAITING/CANCELLED markers (WAITING only beside `checked: false`, CANCELLED only beside `checked: true`), `::` property stripping, blank-line drop, `isPropertyLine`; `indentMarkdownBlock`, `textToTranscriptLines` (tab/2-space indent inference, blank drop), `pagesToLogseqMarkdown` (bare single page vs. labelled multi-page nesting, empty-page skip); `subtreeLines` (top-level node to the next top-level line, last node to the end, second-level node re-based and stopped at a sibling, leaf alone, blank/property lines don't end a branch, input not mutated, bad index) |
| `page-store.test.js` | `electron/page-store.cjs` against a temp folder (15) — book keys agree with `lib/volumes.js` (`parseBookKey`, `compareBookKeys`, "388v2" after "3880"), the `requireBookKey` / `requirePageId` path guards and `pagePath` staying inside `pages/`, `serializePageDoc` byte-for-byte equal to the renderer's (one stroke per line, an empty shell still valid JSON), `createLock` (one at a time, a failure doesn't stop the next), `writeFileAtomic` (creates folders, no temp file left, concurrent writes to one path each land whole, a failed write removes its temp), page write / read / delete, a missing page reads as null, `walkPageFiles` (volume folders, suffixed pages, sorted by book key) |
| `canvas-save-plan.test.js` | `lib/canvas-save-plan.js` (15) — `groupPagesToSave` (selected pages only, a move source force-included), `settledDeletionIndices` (only marks on pages that were written, highest first; every mark kept when none was), `describePageSave`, `groupStrokesForTranscription`, `countPartlyLoadedPages` A textless stroke is never sent, but counts toward the page. |
| `canvas-text-view.test.js` | `lib/canvas-text-view.js` (12) — `pageKeyMatches` (volume 1 never matches volume 2), `findPageKey`, `collectVisibleTranscriptions` (unsaved run beats saved text, suffixed ids kept, volume keys ordered by book key with no NaN sort) |
| `transcript-draft.test.js` | `lib/viewer/transcript-draft.js` (15) — Library Edit's line maths: `blankLine` / `cloneLines`, `indentAt` / `outdentAt`, `swapAt`, `siblingSlot`, `insertAt` / `removeAt`, `mergeIndices` / `tickedIndices`; inputs never mutated `deletedBaseIds` (merged lines are not deleted); Library Edit's delete through `deletePrompt` / `deleteLines` (line, block with its task named, a task alone asks, a plain leaf doesn't). |
| `clipboard.test.js` | `lib/clipboard.js` — copy and log, nothing to copy (warning, no write), a clipboard failure logged |
| `delete-lines.test.js` | `lib/delete-lines.js` (v3.20.0) — `hasChildren` / `blockEnd`; `deleteLines` (Delete line: children up one level per deleted ancestor; Delete block; ticked lines alone; bad indices, no mutation); `taskTexts` / `taskConfirmText` (every task state, one named, several counted, long names shortened); `deletePrompt` (nothing for a plain leaf, line or block with each choice's tasks, a task named, ticked lines never asked line or block) |
| `deleted-ink.test.js` | `lib/deleted-ink.js` (v3.20.0) — `normalizeDeletedInk` (Not text by default), `withTextless` (set unlinks, clear removes the key, same object when unchanged), `settleDeletedInk` (Not text vs Transcribe again, a kept line's stroke never touched, empty input), `relinkAfterEdit` (merge remap, deleted ink, dead links; no choice only unlinks), `lineHasInk` |
| `textless-store.test.js` | `stores/textless.js` (v3.20.0) — Leave out (flag, unlink, unsaved) / Include (explicit false), no-op not unsaved, `countTextless`, `getUntranscribedStrokes` skips textless, `applySavedDeletedInk` (only that page, not an unsaved edit)  Relink's `links` (v3.21.0): the canvas takes the written links, a textless id wins, the on-disk index follows, no unsaved change. |
| `editor-lines.test.js` | `lib/editor-lines.js` — `taskFieldsOf`; the Edit Transcription dialog's merge (survivor block, first task part's state incl. WAITING, plain merge stays plain) and split (first half keeps block and state, second is plain and new); `keepDiskTaskState` (a tick or Not a task made on disk while editing is kept, a state the edit changed wins, new / missing lines untouched); `buildEditedTranscript` for the Editor Pages tab (disk tick kept, merged task carried and strokes remapped, parentId from indents); `mergeTranscriptLines` for Library Edit (first line's id and indent, spaced text, yBounds over the parts, ticked lines not adjacent, first task's state, earlier merges carried, fewer than two indices a no-op) Delete (v3.20.0): Delete line (children outdent, read as modified), Delete block, a line of an unsaved run reported by its bounds (a typed line not at all), a merged line's absorbed ids; the undo history (undo brings a deleted line back, redo deletes it again, no empty steps, redo steps dropped, copies); `savedLinesForEditor` / `mergeExistingAndNewLines`. An emptied line is a Delete at Confirm (`emptiedLines`: named by its opening text, a task asks, its id and ink go to the save). |
| `menu-keys.test.js` | `lib/menu-keys.js` `menuKeyAction` / `menuFocusIndex`, and with the real `pageTurnKey`: a menu's capture-phase listener keeps ←/→ and Escape from the reader / page grid behind it (happy-dom events) |
| `autosize.test.js` | `lib/autosize.js` `oneLine` (pasted line breaks become one space, non-strings are `""`) |
| `move-lines.test.js` | `lib/move-lines.js` (v3.17.0) — `moveLines` (a ticked run steps past the next unticked line, gaps kept, stops at either end, bad indices ignored, input untouched) and `moveLinesToEdge` (ticked lines gathered at the top or bottom in page order) |
| `transcript-reset.test.js` | `stores/transcript-reset.js` (v3.17.0) — Reset unlinks a loaded page's ink and marks its next transcription `replace`, Undo restores the links, a partly loaded page is refused |
| `duplicate-strokes.test.js` | `lib/storage/duplicate-strokes.js` (v3.18.0) — the cleanup plan / apply (exact copies dropped, different ink shifted 1 ms), the save-path guard in `savePageToFolder` (two new strokes never share an id), and main's per-page count in `extractCaptureDays` |
| `scan-refresh.test.js` | The scan after a save (v4.0.2): `patchScanRecords` (replace in place with the other records the same objects, insert in book-key / page / suffix order, drop gone pages, empty scan, input untouched) and `refreshScanPages` (reads only the named pages, an unreadable page keeps its record, no list / no scan yet / a failed read = the full scan, no data folder) |
| `timeline-pages.test.js` | The capture-date index's page refresh (v4.0.2): `electron/timeline-pages.cjs` `timelineTargets` (paths, suffix, dedupe, path guards) and `refreshTimelineEntries` (replace, add, drop a gone page, unchanged = no write, prev untouched); `lib/timeline.js` `timelineRequest` / `mergeTimelineRequests` |
| `timeline-load-queue.test.js` | `loadTimeline` (v4.0.2): a page refresh asks main for its pages only; calls during a pass merge into one next pass they all wait for; a full or forced pass covers page lists |
| `timeline-today.test.js` | The Timeline's opening day and Today button (v3.10.0): `defaultTimelineDay`, `loadTimeline`'s default range, `timelineRangeIsDefault`, `setTimelineRange`, `showTimelineToday` (today only when today has ink on disk; an app-picked range follows a refresh, a user-picked one doesn't) |
| `timeline-tags.test.js` | The Timeline's tag filter (v3.25.0): `filterIndexByTags` (identity with none chosen; any-of; no page tags = nothing kept), `indexTags` (pages and pages in range, project-first order, chosen tags kept at 0); the stores: the column offers only tags in the notebooks left in, the tag filter applies on top of the book filter and sets `timelineFiltering`, Only / Any, a ticked tag stays listed after its notebook is left out; block scope (v3.26.0): `scopedStrokes` (linked ink, unlinked ink inside a block's box, a topic by name, union of tags, corrections, not narrowed when named nowhere / untranscribed / untrusted), `dayHistogram`, `scopeIndex` (unknown pages left out), `narrowDayPages`, `blockInk` / `strokesInBlocks` (v4.10.0: one block across days, the union equals `scopedStrokes`, corrections, whole page / changed / untrusted / untranscribed), and the store counting only the block's days, an unreadable page at page level, a correction re-reading the page |
| `save-transcript.test.js` | `recomputeParentIds` (hierarchy by indent), `parseTypedTasks` (a box typed on a new or edited plain line makes a task; unedited lines, tasks, WAITING, lowercase todo and a bare box untouched), `saveTranscriptLines` (typed TODO saved as a task, disk task state kept with `base`, verbatim write, lineId scrub on deleted lines, a merged-away line's strokes pointed at the survivor, timestamp bump, WAITING `marker` carried only beside `checked: false`, CANCELLED only beside `checked: true`, missing-page guard; mocks `getPage`/`savePage`) The ink of deleted lines (v3.20.0): Not text flags and unlinks, merged ink follows the survivor, an old dangling link is only scrubbed; Transcribe again and no choice (Claude's edits) only unlink. |
| `graph-index.test.js` | `smartpenAssetName`/`smartpenAssetRelPath`, `buildSmartpenIndexEntry`, `upsertSmartpenIndex` (replace-in-place, alias merge, sorting, corrupt-input normalisation) |
| `graph-export.test.js` | `stripTranscriptRefs`, `mergeGraphStrokes` (dedupe by id, existing wins, re-export is a no-op), `resolveGraphPageInfo`, `buildGraphPageDoc` (**transcript never published**, bounds/totalStrokes recomputed), `groupCanvasStrokesByPage` (multi-page fan-out, orphan counting), `exportSelectionToGraph`/`exportPageDocToGraph` (merge into published page, per-page failure isolation, letter-suffix identity; mocks `publish-graph.js`) |

MCP server tests (in `mcp/__tests__/`, synthetic data built in a temp folder; see [mcp/README.md](../mcp/README.md)):

| File | What it tests |
|------|---------------|
| `mcp.test.js` | Path guard, sidecars (incl. paper manifest), Node scan (volumes, suffixes, local-midnight split, app record fields), paper-frame / robust-ink view box and stray-stroke clipping, PNG decode (white paper, dark ink, context grey), pixel caps (4 images per call, 1,500 px long edge, 2,000 visual tokens per image, `fitWidth`) and offset paging, stored rotation from `_orientation.json`, every tool (`list_tags`, app-semantics `search`); v3.22.0: `list_tags` `type` / `label` / aliases, the `type` filter (unknown type an error), a tag found by alias with its details, a stored type on a project ignored; `search` facets |
| `search-parity.test.js` | MCP `search` vs the app's pipeline (main.cjs `extractPageMeta` / `extractCaptureDays` lifted from source, `metaToRecord`, SearchField's `runSearch` context) on 32 queries: words, partial words, dates, notebook names and keys, project-number tags |
| `tasks.test.js` | `list_tasks`: every state (WAITING beside `checked: false`, CANCELLED beside `checked: true`, markers on the wrong side ignored), open = TODO + WAITING, project = first project tag when there is no nearer tagged number, `untagged`, tag on a non-first tag and several tags, local-midnight day filter, multi-day pages, text on the parent line, grouping, offset paging (flat and grouped), unconverted-box count; open-task counts on `list_pages` / `list_tags` / `list_notebooks`; WAITING / CANCELLED in `get_transcript`; parity with the app's `buildTaskRows` / `filterTaskRows` / `groupTaskRows` for every chip and grouping |
| `check-colors.test.js` | `render_page`'s `color_by_line` / `show_decorative`: line colours in transcript order and the 8-colour cycle, the key (stroke counts, NO INK LINKED, task state, unlinked count), plain ink when `isTrustworthyTranscript()` says no or the page is untranscribed, decorative strokes identical to the app's `detectDecorativeIndices()` on the same strokes, red over a line colour, `renderPageSvg` `colorOf` never touching context, the reply unchanged without the options |
| `transcript-check.test.js` | `check_transcript`: ink rows (columns, wrap flag, day, big strokes ignored, empty page), reference parsing (tabs, spaces, bullets, task markers), line alignment with a missing and an extra line, the diff (exact / case-only / wording, indent, task state, stroke counts, NO INK LINKED, unlinked strokes), no transcript text without a reference, errors for untranscribed or missing pages Textless ink (v3.20.0): counted on its own, not as ink in no line; its rows aren't "not transcribed"; no PARTLY TRANSCRIBED warning for it. |
| `server.test.js` | `server.js` over stdio: starts, exactly the eleven tools (`list_sketches` since v3.24.0), every one annotated read-only, `list_tasks` round-trips |
| `write-tools.test.js` | `edit_transcript` / `undo_transcript_edit` (v3.18.0) as a client sees them: absent without `SMARTPEN_MCP_WRITES`, present with write annotations with it; "app not running" with no endpoint; a dry run then an apply against a fake app behind the real `electron/mcp-endpoint.cjs`; a stale revision; `core/app-client.js`'s endpoint lookup |
| `sketches.test.js` | Sketch lines (v3.24.0): `get_transcript` prints `#n [sketch] label (k strokes)`; `list_sketches` rows (page, line, label, strokes, written, tags by block scope) and its project / person / tag / book / day filters; `render_page { line }` crops to one sketch; `check_transcript` leaves sketch lines out and names Make sketch; `search` finds `has:sketch 6226-001` |
| `export-sketch.test.js` | `export_sketch` (v4.12.0): real-size mm SVG with no transforms, `width_mm` / `height_mm` / `scale`, the 0.25–0.5 mm default line weight and `line_mm`, pressure runs, origin dots dropped, stored rotation, RDP simplification, colour and title escaping; files only in the export folder (sub-folder, `-2` names, `overwrite`, PNG at `png_dpi`, `..` refused), inline by default without one, and the data folder refused as export folder |
| `dst.test.js` | America/Chicago fall-back (25 h, both 01:30s) and spring-forward (23 h) days, 23:59:59 vs local midnight, across `days_summary` and `render_days` |

| `live-ink.test.js`, `live-sheet.test.js` | The live pen window's rules and canvases: steps, one segment per dot on a full page, following, routing, sitting, phases, frames past 66 units, turned pages |
| `sheet-store.test.js` | `electron/sheet-store.cjs`: ids and paths, create / save rules, corrupt and newer files left alone, listing, trash |
| `sheets-layout.test.js`, `sheets-ink.test.js`, `sheets-edits.test.js` | The pure Sheets modules: inches, boxes that keep the ink in place, paths per width, line width at 50 to 400 % under each Enlarging rule, the file format round trip, locked / frozen refusals, undo, autosave, the print document |
| `sheets-snap.test.js` | Snapping, pure: each kind moving and resizing, the nearest wins, reach by zoom, Ctrl, straight drags, turned pages, hidden strokes |
| `sheets-arrange.test.js` | Align, space evenly, Tidy up round locked items, stacking order, the edits that write a drag, handles, rulers, arrow keys |
| `sheets-move-store.test.js` | Drags, resizes, arrow runs and pages from Add as one step and one save; locked and frozen refusals |
| `sheets-screen.test.js` | Ink for the screen: coarser zoomed out, print unchanged, nothing lost; the pictures' place through pans, moves and resizes; the list's cards |
| `sheets-hide.test.js` | Hiding strokes, pure: pointer → page on turned, whole-page and changed items, loops, clicks, the `hidden` / `only` rules, ink that stays put, one-line ids in the file |
| `sheets-hide-store.test.js` | The hide mode: loops and clicks as undo steps, every way it ends, no page write and nothing unsaved |
| `sheets-store.test.js` | The Sheets stores: saves on leaving and to the right folder, failed saves kept, following and frozen pages, live ink, Back |
| `sheets-curve.test.js` | Curves through the points: no overshoot, sharp turns stay sharp, cutting a piece |
| `sheets-source.test.js` | The three kinds of source: their ink, names, what is missing, unknown kinds kept |
| `sheets-follow.test.js`, `sheets-follow-store.test.js` | Set time and volume moves carried into sheets: the rules, then a real Editor save with an open, a closed and a frozen sheet, a waiting autosave and failures |
| `sheets-files.test.js` | PNG bytes and limits, SVG and half-size documents, Letter tiles |
| `sheets-scale.test.js` | Feet and inches, known lengths on turned pages, standard scales, titles, half-size scale text, file version, border and strip on every size, `fitText`, Measure |
| `sheets-svg.test.js` | Title block SVGs: hostile files, bombs, style sheets, true size, placeholders, cleaning again on opening |
| `sheets-words.test.js` | Typed words: placing, size, wrapping, limits, every file kind; a sheet as a title block: same place, fields, versions, refusals (the store side is in `sheets-store.test.js`) |
| `sheets-letters.test.js` | Handwriting, with invented letters: a page split into copies wherever and however large it was written, pages refused, the letters file, which copy goes where, fitting, missing characters, every file kind, frozen sheets, title blocks, file version (the store side is in `sheets-store.test.js`) |
| `letter-store.test.js` | `electron/letter-store.cjs`: atomic save, a newer file left alone, a corrupt one kept aside |
| `sheets-measure-store.test.js` | Measure and marking: what ends them, one undo step, no page write |
| `live-ink-pen.test.js` | The window against the real `pen-sdk.js` (only the SDK faked): what it draws is what is stored, nothing in a store per dot, disconnect, midnight |
| `live-transcribe.test.js` | The window's Transcribe from press to file (MyScript and disk faked): what is sent, runs before and after Save, refusals, the dialog opening by itself, a same-worded line from a second batch |

Added in v4.0.0 (Wave 3). Last counted run (2026-11-30, v4.0.0): 143 files, 2,706 tests, all passing.

| File | What it tests |
|------|---------------|
| `dialog-shell.test.js` | The dialog stack (topmost only), Escape (defaultPrevented / IME / busy / not top), backdrop only when not dirty, `selectionSummary` |
| `menu-placement.test.js` | `menuPlacement`: below, flip up near the window bottom, neither fits → the bigger side clamped, exact fit, never negative |
| `activity-log.test.js`, `activity-log-view.test.js` | 300-entry cap, unread errors since last seen; the log dialog's filters and copy text |
| `settings-sections.test.js` | Settings sections, parse / fallback, status lines; `settings-results` inline result lines |
| `shortcuts.test.js` | The `?` sheet's list, `?` and Ctrl 1/2/3 (with the `code` fallback), stand-down rules |
| `pen-connect.test.js`, `pen-page-list.test.js` | Pen connect failure reasons; the guarded page-list request (protocol, transfer, timeout, cancel; SDK mocked) |
| `svg-export.test.js` | Export SVG's pure parts |
| `transcript-menu.test.js` | Transcript ⋯ / Page ⋯ items, hints and disabled reasons |
| `retranscribe.test.js` | The one Re-transcribe action, its toast and Undo, refusals |
| `page-guards.test.js` | UI refusals use the page name; the MCP's `editRefusal` text unchanged byte for byte |
| `relink-review.test.js` | Count chips, Add to choices (suggestion first), refusing a matched row, sketch label, save summary |
| `library-contents.test.js` | ✓ / ↻ page marks, to-relink counts |
| `timeline-place.test.js` | The Timeline's place, card focus, grown range, Show it this time, summary text, `dayLabel`, `presetText` |
| `tag-page-groups.test.js` | Tag page fold state per tag type |
| `edit-history.test.js`, `edit-history-store.test.js` | The Editor's undo stack: snapshots with absent keys, find by key, refuse when changed, redo, cap; copies and Decorative entries; a save drops only its pages' entries; the amber dot cleared at the clean point and kept after a foreign change |
| `timeline-load.test.js` | The Timeline load toast (TL-08): pages a load grew, the sentence, scoped loads; a card's open-task count |
| `ink-roles.test.js` | The Editor's Ink roles: role order (Not text, unlinked, sketch, linked), kind lines of a page, colours |
| `print-saved-toast.test.js` | Save PDF's toast: file name, Open folder only on click, none outside Electron |
| `canvas-search.test.js`, `transcript-dialog-ops.test.js`, `reader-layout.test.js`, `timeline-span-label.test.js` | Pure parts moved out of components in the v4.0.0 splits (canvas search index, the Edit dialog's line steps and stroke preview, the reader's slots and keys, the feed's span label) |
| `editor-keys.test.js` | Ctrl S / Z / Y, Escape levels, Backspace, stand-down rules, toast Undo precedence |
| `index-remap.test.js` | Deletion marks and the selection follow their strokes when a load re-sorts the canvas |
| `selection-actions.test.js` | The Editor's one selection menu: order, enabling, Pressure ink tri-state, ⤓ marks |
| `save-summary.test.js` | The save dialog's sentence and row words (non-zero kinds only) |
| `canvas-pages.test.js` | `shownPages` show / hide rules |
| `project-label.test.js` | `lib/project-label.js` (v5.1.0) — the stored choice read back (anything else is Number), Number first; a project's name trimmed, none for a blank name, PRELIMINARY, people and topics; `projectChipText` number by default with both in the tooltip, the name under Name, the number when there is no name, null for anything but a project number |
| `theme.test.js` | Field Book tokens (v5.0.0): text tokens at 4.5:1 or better on every ground of every background color, text on filled buttons and badges, dark ink; nothing loaded from the web; Oat when nothing is saved, a chosen White kept by name, the window opening in the default color, `data-theme` set (none for White) |
| `profile.test.js` | `electron/profile.cjs`: off when `SMARTPEN_PROFILE` is unset or empty, letters / digits / `-` only, a bad name refused (never the normal profile), the sibling folder, the window title |
| `panel-widths.test.js` | `clampPanel` (limits and the room there is, shares kept as fractions, non-sizes refused), `readPanelWidths` |
| `range-picker.test.js` | The Timeline's date control: `monthChoices` (cut to the ink, no ink), `wholeUnit`, `stepRange` (month to month, year to year, days by their count, stops at the ends), `rangeName` |
| `feed-lines.test.js`, `feed-columns.test.js` | A sitting's lines beside its ink (trusted page: its own lines, a no-ink line with the line above; tag filter; untrusted page: all its text and a note; empty / unread / not text; task state, sketches; indents; rows shown) and the feed's widths (Points to column limits, ink alone capped, text and ink shared, a dragged size in a narrower window, minimum scale) |
| `feed-tasks.test.js` | A Timeline entry's tasks: rows by page in line order, `entryTasks` (TODO + WAITING; a row completed while open stays), `withOpenSeen` (the same set when nothing is new), `withLiveTasks`; a tick changes the row, count and badge, Undo puts WAITING back; **a list with nothing new announces nothing** (the two-list freeze) |
| `task-strip.test.js` | The Tasks strip: `withWrittenDays` (a task's own line day; the page's days when links aren't trusted or the index is missing), counts by day and state, oldest open day, the view (a month at least, ends today, counts outside, steps to the next open task), `waitingFor` (days waiting, "N+" from the page's last day) |
| `focus-mode.test.js` | Focus mode: the stored parts (missing or damaged = all off), `focusView`, when a view change would drop a Library edit, `focusKey` (F in and out, P / T / I / 1 only in focus mode, stands down while typing, mid-IME, handled, modified, under a menu; no key shared with the reader; every key in the `?` sheet) |
| `pages-panel.test.js` | The pages panel: titles (first line with words; a sketch label only with no words), tags by type with PRELIMINARY last, open task and sketch counts, rows newest first, missing index or tags, 600 pages well within a frame |
| `library-facts.test.js` | Library cards: project numbers per notebook by last written then pages, open tasks and sketches per notebook (volumes apart), open tasks per tag (project and each person), `openTaskText` |
| `left-panel-editor.test.js` | The Editor's own panel flag: closed unless opened; two remembered panels, the one on screen changes |
| `canvas-keep-view.test.js` | `viewForWidth` (all in view and fits: centred; no longer fits: refit; part in view: moved only as needed; nothing in view: stays) and `createViewKeeper` (closing puts back the exact view, a view changed meanwhile is the new start, never below the smallest zoom, a hidden canvas ignored) |
| `canvas-labels.test.js` | Canvas page names: a readable size at any zoom, the fullest form that fits the sheet or none |
| `local-store-read.test.js` | `getPage()` over `getPageText` (parses the text; null for no page; throws on a damaged or unreadable one; falls back to the object API), Rescan asks for every file (`fresh`) |
| `scan-cache.test.js` | `electron/scan-cache.cjs`: nothing read the second time, in the same order; a file changed by size or time alone read again; a gone file dropped, a new one read, a failing one skipped; records from other code, another folder or a corrupt cache ignored |

Extended in v4.0.0: `pen-memory`, `convert-task-boxes`, `left-panel`, `print-selection`, `tasks-store`, `mcp-edits-store`,
`menu-keys`, `page-reader` (reader keys), `relink`, `sketch-lines`, `tasks`, `transcript-draft` (Split),
`view-history` (Timeline place), `page-changes` / `pending-changes` (Pressure ink / Not text sub-lists),
`canvas-save-plan`, `point-edit`.

Extended in v5.0.0 (Field Book): `print-html` (the app's background color never reaches a print: white page, no
token, no `data-theme`, no multiply), `page-svg` (thumbnails as one path, `simplifyLine`), `task-project-p187`
(`pageProjectFallback`: a task in no project's block never takes the first of several numbers), `contextual-panel`
(`frameFor`), `timeline-range` (the strip by months), `timeline-span-label` (day number and words for the margin),
`pointed-here-panel` (boxes), `shortcuts` (five groups).

Extended in v5.1.0: `print-layout` (`projectContent` in the defaults).

When writing new tests follow the patterns in the existing files:
- Mock Svelte stores (`vi.mock()`) before imports if needed
- Use small, focused helper factories (`makeStroke`, `line`)
- Test boundary conditions explicitly (empty input, zero bounds, null values)

## Manual testing scenarios

### Sheets, slice 1 (v5.2.0)

1. Sheets → New sheet… → 18 × 24. Add a page; it fills the margins. Type W `10 1/2`; X, Y stay. Fit to margins, Center.
2. Lock it: Delete, the boxes and Remove do nothing. Unlock, Remove, then Undo in the message.
3. Add ink to that page in the Editor and save: it shows on the sheet, and the old ink hasn't moved.
4. Freeze, change the page again: the sheet doesn't change. Unfreeze asks, then it does.
5. Save PDF: check the page size in the PDF viewer, then **print one at 100 % and measure a length with a ruler**.
6. With a pen connected, write while Sheets shows: the Editor comes up with the strokes, the sheet is as you left it.
7. Type a caption and close the app at once: it is there on the next start.

### Sheets, slice 2: hiding strokes (v5.2.0)

1. Double-click a drawing. Loop its title: it turns pink, the rest doesn't move, the box shrinks. Click a single stroke, and a dot.
   Click beside the ink: a box follows. Zoom and move the paper, then click its other corner. Escape drops one.
2. Bring back: loop, box or click pink strokes. Ctrl Z takes back one loop at a time.
3. Add the same page twice; Keep only a different drawing in each. Escape. Each prints only its own.
4. Wheel, Ctrl wheel, middle button, Space and drag: the paper moves, no stroke is taken.
5. A transcribed page: Hide written lines (N) leaves its sketch.
6. Lock the item: double-click says it is locked. Freeze: the same.
7. Write on the page and save: under Hide the new ink shows, after Keep only it doesn't.
8. Save PDF: the hidden strokes are not in it. The page in the Library is as it was.

### Sheets, slice 3: drag, resize, snap (v5.2.0)

1. Drag a page from Add onto the sheet; Escape on the way drops it. Click one: it still comes in.
2. Drag an item near another: pink guides, gaps in inches. Hold Ctrl: it moves freely. Hold Shift: it stays in line.
3. Drag a corner to a margin, to another item's width, to 100 %. Ctrl Z takes back the whole drag.
4. Shift-click two, or draw a box round them; drag both, resize both. In On this sheet, Shift and Ctrl click rows.
5. Lock one: it stays in every drag, align and Tidy up; others snap to it.
6. Space and drag, middle button, wheel: the paper moves, also while hiding strokes. Double-click still starts hiding.
7. Two dense pages, one over the other: dragging follows the pointer.
8. Print a sheet with a 1" gap at 100 % and measure it.

### Sheets, slice 4: smooth lines, dots, sketches, exports (v5.2.0)

1. A page with fast strokes at 400 %, zoomed in: no straight pieces, hatching and corners sharp. Stippled pages show their dots.
2. Add → Sketches: click one, drag one. They come in at 100 % weight, In between. Set one to 200 % and compare the three choices under
   Enlarging. Select one with a page: Lines
   changes both, and one Ctrl Z takes it back.
3. Editor: select strokes on two pages, ⋯ → Add to sheet…: an item each. With unsaved strokes among them it says so.
4. Hide some strokes of a page on a sheet. Set time on the page, then move some strokes to another volume, then the rest, saving each
   time: the sheet looks the same after the Set time and after the last move.
5. Export… → each kind, the sheet and only the selected. Open the SVG in Illustrator: the size is right.
6. Print the Letter tiles at 100 %, cut at the marks, tape: a 10" length measures 10".

### Sheets, slice 5: architectural sheets (v5.2.0)

1. ARCH D, landscape, Border and title strip; fill in the fields. Fit inside keeps the drawing off the border.
2. Select a sketch with a dimension line → Title and scale → Mark a known length…: click its ends, type `12'-6"`. Choose 1/2" = 1'-0".
   Drag a corner: it stops at the standard scales. Hide strokes, move it, Undo: the scale stays right.
3. Print a title under it; State the scale. Save full and half size: half size states half the scale. Put a scale on both prints.
4. Measure (M) along the dimension line; Escape twice leaves. Try it on a frozen sheet.
5. My title block… with a real SVG from Illustrator: size, fonts, colors, and what the panel says was left out.

### Sheets: your own title block (v5.2.0)

1. New sheet, ARCH D, landscape. Draw a title block on a notebook page, add that page, hide what isn't part of it, enlarge it into the corner.
2. Add → Text → Project, Title, Date, Sheet number; drag each into its box, set Room across and Letter height.
3. On another ARCH D landscape sheet: Template → My title block… → that sheet. Type the fields, one of them long. Save the PDF and print it at 100 %.
4. Change the first sheet, then Update it on the second: the block changes, the typed words stay. Freeze the second; change the first: nothing changes.

### Sheets: handwriting (v5.2.0)

1. Sheet → Add → Text → My handwriting → My letters…: choose the page with your letters. Every character has its copies; leave out one you don't like, save.
2. Add words with doubled letters ("bookkeeper"): no two neighbors alike. Type more: what was there stays. Shuffle: it changes; Ctrl Z: as before.
3. Type `50% = 1/2`: the panel names `% =` as Arial. Try thick and thin, the weight, and a long text in few lines.
4. Use the sheet as a title block on another and fill in the fields; freeze that one. Leave out more letters: the first sheet changes, the block and the frozen one don't.
5. Export PDF and SVG, print at 100 %, and compare with the screen.
6. Choose an ordinary page of notes in My letters…: it is refused, and the saved letters stay.

### Field Book (v5.0.0)

The slice reports in `docs/style-refresh/reports/` have the full check lists. Before the merge, on a **copy** of the
data folder with the test profile (`npm run dev:fieldbook`, pick the copy in Settings → Data folder), at 1500 and 1200 px:

- **Header and colors.** Click the four tabs, then Ctrl 1 / 2 / 3; the current tab is clear. Settings → Display: each of
  White, Grey, Stone, Oat, Kraft; text, chips, the Editor's page outlines and ink read on each. A fresh profile opens in
  Oat. Print preview stays white on Kraft.
- **Timeline.** The wheel over the strip zooms from days out to all ink and back, as quickly as 4.14. Scroll the feed
  back two or three months in Month view: the strip turns month by month. Drag a range, move it, pull an edge; click a
  day in it. On a busy day with the Transcript switch on, the lines beside the ink belong to that sitting. Points to
  today on and off; click a row; tick a box there. Filter by a project, then Clear filters. Click a page name, then
  Back: the same sitting, outlined.
- **Timeline tasks.** Open "N open" on one entry, then a second on another (this froze the app before the fix). Tick,
  untick, WAITING to DONE, Undo and Ctrl Z; the counts and the Tasks badge follow. Text opens the page with the line
  marked; Back returns with the list still open. A task with no project shows its person on the left.
- **Tasks.** Can you tell what each project needs from the number and counts? Click "oldest …" on the strip, clear the
  chip; Year, then All. Click a day, tick a task, Undo. Sort Oldest first; Group by One list. A WAITING task shows days
  waiting. On a page written over two days, each task shows its own day. No "overdue" anywhere.
- **Reader and focus mode.** Press F on a page; turn with ← →; P, T, I and 1, alone and together. Point at a transcript
  line: its ink lights. E, change a word, hide the transcript from the bar: it asks; keep editing, then Save. From a
  task's page link, F, then Esc twice: the mark goes first, then focus mode. The pages panel: titles and newest first.
- **Editor.** Opens with the panel closed as a rail. Load a dozen sheets, Fit, open and close the panel: the sheets stay
  put and nothing reads unsaved. Zoom in, open On canvas and box-select a word: the box lands where dragged. Drag the
  panel wider, go to the Library and back: each as left. Page names fit their sheets. Export, Pages and Layout are in the
  bottom bar. Transcribe with the panel closed: it opens on Transcripts.
- **Library.** Notebook cards say what is inside; a project number on a card opens its page. Tick a task on the home,
  Undo. Tags as Cards and List. A project with and without a name: the number leads. PRELIMINARY: assign a block, Undo.
  Select pages, add a tag: the result line reads. Type filter Work, open a project: "N pages hidden".
- **Speed.** Start with the real-sized copy twice: the second start is quick (scan cache). Rescan reads everything.
  The Library home, a long notebook and a project page fill in without a pause.
- **Not yet tried in the new look**: a real pen (pen menu while connected, device picker, Manage pen memory, import
  progress, the live pen window), MyScript (transcribe progress, review cards, Relink review results), printed Neo page
  backgrounds behind the ink, real notes with long names, and printing to a printer.

For v4.0.0's UI changes, the per-item manual check list is in `docs/v4-review/wave-3-report.md`.

When making changes, also verify manually:
- Live pen window: the ten pen steps in `docs/TIMELINE-LIVE-PEN-SPEC.md`, "Tests". Josh tried it with the pen 2026-12-15
  and it works; that was before the window moved below the cards and the dialog opened by itself.
- PRELIMINARY (v4.6.0), on a **copy** of the data folder with its own profile. JPI Legal P2 (writes "15:15 PRELIMINARY
  (6014) …"): the tag strip suggests PRELIMINARY (dashed amber); JPI Dotted pages with "preliminary options" in prose
  don't. ✓ it, and type `prel` on another page: "Add PRELIMINARY" (project, no number yet). The tag nav lists it last
  under Projects with "N to assign". Its page: heading Preliminary, **To assign** in place of Blocks, PRELIMINARY marked
  in each root, "Page also tagged" chips. Click a project box: Suggested (the page's numbers, then numbers written in
  the block, then 6014-### jobs for "(6014)"), Active, All projects; type to filter; type `P2026-226` → "Use P2026-226
  (new tag)"; ↑ ↓ Enter picks, Esc closes; the list stays inside the window near the bottom and follows a scroll. Pick:
  the row leaves, the toast reads "Moved that block from PRELIMINARY to … on …" with Undo; on the page's last block
  "(PRELIMINARY removed from the page)" and the strip no longer suggests it there. Undo brings the row and the tag back.
  Edit the page's transcript in another window between opening the list and picking: "The page changed. Try again."
  Tasks under the block show project PRELIMINARY in Tasks, then the number after assigning. Manage tags: Rename and
  Merge into… are disabled for PRELIMINARY and it is not offered as a merge target; Details shows only Aliases and Note
  (an alias PRELIM roots "PRELIM sizing"). MCP `list_tags` shows it with `placeholder: true`.
- Date marks (v4.4.0), on a **copy** of the data folder with its own profile. Library → JPI Dotted P176 (Ink + text
  and Ink): "Friday" and "Monday" in "Get 100% set end of day Friday or Monday morning" are underlined in teal under
  their own words; hover → a chip "Fri Oct 30 · written Tue Oct 27" above the mark; click → the Timeline on Fri Oct 30
  with that day's "1 note pointed here"; Tab to a mark shows the chip, Enter opens the day. A drag that starts on a mark
  pans and opens nothing. A past ref ("last week") is the muted colour, a "called Friday" guess dashed with "?". P179:
  "N dates not marked ▾" at the foot lists "tomorrow" / "next week" (their line has too little linked ink); a row
  opens its day. An untrusted page (↻ in Contents) shows the list, never underlines. Turn a page: the marks turn with
  the ink. View ▾ → Date marks off: no marks, still off after a restart; Text mode and the Editor never show marks.
- "Pointed here" (v4.3.0), on a **copy** of the data folder with its own profile (this build writes `_timeline.json`
  as version 4). Timeline → 30 days: day headings with notes pointing at them show **N notes pointed here**; open one →
  rows with "N d before", the line with its date words marked, the page name and the day written; no row written on
  that day itself; week refs under "Sometime this week". Click a row → the Library opens the page with that line
  focused; Back returns to the Timeline. Filter → a project tag: only lines in that tag's blocks list; exclude a
  notebook: its rows go
- "Pointed here" column (v4.8.0), same copy / profile as above. Timeline head → **Pointed here** (blue while on):
  each day gets a column on the right, "References Thu Nov 5 · N notes", cards with "N d before · day", the page name
  (raw key in its tooltip), the heading line, the line with its date words underlined, its children ("+N more" past 4
  lines), task boxes (WAITING label, CANCELLED struck through) and tag chips; the inline pill is gone. Scroll through
  a long day: its column stays below the day heading, then the next day's takes over. A day with nothing pointing at
  it shows an empty column: no heading, no message. A card → the Library at that line; Back returns. Ink cards
  keep their size with the column on. Narrow the window (pane under about 1000 px): the column goes, the pill comes
  back, the switch's tooltip says the pane is too narrow. Switch off: pill back; the setting survives a restart.
  Filter → a project tag: only refs in that tag's blocks.
- Delete lines and Not text (v3.20.0), on a **copy** of the data folder with its own profile, no MyScript run needed
  for the saved-page parts. Pages tab → a transcribed page → Edit structure: click a line with children → Delete
  (toolbar), Ctrl+Shift+K and Backspace on an emptied line each ask **Delete line** / **Delete block**; Delete line
  moves its children up a level, Delete block removes them. Tick two lines → Delete: no line / block question, each
  goes alone. A TODO line asks "Delete the task '…'?". Undo brings the line back (and the ink choice goes if it was the
  only one), Redo deletes it again. The footer shows *Ink of the deleted line:* with **Not text** picked. Apply (Review) or Save (Pages tab):
  the page's file has no stroke fewer; the deleted line's strokes have `"lineId": null, "textless": true` (Transcribe
  again: only `lineId: null`). Library → the page → Ink + text: that ink draws like other unlinked ink. Load the page
  into the Editor → Transcribe sends none of it (the count in the button's tooltip leaves it out). Select some
  strokes → ⋯ (after Set time…) or right-click the canvas → **Mark as Not text**: the unsaved dot lights and
  the save dialog lists the page with N modified; Save, then ⋯ → **Clear Not text** → modified again. Library
  Edit: Delete a saved line with children → the same question; the ink choice shows above the rows; Save → its ink is
  flagged. With the page also loaded in the Editor, save the Editor afterwards: the flag stays. Review tab (needs a
  MyScript run, ask Josh first): delete a new line of the run → Apply → Save: the strokes it covered are textless.
  `check_transcript` on that page: "(N left out as Not text)" and no PARTLY TRANSCRIBED for them
- Relink (v3.21.0), on a **copy** of the data folder with its own profile. Each page sent is one MyScript request:
  ask Josh before any. Library → a JPI Dotted page from before Aug 2026 (P42–P187) → the header shows **Relink…**;
  a page transcribed since does not. Relink… asks before sending ("one MyScript request"). Send → the counts (matched,
  to confirm, no ink, ink left over, tasks unchanged) and the rows: stored text left, MyScript's reading grey, amber
  words with **Use**. Click Use on one → the stored text shows the new word; Undo puts it back. A confirm row → Don't
  link. A leftover row → Not text. Save links → Ink + text: hovering a line lights its ink; the header's Relink… is
  gone. In the file: every line's id, text (but the fix), indent, `checked` and `marker` as before; `lastTranscribed`
  today; the leftover's strokes `"textless": true`; no stroke fewer. Close and reopen the dialog on another page, Cancel,
  reopen: no second request (the reply says it came from the cache). Open Library Edit on a page, then Relink… on it:
  refused ("open in a transcript editor"). Settings → Maintenance → Relink old transcripts…: the list per notebook
  (99 pages, 84 in JPI Dotted on 2026-11-19) and nothing sent until Run. Run on the copy → saved / to review / skipped,
  the queue newest first, Review opens the page's dialog; Stop finishes the page in hand. A line merged by hand
  shows its reading joined with ⏎ and links all its ink; a leftover row lists every stored line in page order under "Add to line" (none pulled to the top); adding one to a
  no-ink line shows "✓ ink added", its reading with Use on differing words, and hovering it lights that ink. On a relinked page the
  header's ⋯ → Relink again… asks first. `<userData>/relink-cache/`
  holds one file per page sent; the data folder gains nothing
- Relink's decorative filter and Relink selection (v3.21.0, same copy, ask Josh before each request). B3017/P125
  (underlines, a two-column table): Relink… → Send → above the table "N underlines … not sent" with **Mark them Not
  text** ticked; fewer garbage readings than before. Save links → in the file the underlines are `"textless": true`
  and `"lineId": null`. Relink again on it, untick the box, Save → the underlines have `lineId: null` and no
  `textless`. Editor: load P125, select strokes on P125 and another page → ⋯ → **Relink selection…** → refused
  ("one page at a time") in the log. Draw a stroke on P125 (unsaved), select some ink → refused ("save first").
  Undo it. On an old page (untrustworthy), select the left column of the table → right-click → Relink selection… →
  the dialog asks before sending "the N selected strokes" → Send → Save: the left column's lines light their ink in
  Ink + text; the right column's ink is unlinked. Select the right column → Relink selection… → rows for the left
  column read "not in this selection" → Save: both columns light their own ink; the left column's yBounds in the
  file unchanged. The selection stays after the save; the Editor shows no unsaved changes
- Tag types (v3.22.0), on a **copy** of the data folder with its own profile (`--user-data-dir`), no MyScript. Library
  → Manage tags: a **Type** column (project numbers Project, the four keywords Topic); the header sorts by type. A
  keyword's **Details** → Person → Display name `Tom`, aliases `Thomas, TB`, Company → Save: the chip turns violet and
  reads **Tom** everywhere (reader strip, grid tiles, filter row, tag page heading "Person", left panel, search
  results, Tasks project chips are unchanged); `pages/_tags.json` gains `"info": { "tom": { "type": "person", ... } }`
  with `pages` and `dismissed` as they were; no Unsaved marker. Back to Topic: the chip turns grey, the company goes.
  A project number's Details shows "Project · job" (or proposal, with **Became job**) and no type switch. Rename
  `tom` → `tom-b`: the details follow (the file has `tom-b`, no `tom`), Undo puts both back. Merge another person into
  it: its display name and aliases join its aliases (search finds it by the old name). Remove a person tag from its
  only page with the chip ×: Manage tags still lists it with 0 pages; Rename another tag onto that name asks to merge
  and the Undo bar says "Merged". Delete: the `info` entry goes; Undo brings it back. Library home → Group by
  Tag: **Projects, People, Topics**, each folds; a viewer who had "Keywords" folded before 3.22 opens with Topics
  folded. Reader strip: type `Rich` → **Add “rich” as Topic** (Enter) and **Add “Rich” as Person**; ↓ ↓ Enter on the
  Person row tags the page with a violet **Rich** chip. Ctrl K: `person:tom`, `person:thomas`, `topic:sketch`,
  `project:5444-006`, `type:person`, `is:job`, `is:proposal` each list the tagged pages (untranscribed too), with the
  tag(s) on top; `beam is:job` keeps only job pages; `Thomas` alone finds the Tom tag; `type:company` is searched as
  words. Make `_tags.json` read-only (or hold it open) and Save Details: an Activity Log error and the form back to
  the stored values. MCP `list_tags` shows `type` / `label`; `list_tags {type:"person"}` only people;
  `list_tags {tag:"Thomas"}` resolves to `tom` with its details
- Sketch lines (v3.24.0), on a **copy** of the data folder with its own profile (`--user-data-dir`), no MyScript, no
  print jobs. **Editor**: load 3017/124 (the copy's), select the floor plan → ⋯ → **Make sketch…**: the preview shows
  the plan, the page's tags are chips (click 6226-001: it joins the label), *Also draw with pen pressure* is off, and
  the line says where it goes ("under #16 …, one level deeper" on a linked page; "at the end" on an unlinked one).
  Make sketch → no Unsaved marker, Transcribe's untranscribed count drops by the plan's strokes, Save shows nothing for
  them; the file has a line `"kind": "sketch"` with `bounds`, `yBounds: null`, and the strokes' `lineId` = its id.
  Select ink on two pages → Make 2 sketches → one per page. Draw a new stroke, select it with saved ink → "Save
  first". Retry with *Also draw with pen pressure* → those strokes render with pressure (the stored `sketch: true`).
  **Library reader** (Ink + text): the sketch row shows a thumbnail cropped to the plan, SKETCH, the label, its stroke
  count and "in the 6226-001 block"; hover → its ink lights on the page (also on an unlinked page). ⋯ → Rename… (Enter)
  → the label changes everywhere; Add strokes… → drag a box around a stray mark → "Add 1"; Remove strokes… → the
  box's strokes unlinked (the file keeps them); **Print this sketch** → the Print dialog lists the sketch's ink as a
  selection item (look at its preview only; never Print… / Save PDF…); Remove sketch… → the prompt offers Not text (default) or Transcribe it
  again → Remove: the line goes, the strokes stay with `lineId: null` and `textless: true` (with the page also in the
  Editor: no Unsaved marker, Transcribe's count unchanged); again with Transcribe again → `lineId: null` only, and
  Transcribe's count grows by the sketch's strokes. **Mark sketch** (top left of the ink) → drag a box over a drawing that a text line
  swallowed → "N strokes … taken" and "14 strokes are in line #16 …": Leave in #16 / Take into sketch → Make sketch… → the
  dialog. (v3.29.0) The pick shows on the page: orange = into the sketch, blue = left in its line, the rest grey;
  the panel opens on the half away from the box. Ctrl-drag adds, Shift-drag takes away, click a stroke to take or drop
  it (the row reads "N strokes, 1 taken"), middle-drag pans. Take a line in the reader → the dialog starts with it
  taken; its preview is the page greyed with the pick orange plus a close-up, and Leave turns that ink blue. Editor:
  the toolbar shows 🖼 Make sketch… where Duplicate was (off with nothing selected); ⋯ lists Duplicate (Ctrl+D). Esc leaves box mode. **Library Edit**: the sketch row has a small thumbnail and an editable label; move and
  indent it; clear the label and save → "Sketch"; Delete → asks first, and the ink choice appears; save → its strokes
  Not text (default) or only unlinked (Transcribe again). Make sketch… on a selection that includes a text line's ink
  (Editor) → the dialog shows "N strokes are in line #N …" with Leave in #N (default) / Take into sketch; Make sketch with
  Leave writes only the other strokes. Mark strokes for deletion, select them with others → Make sketch leaves them out
  ("… marked for deletion are left out" in the log). Re-transcribe… a page whose file is unreadable (rename it away on the copy
  after loading) → "could not be read … Re-transcribe refused" in the log, its strokes keep their links.
  The Editor's **Edit transcript** dialog (Review → Edit… on that page): same row, merge / split off. Copy (the
  line's copy button) → `[sketch: Floor plan]`. **Re-transcribe…** that page (Transcribe the text with the plan
  deselected, Save): the sketch stays, under the new line above it, its ink still linked. **Search**: `has:sketch`
  → Sketches first; `has:sketch 6226-001`, `has:sketch person:isaiah` (after tagging isaiah on a page with a sketch
  in his block), `has:sketch weld`; a card opens the reader at the sketch line. The 6226-001 tag page → **Sketches**
  strip above Blocks. Claude: `get_transcript` → `#17 [sketch] Floor plan (412 strokes)`; `list_sketches {project:
  "6226-001"}`; `render_page {book: "3017", page: "124", line: 17}` crops to the plan; `edit_transcript` delete on it
  → refused, set_text → renamed. **Pressure ink**: the canvas header button reads "✏️ Pressure ink", the style popover
  "Pressure ink style", the save dialog's ✏️ tooltip says Pressure ink.
- Block scope and people (v3.23.0), on a **copy** of the data folder with its own profile (`--user-data-dir`), no
  MyScript. Manage tags → a person's Details: Display name `Rich`. A meeting page with "10:00 5444-006 Rich update" and
  tasks under it, and another line reading "rich mix": tag the page `rich` and `5444-006`. Reader strip → **Block
  scope** lists both with "1 block"; pick Rich → a faint violet bar beside the Rich update line and its children, none
  beside "rich mix"; pick it again → gone. A page tagged `rich` that never names Rich reads "whole page (name not written)
  page" and the bar covers every line. On a line under another heading → ⋯ → **Tag this block…** → Rich → the bar
  now covers that block too; `_tags.json` gains `"blocks": { "<page>": { "rich": { "add": ["<lineId>"] } } }` and
  `pages` / `info` are unchanged; no Unsaved marker. ⋯ on the Rich update line → **Not Rich's block** → its
  bar goes and `remove` holds its id. Tag this block… on a page without the tag → the tag is added in the same write
  (one `_tags.json` change). Type a new name in the dialog → "Add … as a person" → the page, the person and the root in
  one write. Library → the `rich` tag page: heading **Person**, **Open items** lists the open tasks in Rich's blocks
  and any WAITING task naming Rich on any page; tick one → it closes (same toast and Undo as the Tasks view; the page's
  file changes one line). **Copy agenda** → paste: `- [[5444-006]]` with `\t- TODO …` / `\t- WAITING …` under it.
  **Blocks**: newest page first, root + children + page + days; click → the reader opens at that line. **Print…** →
  the usual Print dialog with the tag's pages (do not print to a printer from a test profile). **Mentioned, not
  tagged** lists pages naming "Rich" (not "rich") without the tag; nothing changes until **Tag page**, which adds the
  tag to that page only. Tasks → Group by **Person**: a Rich group (its heading opens the Rich page), "No person" last;
  a task in two people's blocks shows under both; `person:rich` and `person:Rich` in the find box keep Rich's tasks.
  Manage tags: rename `rich` → `richard`: `blocks` entries move (file), Undo moves them back; delete: they go. On a
  page with a correction, remove the tag with its chip ×: the page's `blocks` entry for it goes in the same write, and
  Manage tags shows Undo ("Removed … and its block corrections"), which brings both back. MCP
  `list_tasks {person:"Rich"}` lists the same tasks with `people`; `list_tasks {group_by:"person"}` groups them
- UX review v3.14.0, on a copy of the data folder at ~1586 px: in all three destinations the header has the same
  items and `scrollWidth <= innerWidth`. Editor: empty canvas shows only the three load buttons; load a day → the
  tool rows return, Undo · Clear · Delete · Transcribe · Save sit in the Editor's title row. Mark a deletion, go to
  the Library → the header shows Save only. Library tab from a tag page / Tasks / a notebook → the home. Tasks → the
  left tab is **Groups** and a click scrolls to that group; toggle DONE → **Open only** appears and restores TODO +
  WAITING. A project heading → its page: the left tab is **Tags** (the tag marked), the filter reads **Also tagged**
  without the tag itself, tiles don't repeat it. A notebook with many tags: one filter row, "+N tags ▾" lists the
  rest with a find box. Reader: crumb "P179 · P192" with a muted "130–131 of 131"; rotation is a ⟳ on hover.
  Timeline: the left tab is **Days** (no range fields). Settings: Pen first, Handwriting recognition folded once the
  keys are set, Rescan under Data folder.
- Navigation spine (v3.0 package C): the app opens on **Timeline** with Dates on the left (no heat grid there; it shows in the Editor's Dates tab). Header **Library | Timeline | Editor**; the left panel follows (Library → Contents · Transcripts, Timeline → Dates · Transcripts, Editor → Strokes · Transcripts · Pages · Dates) and the rail does too when collapsed. Library → open a page from **Contents** (● = transcribed; the open page is highlighted) → breadcrumb reads Library › notebook › P12–P13 → **Load into Editor**. Timeline: **Range ▾** presets and From/To, drag the strip's window (moves, keeps length), an edge (resizes), across the strip (new range); the Dates list's In view and the strip's red marker follow the scroll; a day's ⋯ → Load day loads exactly that day's stroke count, a card's ⋯ → Load sitting the card's count, **Load range into Editor** the summary's count; **Open page** lands on that page in the Library. Book filter **Only** one book → summary, strip, feed and Dates list all drop the others. Edit a transcript, then try to leave by the header (Timeline, Editor), the breadcrumb, View ▾ (Single, Strokes), another page in Contents and an ink click: each asks once; Cancel keeps you there with the edit, OK leaves and clears the Unsaved marker (the ink click lands on that day in the Timeline). With unsaved strokes, the Unsaved marker shows in all three and no route asks. View ▾ → Paper / Times; rotate a page. Settings → **Notebooks**: rename a notebook and change its capture volume (the destination folder updates). At 1280 and 1200 wide, `scrollWidth <= innerWidth` in all three destinations
- Page tags (v3.1.0), on a **copy** of the data folder (a separate Electron profile with `--user-data-dir` keeps the real settings untouched): open a page in the Library: the strip sits beside the spread (P12 | P13 picks the page) and folds to one bar above it when the reader is under 900 px. Type `be` → existing tags most-used first with counts and a Create row; `p2026-141` + Enter → `P2026-141` (teal); Backspace on an empty field removes the last chip; Esc closes the list, then leaves the field, and the reader doesn't react. No Unsaved marker; `pages/_tags.json` updates at once. JPI Dotted P115 offers 2327-018, P2026-113, P2026-112 with their lines: ✓ one, ✕ another; reload: both stay so. Change that page's transcript (or re-transcribe) to add a new number: it is offered, the dismissed one isn't. Tag a `390v2` page and `390/151b`: keys `390v2/N` and `390/151b`. A notebook grid shows tags under each tile (two, then +N), amber dots on pages with suggestions, hover **+ tag**. Select → tick one, shift-click another (range) → type a tag + Enter in the bar → all tagged; Remove a tag ▾ → removed; Select all; Done / Esc. Filter chips narrow the grid, Any / All, Clear. Home → Group by **Tag**: Projects, Keywords, dashed Untagged; sort chips change; reload remembers. A tag card → its grid (labels name the notebook) → breadcrumb Library → back in Tag grouping. **Suggestions (n)** → grouped by number; untick a page, **Tag all n** tags only the ticked; **Dismiss all**; Re-check transcripts. Ctrl K `p2026–141` → Tags group above Pages → Enter opens its grid. Library home → Manage tags (Library › Manage tags; a chip opens its pages; Tag / Pages / Notebooks headers sort, again reverses, reload remembers; after Merge / Rename / Delete / Reset a bar offers **Undo**, which puts `_tags.json` back as it was, and goes away at the next tag change): Rename (to an existing name asks to merge), Merge into…, Delete (asks; pages untouched), Reset dismissed. Corrupt `_tags.json` (e.g. `{ broken`): reload shows no tags and leaves the file; the next tag change replaces it (main console says so). Point the data folder at a missing path: the Library and Manage tags show the folder message and nothing is created. Load a tagged page into the Editor, select all, Volume ▾ → another volume, Save: the emptied page's tags move to the new page key. A 1,000-page root: Group by Tag, a 300-page grid and a filter click each well under a second; only on-screen thumbnails load
- Tag reading order and Library place (v3.2.0): launch → Library opens on its home (not the last page). Group by Tag → a tag on pages in two notebooks → open its first tile: the toolbar shows **Book | Tag** with Tag on, the crumb reads `Library › Tag: <tag> › 1–2 of N`, and → / ← walk only the tagged pages, notebook then page (crossing notebooks), ending on "End of tagged pages". **Book** keeps the page and walks its notebook (crumb back to `Library › <notebook> › P..`); ← off the tagged pages, then **Tag** lands on the next tagged page. Go to page to an untagged page switches to Book. Timeline → Library: same page and order. The `Tag: <tag>` crumb → back to the tag grid. A notebook grid with a filter chip on → open a tile: Tag on, crumb `<notebook> · <tag>`; crumb back → the filter is still on. A notebook grid with no filter, Recent pages, search or the Contents list → no toggle. Spread across two notebooks: each page header names its own notebook, the Contents list highlights only the open notebook's page. Library home → **Manage tags** (also gone from Settings).
- Library home + global search (v3.0 package E), on a copy of the data folder: Library (with no page open, or via the breadcrumb's Library) shows a card per notebook; spot-check one card's first–last written against the Timeline; Study Notes 3 has a **Vol 2** badge. Each sort chip reorders and is remembered after reload. Open a page, go back: **Recent pages** shows it. A card opens the notebook's page grid (date badges, ✓); from an open page the breadcrumb's notebook name does too. In Study Notes 1's grid: P127a, P151b, P151c, P152b in order; Go to page `151b`, `152` (→ P152b), `999` (red, stays). Scrolling the grid draws thumbnails as they come into view. **Ctrl K** from the Library, Timeline and Editor focuses the header field, also from a one-line field (Go to page, the Search tab's field); not in a textarea or with a transcript in edit mode. "Rich update" → Enter opens JPI Dotted P170 with that line's ink lit (Ink + text: the line is marked and in view); Esc clears. "obsolete" → P101 opens with nothing lit. Shift+Enter on a page result loads it into the Editor. "Oct 14" → the Day result → Timeline on that day, Dates selected. "Study Notes 3" → the Notebook result first → its grid; "B390" → Study Notes 1. Edit a transcript, then pick another page's result, Shift+Enter and a Day: each asks once; Cancel stays. Ctrl+F in the Editor still focuses the canvas find; Ctrl+Shift+F opens the Search tab. **Search tab** (v4.1.0): the dropdown's last row reads "List these N pages" / "See all N pages in the panel"; it and Ctrl+Enter open the left panel's Search tab (beside Days / Contents) with the query, field focused, "N pages · best match first", every page listed; a card opens the page in the reader with the line lit and is outlined while open; Open in Editor loads it ("✓ On canvas" after); Close removes the tab and the panel shows its heading again. The Editor's Transcripts tab has no Review / Search switch; its link opens the Search tab. The contents list highlights both pages of a spread. At 1280 and 1200, `scrollWidth <= innerWidth` on the home, a grid and with results open, panel expanded and collapsed
- Transcript copy: Library → a transcribed page → Transcript (or Ink + text). The toolbar says **Copy all** and copies the whole transcript as before. Hover a top- or second-level line: a copy icon appears after its text; it copies that line and everything nested under it, pasting into LogSeq as a top-level bullet with its children. Third-level lines have no icon
- Page reader (v3.0 package D): Library → Contents → JPI Ruled P26: crumb "P26–P27 of 13"; + / − / Fit in the pane toolbar change **both** pages; ↻ on one page's corner turns only that page and hover times still hit its ink (↺ back). ← / → turn (two pages in a spread, one in Single); nothing with Alt/Shift held, typing in Go to page, or with a transcript open for editing. Go to page: 29, 999 (field turns red, stays), `151b` and `152` (→ P152b) in Study Notes 1, a page in Study Notes 3 (volume). P27's header shows "Feb 5 – Jun 25, 2026" and two chips: hover one → only that day's ink is black; click → Timeline on that day with Dates selected (collapse the panel first: it stays collapsed). View ▾ → Ink + text: single = ink left, text right; spread = text under each page; JPI Dotted P170 (Oct 2026): hovering a line lights its ink; P101 (Jun 2026): a note and no linking. Edit a transcript, then Go to page, header Timeline, a page's Load into Editor icon, a ribbon chip and the breadcrumb Library: each asks once; Cancel keeps the edit, OK leaves. A page with no transcript: without MyScript keys it says where to add them; with keys, Transcribe in Editor loads the page there. At 1200 nothing clips (the old per-page toolbar cut off Load into Editor) and `scrollWidth <= innerWidth` panel expanded and collapsed
- Left panel (v3.0 package B): collapse with the chevron, `[` and Ctrl L; the header search's "See all" row / Ctrl+Enter and canvas Ctrl+Shift+F each expand it on the Search tab (its input focused); a Library ink click leaves it collapsed; `[` typed in an input does not collapse it; state survives reload; in the Editor at 1280 and 1200 wide, `document.documentElement.scrollWidth <= innerWidth` with the panel expanded and collapsed
- Selected strokes in the print list, on a scratch data folder with its own profile: never click Print… or Save PDF…
  from a test process (an OS print dialog stalled Josh's other Electron apps). Load a day into the Editor (or import
  from the pen without saving), nothing selected: header **Print** opens the Print list with no Selected strokes
  section. Drag-select part of two pages, header **Print**: the list gains "… — P5 · N selected strokes" rows, the
  left panel's first section shows Selected strokes with two `P5 · N` chips lit; header Print again adds nothing.
  Click a chip: its row goes; click again: back at the end. Add a whole page from a notebook beside it: both print,
  the selection on its full paper. Transcript: the hint "Selected strokes print as ink only" shows and the preview
  still has their ink. Open Print from the Library: no Selected strokes section, the list keeps the items. To look at
  the output, render the job's HTML with `printToPDF` from a scratch Electron script instead of the dialog's buttons
- Project print (v5.1.0), same rules (scratch data from `scripts/make-demo-data.mjs`, own profile, never Print… / Save
  PDF…). Open a project tag's page (a number on pages that also carry another project) → **Print…**: the list reads
  "… · P35 · 2206-017 blocks" rows, oldest page first, and a **Project blocks** row shows Ink | Text | Whole pages.
  Ink: each page's heading (name, days that ink was written), then only the project's ink stacked in bands, one per
  block with a dotted rule between, about life size and the same size on every page; a block written at the bottom
  of a page prints right under its heading; pages follow each other down the sheet and a band is never split unless
  taller than a sheet; a turned page's bands read upright; an untrusted page prints as one whole band with its note;
  no Ink size / ruling rows (Line width stays). Text: each block's lines, indent kept, task boxes ticked / empty, a
  sketch drawn in place as its ink (with its label when it has one), blocks separated by a dotted rule. Whole pages: the usual Print row returns and whole pages print. Close and reopen: the choice is
  kept. Add a whole page from the notebook picker beside the project items: it prints by the usual Print choice. A
  hand-removed root on the tag page (Blocks) is left out of the print; a hand-added one is in. A person or topic tag's
  Print… still prints whole pages
- Print preview and line width (v3.9.0), same rules (scratch data, own profile, never Print… / Save PDF…), and run the
  **production build** (`npm run build`, then `electron .`) at least once so pdf.js's worker is checked from `file://`.
  Header **Print** → add pages from two notebooks: the Preview column shows sheet 1 within a second or two, ‹ › and
  Page Up / Down step through "Sheet n of N", and the caption names the paper and orientation. Drag the Line width
  slider: the readout follows, "Rendering…" shows and the sheet redraws heavier; Reset returns to 0.50 mm. With a page
  that has Pressure ink, Thick and thin appears below it: Fine redraws only that ink, and is kept for the next print. Layout → 2 per
  sheet: the caption turns landscape and the sheet count drops. Enlarge → the preview fills the dialog; Back to options.
  Page Down while the slider has focus moves the slider, not the sheet. A list with selected strokes shows its preview too
- Set time… (v3.6.0), on a scratch data folder with its own profile (`--user-data-dir`): load a page into the Editor, select some strokes → **🕒 Set time…**: earliest / latest match the strokes; nudges and the date / time fields update the shift and the page's days; Apply is off at no change; set the time so one stroke lands on an unselected stroke's millisecond → red message and +1 ms. Apply → Unsaved + page asterisks; Save → the dialog shows "🕒 n retimed" (not additions); the file has the same stroke count at the new times and `pages/_retimed.json` lists each pen id. Shift back and save → original ids, the page's entries gone. Delete a retimed stroke before saving → the stored copy goes. Retime, then Volume ▾ → 2, Save → the stroke exists once, in volume 2, at the new time. With a pen: import pen memory holding retimed strokes → "Skipped n stroke(s) already saved at a changed time", no duplicates
- Editor tags (v3.19.0), on a scratch data folder with its own profile (`--user-data-dir`): an empty canvas has 🏷 Tags off ("Load a page onto the canvas to tag it"). Pages tab: no card has a tag row until its page is imported, then that card has one; an untagged page with project numbers in its transcript offers them, ✓ writes `pages/_tags.json` at once, no Unsaved marker. Import two pages: 🏷 Tags shows the distinct tag count and stays visible at a narrow window (it is outside the scrolling strip); the popover lists both pages (B/P labels) with focus in the first field. Untick one page in the page selector, or select strokes on one page: the popover lists only that page ("Selected pages"). Hover a page chip: its tags in the tooltip. With strokes selected, focus a chip's ✕ in the popover and press Delete / Backspace: no strokes are marked for deletion. Type a new tag + Enter: written at once, and the Pages tab card shows it. Escape closes the tag list, a second Escape closes the popover, and the selection stays. Focus a tag field (list open) and click the canvas: the list closes and the field loses focus
- Claude's transcript edits (v3.18.0), on a scratch copy of two pages with its own profile (`--user-data-dir`,
  `--remote-debugging-port`): set the data folder and tick Settings → Data folder → Allow Claude to edit transcripts →
  `<profile>/mcp-endpoint.json` appears (and nowhere in the real profile). Open a page in the reader. Run
  `node mcp/drive.mjs edit_transcript '{…}'` with `SMARTPEN_DATA_ROOT` = the scratch folder, `SMARTPEN_MCP_WRITES=1`,
  `SMARTPEN_APP_ENDPOINT` = that file: the dry run lists the marked result and the file's hash is unchanged; apply
  with its revision → toast, the reader's text changes without a Rescan, the header search finds the new text; the same
  apply again → "changed since the dry run". Open Edit on the page (change nothing) → the dry run is refused; Cancel →
  it works. `undo_transcript_edit` → the page as before except `lastUpdated`; again → "No Claude edit to undo". Quit →
  the endpoint file is gone.
- Pen connection/disconnection flows
- Offline sync from pen memory
- Settings layout: Notebooks folds (chevron) and reopens the way it was left after a reload; Tags → **Manage Tags**
  opens the tag table in its own dialog (the dropdown closes; Esc cancels a rename first, then closes). Pen memory
  has no Settings section: with the pen connected, click the dot or the pen's name in the header chip → Manage Pen
  Memory; disconnected or authorizing, the chip's name is not a button
- Real-time stroke capture
- Selection (box, individual, keyboard shortcuts)
- Duplication and dragging strokes
- Page creation from duplicates
- Transcription with MyScript
- Save to data folder (file timestamps update; the Library, its thumbnails, search and the Timeline show the saved
  ink without a Rescan, and a brand-new page appears in the Library)
- Re-open a saved page from the Pages tab (Open in Editor greys out while
  that page is loaded, re-enables after Clear)
- Clear the canvas, then import a page with **fewer** strokes than were cleared —
  pages must lay out side by side without needing Reset Layout
- Edit transcript via the page-card editor; reload to confirm persistence
- Canvas text view: import a transcribed page → **📝 Show Text** → per-page **📋 Copy**
  button appears in the page's top-right corner and the header shows **📋 Copy
  Transcript**; paste into LogSeq and confirm hierarchy + TODO/DONE survive.
  With two pages shown, confirm each page's button copies just that page and the
  header button copies both under labelled parent bullets; pan/zoom and confirm
  the buttons track their pages
- Send to LogSeq: select strokes → Send to LogSeq → asset appears under
  `<graph>/assets/storages/logseq-plugin-jpi-tools/`; export a second, different
  selection on the same page and confirm both stroke sets are present (additive);
  re-export the same selection and confirm it adds nothing; confirm no transcript
  text in the asset
- Sketch strokes: draw something with varying pressure → select it → **✏️ Mark as
  Sketch** → confirm the line tapers with pressure and that a hard jab widens
  gradually rather than bulging. Save, Clear, re-import → taper survives the
  round-trip. Unticking **Pressure ink** returns it to a uniform line. Settings → **Sketch
  Style**: presets and each slider update the live preview *and* the canvas
  immediately; check a page saved before this feature renders at one flat width
  rather than a hairline. Confirm the same taper appears in the Library and in an
  SVG export, and that a duplicated (pasted) sketch stroke keeps it
- Sketch flag reported as a change: save a page, then mark one of its strokes as a
  sketch **without** drawing anything new — the page label gains its `*`, and Save
  lists the page with "✏️ 1 restyled" (not `+1 strokes`) and a "Restyling" total.
  Save, reopen the dialog → the page is gone from the list. Untick Pressure ink and repeat.
  Marking a *freshly drawn* stroke must still read as `+1 strokes` only
- Point snapping (a pen tap: one real dot + an origin dot, which Delete refuses): select the stroke → **📍 Edit
  Points** → **Snap all** (or click the `0.00, 0.00` row → **📍 Snap selected**). The line to the corner disappears, the tap stays a dot, the page
  label gains its `*` and Save lists "✎ 1 edited". Save, Clear, re-import → still fixed, page bounds no longer start at 0.
- Point editing (the stray-origin-dot fix): find a stroke with a line shooting off
  to the page's top-left corner, select it → **📍 Edit Points** → point handles
  appear, the offending dot amber. The panel lists it with its coordinates
  (`0.00, 0.00`); click the row to centre the view on it, then the quieter **Delete**
  beside Snap selected (or **Delete** beside Snap all, for every suspect point). The line to the corner disappears
  and the page border shrinks to the real content. Confirm the rest of the stroke
  is intact and, if it was a sketch, still tapers. Then: the page label gains its
  `*`; Save lists the page with "✎ 1 edited" and an amber **Editing** total plus
  the rewrite warning; save, Clear, re-import → the point is still gone and the
  stroke kept its transcript line. Reopen the save dialog → the page is gone from
  the list. Also check a box-drag selects several handles, Del deletes them, Esc
  clears the point selection and a second Esc leaves the mode, and that trying to
  delete all but one point of a stroke is refused with a message rather than
  leaving an invisible stroke
- Volumes — **live capture, definition and reassignment verified 2026-08-07;
  offline import still outstanding.** Settings → **Notebook Volumes** → *Start
  Volume 2* on the duplicated book. Write with the pen: the ink must stay in one
  page group through pen-up (two borders, or ink that jumps on pen-up, means the
  live-preview remap regressed), and the page saves to `pages/B388v2/`, leaving
  `pages/B388/` untouched. Switch back to Volume 1 and confirm new strokes go
  there. Then the move path: select strokes → **Volume ▾** → pick the other
  volume; the save dialog lists the *source* page marked **required** with its
  checkbox disabled, and a "Moving: →N strokes" tile. Save, Clear, re-import both
  volumes — the stroke must appear in **exactly one**. Select every stroke on a
  transcribed page and move it: the transcript follows and the emptied source
  file disappears from the Pages tab and the Library. **Still to test:** offline import from pen
  memory — a multi-book batch imports completely, strokes land in the active
  volume, and reassignment works on *imported* strokes (the case with a copy
  already on disk, so the `movedFrom` deletion has to fire). A batch spanning two
  physical volumes will mis-file half of it; that's expected, and reassignment is
  the remedy
- **Load by date** (v2.8; from the Timeline since v3.10.0, when Dates left the Editor): on the Timeline the
  range defaults to the most recent capture day. Pick a range that includes a page
  written across two days → **Load range into Editor**: the Editor opens on the **Strokes** tab, only that
  range's ink draws in black, the rest of each
  page draws grey, and the canvas lays pages out one row per day with the date
  in each page label. Confirm the grey ink cannot be selected (Select all,
  box-select), is not counted by the stroke count, and that Save reports nothing
  pending for a page you haven't edited. Click **Order: Book** on the bar below the canvas and
  confirm the layout returns to book order (**Date** brings it back). Unload one of those pages from the
  page filter → its grey ink goes with it. Clear → all grey ink goes. Then save
  a page, return to the Timeline, and confirm the new day is in the Dates day list without a
  restart. Finally transcribe while a partial page is loaded and confirm the
  warning about covering the loaded strokes only
- **Copy from Review** (v3.10.0): load a page with a drawn ☐ task under a heading, Transcribe. In Transcripts →
  Review the card is open and shows the lines (☐ read as a task box, not text). Hover the heading → its copy
  button pastes into LogSeq as the heading with `- TODO …` under it; the card's header copy button pastes the
  whole run. The text view's 📋 Copy on the canvas gives the same `TODO`. Nothing is written to disk until Save
- **Today and page sort** (v3.10.0): with a page saved today, launch → the Timeline opens on today; with nothing
  saved today it opens on the last day with ink, and **Today** shows today ("No ink in …"). Leave the default range,
  save a page written today → the feed moves to today; pick a range first → it stays. In the Library open a notebook:
  pages run most recently written first; **Page ↑** / **Page ↓** reorder by number (P151b after P151) and the choice
  is kept after a restart; opening a page still turns through it in page order
- **Timeline feed** (v2.9; since package C **Whole page** and **Load sitting into Editor** are in each card's ⋯, the order toggle is in View ▾, and in the Timeline the books filter is in the feed head only): **Timeline**. The feed shows the Dates
  range, newest day on top, a card per sitting with its start time on the rail
  and "N min later" between cards (within a day the cards run oldest to
  newest, whichever way the days are ordered). A meeting that turned a page is ONE card
  with a strip per page. Pick 30 days (Range ▾ or the Dates tab) and scroll: the day
  heading pins, "In view" in the Dates list and the strip's red marker follow, days
  load ("Reading N pages…") as they approach and a fast fling past one shows its
  dashed placeholder. Keep scrolling past the last day: the next earlier days
  arrive without a jump and the Dates range's **From** moves back to match; at the
  first day with ink the footer says so. A part whose ink is at the top and
  bottom of a page (two ticks) shows two strips with a dashed cut. ⋯ → **Whole page**
  expands with the band tinted; ⋯ → **Show only this sitting** collapses. ⋯ → **Load sitting
  into Editor** brings only that sitting live (every page of it) and the rest grey, fitted
  and centred (try a page you once dragged), with no `*` on the page label.
  **Open page** lands in the Library on that page. **Newest first ⇄ Oldest first**
  flips days *and* cards (View ▾ in the Timeline). **All books ▾** (feed head): **Only**
  one book → it reads "1 of N books", tallies, grid, day list and feed
  all drop the others, and a range load brings in only that book; **All** restores
- Canvas pan/zoom/navigation
- Page positioning and scaling
- **Hover times** (v2.10): Library → open a page written on two or more
  days. Hover ink: that day's ink goes black, the rest grey, and a label just outside
  the top-right of that ink reads "Wed Sep 30, 2026 · 12:45–12:48 PM · Timeline ›";
  writing from 9 AM and 4 PM of one day is one group. Blank paper shows nothing.
  Drag to pan starting on ink: the page pans and nothing navigates. Click the ink:
  the Timeline opens on that day and the Dates range is that one day. View ▾ →
  **Times** turns hovering off, and it stays off after a restart.
- **Page rotation** (v2.10): use a copy of the data folder. On a Library page's
  corner control (its toolbar before v3.0 D), ↻ turns the page to Landscape ↻, ↺ twice to Landscape ↺; the page lays
  out landscape with its Neo paper turning with the ink, and `pages/_orientation.json`
  gains `"<book>/<page>": 90` (or 270) while the PageDoc is unchanged. Hover times
  still highlight and label the right ink on the turned page. The Timeline card's
  strip is a horizontal slice of the upright page. In the Editor the same page shows
  upright; box-select a word and only that word's strokes select; rotating from the
  canvas toolbar doesn't mark anything unsaved. Two fast clicks of ↻ end at 180°.
- **Settings → Notebooks** (the Books tab before v3.0): on a book with two volumes, give each an unrelated name
  and confirm both survive a reload and appear throughout the app; confirm the
  destination folder next to the volume picker tracks the selection; set a book
  to a volume with no pages and confirm the row appears and can be named
- **Canvas search** (v2.7): load several pages → type in the canvas panel's search (beside Select none) →
  results rank name matches above text matches; picking one pans to it. Hide a
  page with the Filter control, then find it — it must be revealed *and* centred.
  Switch to 📝 Text and confirm matches are highlighted amber on the page itself
  and track as you type. <kbd>Ctrl+F</kbd> focuses this; <kbd>Ctrl+Shift+F</kbd>
  opens the left panel's disk-wide search
- **Unload one page** (v2.7): hover a page chip in the Filter control → ✕.
  The page leaves, the rest re-lay out without needing Reset Layout, and the file
  is untouched on disk (re-import it to confirm). Then the case that matters:
  mark strokes on page A for deletion, unload page B, and confirm the *same*
  strokes on A are still the ones marked — save and check the right ones went.
  Unload a page holding unsaved work and confirm the warning lists it
- **Activity Log** (v2.7): Settings → 🩺 opens over the app; Esc and the backdrop
  close it; level filters disable when a level is empty; Copy puts the filtered
  entries on the clipboard oldest-first
- **Task boxes** (v3.3.0): transcribe a page with a drawn box and a ticked box → the Library transcript shows a TODO
  and a DONE box with no ☐ / ☑ in the text, and Copy all gives `- TODO …` / `- DONE …`. Re-transcribe it: no
  duplicate lines, a ticked state stays. On a COPY of an older data folder, Settings → Maintenance → Convert task
  boxes… lists every line (page, TODO / DONE, old → new) and writes nothing on Cancel; Convert writes them, the
  reader and search show the new text without Rescan, Ink + text hover behaves as before, and opening the action
  again finds nothing. With a Library transcript edit open, Convert is disabled. (Checked 2026-10-22 on a copy of the
  real folder: 53 lines on 23 pages, strokes and `lastTranscribed` untouched.)
- **Tasks** (v3.4.0): on a COPY of the data folder (after Convert task boxes…), the header's Tasks badge shows the
  open count and opens Library › Tasks; the Library home shows the Tasks card. Open / Waiting / Done / All counts add
  up; Group by Project tag / Date written / Notebook regroups. Tick a box: the row leaves Open, the badge drops, the
  toast says "Marked DONE · B… p.…" with Undo, and the PageDoc differs from before ONLY in that line's `checked` and
  `metadata.lastUpdated` (strokes byte-identical, `lastTranscribed` unchanged). ⋯ → Mark WAITING writes
  `"marker": "WAITING"`; Undo puts the previous state back; Mark TODO removes the key. The page link opens the
  reader in Ink + text with the line marked (and its ink lit on a trusted page). In the reader, the ☐ / ☑ / ◷ marker
  ticks and the ⋯ beside it sets WAITING; the Tasks view agrees without Rescan. Copy all gives `- WAITING …`. (Checked
  2026-10-22 on a copy of the real folder. The unsaved-draft refusal is unit-tested only: in today's UI a draft hides
  that page's read view, and leaving it for the Tasks view asks to discard, so the lock is a guard.)
- Unsaved-changes indicator + window-close prompt
- Pre-release (v3.0.0) checks: Settings → Data Folder → pick a different folder: the Library, search and Timeline
  show the new folder at once. Corrupt `localStorage['pagePositions']` / `['pageScales']` (e.g. `{x`) and reload: the
  app starts. In the Editor, type in the canvas search and press Ctrl+A / Backspace: only the field changes (no
  stroke selection, no deletion). With the transcript editor modal or the save dialog open, `[`, Ctrl K and ←/→ do
  nothing behind it. Clear canvas leaves no selection. There is no Pen menu; Help → About says smartpen-bridge.
  The main-process console shows no MyScript key or HMAC after a transcription
- Browser compatibility (Electron Chromium only; there is no web build)
