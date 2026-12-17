# Wave 1, combined test build

Branch `claude/field-book`: slices 1 to 4 merged, 2026-12-17. Not in `main`, not pushed, no version bump.

## Fixed while combining

- The Tasks strip gives its own column minimums to `lib/timeline-range.js`, which slice 2 had split into day and week ones.
- `Ctrl Shift F` leaves focus mode before it opens Search. It is listed under Everywhere in the `?` sheet.
- The left panel is 340 px beside reading (the Editor keeps 450 / 380) and says Pages while a notebook is open.

## Checked

All tests and the build. The built app with demo data at 1440 and 1200 px: Timeline (month, zoomed out by the wheel, points to
today), Tasks, a tick and its Undo, Library home, the reader, focus mode alone and with pages and transcript, Search from
focus mode, Ctrl 3 and Back from focus mode, the Editor when empty.

## Not checked

Real notes, a real pen (pen menu, live window, import), MyScript (transcribe, review, Relink results), printed page
backgrounds, a large data folder, printing.

## Later

- Editor and Library home layouts, tag pages, Settings in detail, dark theme (wave 2).
- `CLAUDE.md`, `ARCHITECTURE.md` and `CHANGELOG.md` still describe 4.14: update them before anything goes to `main`.
- Unused now: `isOverdue()`, `panelTab`, the panel form of `TaskGroupNav`.
