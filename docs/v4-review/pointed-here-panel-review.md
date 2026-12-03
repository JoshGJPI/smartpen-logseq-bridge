# v4.8.0 "Pointed here" column: UI/UX review

Reviewed 2026-12-03, before commit, on the uncommitted worktree `timeline-refs-panel-f51973`. Checked in a built Electron instance with its own profile, reading the real data folder (browsing only, no writes), at 1586 × 937 CSS px, DPR 1.5. That is Josh's normal window. Range: Nov 4 – Dec 3 2026 (26 days, 90 pages). No screenshots of handwriting are committed.

## Checked and fine
- **Against the mockup:** two-column day, 300 px column with a 22 px gap, blue uppercase heading with the note count, cards with a blue left edge, ago/day and page on the top row, block with head / ref / children indents, marked date words, TagChip type colours, "Sometime this week" and "Written later" groups, and the empty-day line. All match `docs/TIMELINE-REFS-PANEL-MOCKUP.html`.
- **Sticky:** the column's box stays beside its day while the day scrolls, and hands over cleanly at the next day (Nov 7 → Nov 6 → Nov 5). The day heading spans only the feed column, so the two never overlap.
- **Real states seen:**
  - "Written later" on Nov 17: a page-date line "11/17/26" written on Nov 18.
  - Week refs: "install next week" (written Nov 5) is listed on Nov 10–14.
  - Several refs on one day: Nov 6 has 3 cards in 2 groups and stays well inside the viewport.
  - A ref from an untrusted page (JPI Dotted P179, "2 dates not marked" in the reader) shows normally from scan text.
  - Empty days show the dashed "Nothing written on other days points at …" line.
- **Interaction:** clicking a card opens its page in the Library with the line highlighted. Back returns to the Timeline at the same day, which is the existing day / sitting granularity of `timelinePlace`.
- **Vocabulary:** `pageLabel()` is used in text and tooltips, and `pageKeyLabel()` only in `title`.
- **Code hygiene:** no page reads (rows come from scan records only) and no scroll handlers (sticky is pure CSS). `pxPerUnit` subtracts the column. `PointedHerePanel` is 179 lines; FeedDay went from 365 to 323 by moving its states into FeedDayStatus.

## Fixed
1. **The column never appeared on Josh's own window.** With the Days list open the Timeline pane is 1059 px, below `PANEL_MIN_PANE` 1100, so the switch showed on (blue) and nothing changed. Lowered it to 1000 (TimelineFeed.svelte) and updated the mentions in CLAUDE.MD, CHANGELOG, ARCHITECTURE and TESTING. The cost: at 1000–1100 px the ink is about 15 % smaller than with the column off (feed share 1000 − 322 − 84 px).
   - **Applied (builder):** kept as made; the five places agree on 1000 px.

## Fixes to make (handed to the builder session)
2. **Toggle tooltip ignores state.** It says "Show, beside each day…" while on. It should read, by state:
   - off: Show…
   - on with room: Hide the column; each day lists them under its heading instead
   - on without room: On, but the column needs a wider pane (collapse the Days list or widen the window)…
   - **Applied:** `TimelineHead.svelte` `panelTitle` follows the three states (off: Show…; on: Hide the column of notes from other days…; on without room: says the pane is too narrow, to widen the window or close the Days list, or click to switch off).
3. **"On, but too narrow" looks like "shown".** Add a `th-noroom` class: white background and a dashed border while `aria-pressed` stays true.
   - **Applied:** as class `th-panel-narrow` (white background, dashed border); `aria-pressed` stays true.
4. **Task box state is invisible to screen readers.** It sits in `aria-label` / `title` on plain `<span>`s, and `aria-label` on a generic element is ignored. Add visually hidden text ("TODO" / "DONE" / "WAITING" / "CANCELLED") inside the card and keep `title` for the mouse.
   - **Applied:** the box is `aria-hidden` and keeps `title`; an `sr-only` span reads "TODO:", "DONE:" or "CANCELLED:". WAITING already has a visible "WAITING" label, which is read, so it gets no hidden copy.
5. **The panel header is a `div`.** Make it an `h3`, so it sits under the day's `h2` in the heading outline.
   - **Applied:** `h3.php-h`, its margin reset.
6. **Contrast.** `#8a8a96` (empty-day line on #f5f5f5, "+N more", cancelled lines on white) is about 3.2–3.4:1, below 4.5:1 for 12–13 px text. Use `#6b6b76`, as FeedDayStatus does.
   - **Applied:** every `#8a8a96` in `PointedHerePanel.svelte` is now `#6b6b76`.
7. **Clipped focus ring.** `.php-in` has `overflow-y: auto`, so `overflow-x` is clipped too, and the card's `outline-offset: 1px` ring is cut at the left and right. Use `outline-offset: -2px`.
   - **Applied:** `.ref:focus-visible` uses `outline-offset: -2px`.
8. **Empty line under a tag filter.** "Nothing written on other days points at Dec 1" is misleading while the Timeline tag filter is narrowing it. When `$timelineTagFilter.size` is non-zero, add "in the chosen tags' blocks" or similar.
   - **Applied:** under a tag filter it reads "Nothing in the filtered tags' blocks, written on other days, points at Dec 1."
   - **Superseded (Josh, 2026-12-03):** a day nothing points at now shows an empty column, no message.

After the fixes: `npm test` 167 files, 3016 tests passed; `npm run build` succeeded. Not re-checked in a running app.

## Left as they are, and why
- **Sticky `top: 62px` is a constant.** The heading measured 57 px plus a 12 px margin on every day. If it wraps in a narrow pane, the column just sits a little higher than the cards, with no overlap (different grid column). Measuring each heading would cost a ResizeObserver per day for a cosmetic offset.
- **Two refs from one block** (Nov 6: two lines under "13:45 5444-005 Construction site Visit") show as two cards with the same heading. Merging them is a design change; the inline pill also lists them separately.
- **A week ref repeats on every day of its week, weekends included.** This is the existing pill rule (DATE-REFS-SPEC); the column only lays it out.
- **Long single lines wrap in full** (`overflow-wrap: anywhere`, no clamp). Handwritten lines are short, and nothing in the range came near the column's height.
- **One complementary landmark per day** (`aside` with `aria-label`). Many landmarks on a long range, but each is labelled with its day and they sit inside their day's section. Acceptable.
- **No keyboard shortcut for the switch.** Not in the mockup; `SHORTCUT_GROUPS` is unchanged.
- **Focus order:** a day's feed controls, then its column. That reads as main content then aside.

## Not verified
- **Task boxes** (TODO / DONE / WAITING / CANCELLED) and the dashed "?" past-tense guess on real data: no such refs in Nov 4 – Dec 3. Unit-tested only.
- **The 1000 px threshold in the app:** the fallback to the pill and back on resize was not re-checked after the change (`npm test` and `npm run build` were not re-run either).
- **Performance at 1,000+ strokes while scrolling:** not profiled. By construction there is no scroll JS, and panel rows are computed per day from scan records.
