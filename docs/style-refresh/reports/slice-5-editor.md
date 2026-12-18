# Slice 5: Editor

Branch `claude/field-book-editor-7ceb75`, from `claude/field-book` (`2757451`). Spec: [FIELD-BOOK-SPEC.md](../FIELD-BOOK-SPEC.md),
"Slice 5". No change to drawing, mouse or repaint code, the PageDoc format, save, transcription, pen or MCP code.
In `StrokeCanvas.svelte` only the markup around the canvas and the styles changed.

## What changed

1. **The canvas gets the room.** With the window 900 px high:

   | Window | Canvas before | Canvas now |
   |---|---|---|
   | 1500 px wide | 1012 × 736 | 1446 × 775 |
   | 1200 px wide | 782 × 736 | 1146 × 775 |

2. **The left panel is closed by default in the Editor**, as a rail of three icons: On canvas, Transcripts, Pages. Click one to
   open it beside the rail; click it again, «, or `[` to close. Transcripts shows how many wait for review. Open or
   closed is remembered for the Editor alone, so the Library keeps its own setting. The dragged width still works.
3. **The same ink stays in view when the panel opens or closes** (`lib/canvas-keep-view.js`). If every sheet was in view, every
   sheet stays in view, smaller only when needed. If you were zoomed in, the size stays. Closing the panel puts back the view you had.
4. **One tool row above, one thin bar below**, edge to edge, with plain buttons instead of frames. On a narrow window the tools that are
   also in a menu hide first; Transcribe and Save always fit.
5. **The panel's lists are ruled rows.** On canvas groups pages by notebook and shows each page's first line as its title.
6. The shared toast sits above the canvas hint in the Editor, so it no longer covers the bottom bar.

## Where every action is

| Action | Was | Now |
|---|---|---|
| Select all, Select none, Close all pages | Select ▾ | Same. **Deselect decorative** is added there, for when its button is hidden |
| Find page on canvas (Ctrl F) | Top row | Same |
| Delete, Set time, Volume, Make sketch, Edit points, Decorative, More | Top row | Same, same order |
| Duplicate, Relink selection, Not text, Pressure ink | More, right-click | Same |
| Tags, rotate | Bar under the canvas | Top row, after More |
| Save copies, Delete copies, Discard copies | Top row, while there are copies | Same; shorter words when narrow |
| Undo, Redo, Transcribe, Save | Top row, right | Same |
| Zoom − and +, Fit | Bar under the canvas | Same |
| Reset view | Button, Layout | Click the percent, or Layout |
| Strokes / Text, Copy text | Bar under the canvas | Same |
| Ink roles, Pressure ink style | Bar under the canvas | Same |
| Page order (notebook / date) | Switch in the bar, Layout | Layout |
| Reset layout, Reset sizes | Layout | Same |
| Pages (show, hide, remove, close) | Bar under the canvas | Same, at the right; taller list |
| Export | Bar under the canvas | Same, at the far right |
| On canvas, Transcripts, Pages tabs | Tabs across the panel | The rail's icons |
| "Editor" title | Top row | Gone; the header says where you are |

Nothing was removed and no shortcut changed.

## Differences from the spec and the mockup

- The spec names the rail "On canvas, Transcripts, Review". In the app Transcripts *is* the review and the third tab is
  Pages, so the rail has On canvas, Transcripts, Pages.
- In the mockup the tool row runs above the rail. Here it starts to the right of it.

## Worth knowing

- At 1200 px **with the panel open**, the tool row has little room. With copies on the canvas or the find box open, Decorative (use Select),
  Delete (use More) and the rotate control hide. Rotate has no other place in the Editor: close the panel to get it back.
- **A finished Transcribe no longer shows the review by itself when the panel is closed.** The number on the Transcripts icon
  appears instead. Opening the panel for you would take room from the canvas. If you would rather have it open, it is one line
  in `stores/canvas-transcribe.js` (`revealLeftPanel('transcription')`), which this slice doesn't own.

## Found, not fixed

- **Page names on the canvas overlap** with many small sheets, and are very large on a single page, because their size
  follows the zoom. This is drawing code (`canvas-renderer.js`), and the most visible thing left in the Editor.
- **Load all…** fits the view after the first page only, so later sheets land out of view until you press Fit.
- Zoom stops at 25%, so a very large number of sheets can't all fit.
- `OrientationControl.svelte` belongs to the reader; its frame is overridden from `EditorPageTools.svelte`.

## Checked

`npm test`: 190 files, 3,353 tests pass (two new files). `npm run build` passes.

In the running app (dev server, own profile and invented pages), at 1500 and 1200 px, with 1, 19 and 40 pages:

- Clicks and box selection hit the right strokes with the panel closed, open and dragged wider. Opening and closing it
  marks nothing unsaved and closing gives back the same view.
- With 19 pages, at 1500 and 1200 px with the panel closed, and at 1200 px with it open: every tool, menu and popover in the table, the
  right-click menu, a turned page, and Ctrl A, D, F, Shift F, S, Z, Y, Esc and `?`. No console errors.
- Volume (shown at 1900 px) and its Undo. A real Save of a Pressure ink change into the invented folder: one stroke
  changed, none lost.
- Transcripts with two invented results, Edit…, Pages, the empty canvas, and the Library and Timeline beside the new panel.
- Open / closed kept after a reload, apart from the Library's.

## Not checked

- A real pen, and a real MyScript request.
- Your own notes, and more than 40 pages.
- Save copies as page, Relink selection and each export were opened or listed, not carried through.
- Drawing speed was not measured.

## For whoever merges

`src/lib/fold-to-fit.js` now counts margins and the gap beside the spacer; before, Save could run off the right edge. Only
the Editor's two bars use it. Fold priorities may be negative: 0 is the stroke count, below it the last tools to go.

## Check list for Josh

1. Open the Editor. Is the canvas big enough with the panel closed?
2. Load a dozen sheets and press Fit. Open and close the panel. Do the sheets stay put?
3. Zoom in on one sheet, open On canvas, and select a word. Does the box land where you drag it?
4. Drag the panel wider, go to the Library and come back. Is each as you left it?
5. Transcribe a page with the panel closed. Is the number on the Transcripts icon enough, or should the panel open?
6. Look for Export, Pages and Layout in the bottom bar. Are they where you expect them?
7. Write with the pen while the panel is closed, then open it.
