# Slice 4: the reader, focus mode and the pages panel

Branch `claude/field-book-reader-b335f8`, from slice 1 (`6660749`). Nothing is pushed or merged. No change to page files,
sidecars, saves, transcription, the pen or the MCP.

## What is new

### Focus mode (`F`, or Focus in the reader's toolbar)

The window holds only the two open pages, as large as fit with nothing to scroll, and one 48 px bar. Around them you can
add, with the bar's words or their keys:

| Key | Shows | Where |
|---|---|---|
| `P` (or `[`) | The other pages, as thumbnails by twos | Column at the left |
| `T` | The transcript of both pages | Column at the right |
| `I` | Details: dates, project, people, page actions, tags | Above the transcript |
| `1` | One page instead of two | |

- The pages shrink to make room; nothing covers them. A notebook that ends on a left page gets a blank right page.
- `Esc` does one thing a press: an open menu, dialog or box; then a marked line; then focus mode closes. `F` also closes it.
- The choice is remembered on this computer (`smartpen-focus-parts`). The app never starts in focus mode.
- It is the same reader, not a second one: the pages are not reloaded, so zoom, task ticks, line-to-ink hover, sketches, date
  marks, rotation and an open transcript edit carry over both ways.
- With unsaved edits: going in or out keeps the draft and asks nothing. Hiding the transcript, or the page being edited,
  and every page change ask first, as today.
- `Ctrl K` needs the header's search field, so it leaves focus mode and then searches. A message's Save… leaves it too.

### The pages panel

While a page or a notebook's page grid is open, the left panel lists that notebook's pages, newest first: first line, day,
project, open tasks and sketches. With none open, the Contents tree shows as before. It reads no page file. On a made-up
501-page notebook a page turn took about 50 ms with the panel showing and 45–75 ms in focus mode with thumbnails.

### The reader

- Page header: the page's first line as its title, then page number, day, project chip with its name, people.
- Transcript on ruled lines with the red margin line; the task box or line number stands in the margin.
- Ink lies on white paper. One page: text at the left, ink at the right, as in the mockup.

## What moved where

| Was | Now |
|---|---|
| Mark sketch, on the ink | The page header, so it can't cover the first words at 1200 px. In focus mode: Details |
| ‹ › strips over the ink | ‹ › in the toolbar. In focus mode: at the sides of the pages, off the paper |
| Show: Ink + text / Ink / Text in View ▾ | In the toolbar when the pane is 900 px or wider; else still in View ▾ |
| Go to page in the toolbar | Top of the pages panel. In the toolbar when the panel is folded or shows Search; in the bar in focus mode |
| Contents: transcribed ✓ | A check on each row, and the count at the top |
| Contents: ↻ to relink | "Relink" on the row, "N to relink" at the top |
| Contents: Relink all… for a notebook | Top of the panel |
| Contents: Relink all… for every notebook | The Contents tree (All notebooks in the notebook menu) |
| Contents: the other notebooks | The menu on the notebook's name, with each one's counts |
| Stroke count in the page header | Its tooltip, and each row's tooltip in the panel |
| Orange SKETCH badge | The word Sketch after the label |

## Files

New: `viewer/FocusControl`, `FocusBar`, `FocusPages`, `FocusSide`, `GoToPage`; `library-nav/PagesPanel`, `NotebookSwitcher`;
`lib/viewer/focus-mode.js`, `pages-panel.js`, `portal.js`; `stores/focus-mode.js`; tests `focus-mode`, `pages-panel`.
Removed: `viewer/PageTurnButtons`.

Touched outside the slice's list, owned by no other slice: `viewer/PageInk`, `ReaderInk`, `SketchMarkLayer`,
`transcription/TranscriptLines`, `SketchRow`, `lib/pane-toolbar.js`. The Timeline and the Relink review still use
`PageInk` / date marks as before; the Timeline was checked on screen.

`App.svelte`: one import, one class on `.app`, one branch for `[` / `Ctrl L`, a few CSS lines. `components/ui`, `TagChip` and `theme.css`
are unchanged.

## Requests for the other slices

1. **`lib/left-panel.js` / `LeftPanel`:** the panel's heading says "Contents" above the notebook's name. The mockup has only the
   name; "Pages" would also do.
2. **`App.svelte` grid:** the mockup's panel is 316 px; it is 450 px, and 380 px below 1400.
3. **`docs/ARCHITECTURE.md`** (not edited here): the reader tree still lists `PageTurnButtons`.

## Left as it was, and limits

- A notebook with no cached page image is drawn on a standard sheet, grown where ink runs past it, so a small notebook
  looks smaller than its real page would.
- A message (a tick's Undo, say) shows for a moment over the bottom of the desk, and so can lie on a page's foot.
- Outside focus mode, changing Spread / Single or Ink / Text with an open edit asks as it did before.

## Checked

The built app ran with the test profile `fb-reader` and the demo data, at 1440 and 1200 px, against the mockups: the reader (two
pages, one page), the pages panel, focus mode alone, with each addition and with all, one page, a page turned 90°, the last
page, untranscribed pages, Tag order, a tall and a short window, and a made-up 501-page notebook. By key and with a real edit:
every focus key, typing in Go to, an open menu, the `?` sheet, Mark sketch, a marked line, hover, a tick and its Undo, zoom,
Save, the unsaved question (kept and discarded), Back and Forward, `Ctrl K`, `Ctrl 2`. The Timeline still draws correctly.

`npm test`: 183 files, 3,279 tests pass. `npm run build` passes.

One reviewer read the whole diff. It found no way to lose a draft, and five real faults, all fixed: Esc was dead after turning a
page during Mark sketch; ink stayed grey when a key hid what was pointed at; `Ctrl Shift F` (an Editor key) closed focus mode for nothing;
a message's Save… could open its dialog behind focus mode; the panel lost the open row after turning pages in focus mode. Four were
re-checked in the app; the Save… one was not, since it needs a transcription run.

Not checked: real ink, printed page backgrounds (no Neo image was used), a pen connected, transcription and the Relink review's
results (no keys in the test profile).

## For Josh to try

1. Open a page you know, press `F`. Are the pages large enough to read across the desk?
2. Turn pages with `←` `→`. Then `P`, `T`, `I` and `1`, one at a time and together.
3. With the transcript showing, point at a line: its ink lights. Tick a task, then `Ctrl Z`.
4. Press `E`, change a word, then hide the transcript with the bar: it should ask. Keep editing, then Save.
5. Open a task's page link, press `F`, then `Esc` twice: the mark goes first, then focus mode.
6. In the pages panel: is the first line a good enough title for most pages? Is newest first the order you want?
7. Try it in a small notebook, and on a page you turned sideways.
