# Live pen window on the Timeline: spec

Status: **built, v4.14.0** (2026-12-15), and tried with the pen by Josh ("works great"), before D8 and D9. Where this spec and
the code differ, see "As built" at the end.
Mockup: [TIMELINE-LIVE-PEN-MOCKUP.html](TIMELINE-LIVE-PEN-MOCKUP.html), which runs the first version of the module on
made-up ink (it predates the Transcribe button, and shows the window at the top of today).

## Verdict

Feasible, and recommended as a **read-only window in today's section**, not as the Editor canvas embedded in the
Timeline. No storage change, no PageDoc change, no new way to save. The one part that can't be settled without the pen
is Bluetooth delay.

## The rule (Josh, 2026-12-15)

The window shows **only while a pen is connected and writing strokes dated today**.

| Moment | Window |
|---|---|
| Pen connected, nothing written | Hidden |
| First real dot of a stroke dated today | Appears at the end of today, after its cards |
| Pause between lines | Stays, reads "Paused" |
| 20 minutes idle (the feed's own sitting gap) | Goes |
| Pen disconnects | Goes at once |
| Stroke dated another day (pen clock reset) | Never shows; the Editor comes up as now |
| Midnight passes | Goes; the next stroke starts a new one under the new today |

Hiding loses nothing: unsaved ink stays on the canvas, and the header's "Unsaved: canvas ›" and Save canvas are already
visible from the Timeline.

## What the code did before

1. **The first dot takes you off the Timeline.** `processDot()` → `revealLiveInk()` → `showEditorForLiveInk()`. The
   window has to change this rule for the Timeline, or it would never be seen.
2. **The Editor doesn't draw live dots either.** `processDot()` calls `canvasRenderer.addDot()`, but `canvasRenderer` is
   always `null`. Its setter, `setCanvasRenderer()`, never had a caller in the git history (since `2e90e6d`) and was
   removed as dead code in `6b77921`. Ink shows at pen-up, when `addStroke()` runs. CLAUDE.md's note on "live canvas
   preview (`canvasRenderer.addDot`)" describes code that never runs.
3. **Unsaved ink isn't in the feed.** The Timeline reads the capture-date index, built from saved pages.

## Measured

Data folder, read-only, 442 pages, 450,157 strokes:

| | Median | 90 % | 99 % |
|---|---|---|---|
| Time between dots | 23 ms | 24 ms | 69 ms |
| Pen down to pen up | 312 ms | 553 ms | 1,664 ms |
| Pause between strokes | 104 ms | 767 ms | 8.6 s |
| Strokes on a page | 1,053 | 1,485 | 2,364 |

Drawing cost (mockup, "Measure", Josh's computer at 150 %, two runs, made-up strokes):

| Page | One dot, this window | One dot, repainting the page |
|---|---|---|
| 1,053 strokes | 0.007–0.012 ms | 24 ms |
| 1,485 strokes | 0.010–0.012 ms | 31–43 ms |
| 4,666 strokes (fullest page) | 0.009–0.011 ms | 102–124 ms |

So a dot must never cause a repaint or a Svelte store update. The SDK's dot filter also holds each dot until the next
one arrives, about 23 ms that can't be removed.

## Options

| | For | Against |
|---|---|---|
| **A. Card in today** (chosen) | Full-size ink in its place by date; saved ink shows grey around it; looks like the feed's other cards | Out of sight while you read another day (the pill covers that) |
| B. Floating window | Always in sight | Covers the feed; ink about 60 % of the size |
| C. Editor beside the Timeline | All the tools | Nearly halves the Timeline; `StrokeCanvas` (~1,720 lines) owns window-level keys and selection, so it would be live in two places |

## Behaviour (option A)

- **Ink:** the page's saved ink grey (the feed's context colour), this sitting's ink black, each dot as it arrives.
- **Following the pen:** holds still until the pen is 78 % down the window, then moves about half a window. It never
  moves during a stroke unless the pen has left it. The mockup's full page took 6 moves.
- **Page turn:** the window goes to the new page; chips under it list the sitting's pages.
- **Reading another day:** the feed never scrolls by itself. The one exception: a sitting that
  begins while today is the day in view scrolls to the window once, since it is below today's cards. A pill, "Writing on P42 · Show", appears while ink arrives.
- **Read-only for ink:** no selecting, deleting or flagging. Its buttons are **Transcribe** (below), **Whole page** and
  **Open in Editor**.
- **Filters:** it shows even when the notebook, type or tag filter would hide the page, so ink never seems lost.
- **After Save:** the sitting is on disk too. Its card is left out while the window shows all of it, and comes back when
  the window goes.
- Pen **import** still goes to the Editor. So does live ink written from the Library.

## Transcribe

One click sends the window's ink to MyScript, with decorative ink left out first. The result waits for Save, as the
Editor's does. The Timeline stays where it is.

```
 ● Writing · JPI Dotted · P42         34 strokes · 34 not saved
 ┌───────────────────────────────────────────────────────────┐
 │  (grey saved ink, black new ink)                          │
 └───────────────────────────────────────────────────────────┘
 [P41] [P42]       Transcribe   Whole page   Open in Editor

 after a run:
 12 lines, not saved · left out 2 underlines, 1 box     Review…   Save…
```

**What is sent**

1. The page shown, this sitting's black ink: all of it, including what has scrolled out of the window. Grey ink is never
   sent. Other pages of the sitting are sent from their own chip, one request each.
2. Minus strokes marked for deletion, linked strokes (`blockUuid`) and Not text strokes, the same as the Editor.
3. Minus decorative ink. `detectDecorativeIndices()` runs on copies turned upright (`rotateCanvasStrokes()`), over **all
   the page's canvas ink** not marked for deletion, not just the strokes to send: a 5-10 mm underline counts only with
   writing on it, and that writing may already be linked.
4. Nothing left (no new ink, or only an underline): no request, "Nothing new to transcribe". Don't reuse Relink's
   `holdBackDecorative()` as it stands: it sends everything when every stroke is decorative.

Decorative strokes are only left out of the run, as Deselect Decorative does in the Editor. They are not flagged Not
text and not deleted, so they stay unlinked, and a later Transcribe in the Editor with nothing selected would send them.

**Pressing it again before Save.** `setPageTranscription()` replaces the page's waiting result; it does not add to it.
Sending only the newer strokes would therefore throw away the first run's lines. So until Save, a press sends the
window's unlinked ink **plus** whatever the waiting run had sent (`transcribedStrokeIds`) that is still on the canvas,
unlinked and not marked for deletion. Step 3 then applies to the lot. After Save those strokes are linked, so the next
press sends only the new ones and the save appends their lines.

**When it asks or refuses**

| Case | What happens |
|---|---|
| Waiting result was edited by hand (`editorBaseIds` present) | `confirmAction()`: transcribing again replaces those edits. The question says to save first to keep them; after a save only the new ink is sent and its lines are added |
| Page is waiting to be re-transcribed (`isPageReset()`, or `replace` on the waiting result) | Refused: that save replaces the whole saved transcript, and the window holds only part of the page. Points to the Editor |
| Any transcription running (`isTranscribing`) | Disabled, here and in the header |
| No MyScript keys | Disabled, with the reason and a way to Settings |
| Pen is down | Works on finished strokes; the stroke in progress waits for the next press |
| You keep writing during the request | Fine: the strokes sent were fixed at the click; the new ones count as "not transcribed" |
| You turn the page during the request | The result goes to the page it was sent from; its chip shows it |
| Window goes during the request (pen disconnects) | The run finishes and the dialog opens; if it can't (see Review… below), the shared toast says so, with Review |
| MyScript fails | Plain message in the window, plus the existing banner; the ink and any earlier result stay |

**After a run.** The window shows the line count, what was left out (`describeDecorative()` wording) and two buttons.
**Review…** opens the Edit transcript dialog, below. **Save…** opens the header's Save dialog (`requestCanvasSave()`).
Transcribe never saves by itself.

**Review… is the Editor's own dialog**, opened over the Timeline. `transcription/ReviewEditorHost.svelte` already does
all of it: `open({ ...pageData, pageKey })` on the page's entry in `pageTranscriptions` loads the saved lines, merges the
new ones in and shows `TranscriptionEditorModal` with the handwriting beside it. **Apply** stages the lines
(`updatePageTranscriptionLines()`, which records `editorBaseIds`) and writes nothing; Save… then writes them. Don't copy
the host or the dialog.

- It opens by itself when the result arrives (D8), also when the window has gone meanwhile. Not with no lines, over
  another dialog or while you are typing in a field: then Review…, or the toast once the window has gone, opens it.
- **The host must not live inside the window.** The window goes when the pen disconnects, which would close the dialog
  and lose the edits. Mount it once where it outlasts the window, the feed's cards and a change of destination, and let
  the window's button and the toast both open it there.
- Writing while the dialog is open: the ink is kept as usual, nothing changes place, and it counts as "not transcribed".
- After Apply the window reads "12 lines, edited, not saved".

**Code.** One run, one place: `transcribeCanvas()` already does the rotation, request count, batch origin, errors and
`setPageTranscription()`. Give it an option to keep the left tab as it is (it now ends with
`setActiveTab('transcription')`) and have it return its outcome. The choice of strokes is a new pure function in
`lib/live-ink.js`, `liveTranscribePlan()`, returning `{ send, leftOut, stats, refusal, confirm }`.

## How it is built

Two stacked canvases the size of the page: finished ink on one, the stroke being written on the other. Following the pen
is a CSS transform, so it repaints nothing.

| Where | Change |
|---|---|
| `lib/live-ink.js` | Done: dots to drawing steps, painter, follow rule, routing, sitting, phase, pill. To add: `liveTranscribePlan()` |
| `stores/live-ink.js` (new) | Holds the tracker and the start times of strokes written this run; hands dots to the window by plain callback, never through a store |
| `lib/pen-sdk.js` | The dead `canvasRenderer.addDot()` call becomes the dot hand-off (after `applyActiveVolume()`, so volumes stay right); on disconnect, drop the stroke in progress |
| `stores/viewer.js` | `showEditorForLiveInk()` asks `liveInkRoute()`; import passes `source: 'import'` |
| `viewer/LiveInkWindow.svelte`, `LiveInkPill.svelte` (new) | The window and the pill |
| `FeedDay`, `FeedEmptyDay` | Host the window on today; leave out the covered card. State lives in the store, since the first save swaps one component for the other |
| `transcription/ReviewEditorHost.svelte` | Reused as it is, mounted once outside the window |
| `stores/canvas-transcribe.js` | Option to leave the left tab alone; return the outcome |
| Settings | "When the pen writes on the Timeline": show it here / switch to the Editor |

Steps, each shippable: **1** window drawing finished strokes (pen-up), with the routing change and setting; **2** live
dots, following, pill, page chips; **3** Transcribe. Later, not part of this build: live dots in the Editor too, from
the same hand-off.

## Risks

| Risk | Answer |
|---|---|
| Forgetting to save, with the Editor out of sight | The window says "not saved"; the header shows Unsaved and Save canvas |
| Window draws something other than what is kept | `live-ink-pen.test.js` runs the SDK's odd sequences through `pen-sdk.js` and the tracker and compares |
| A saved sitting drawn twice | `isCoveredByLive()`, tested against the feed's own `daySessions()` |
| Window is below today's cards, so out of sight at first | The feed goes to it once when a sitting begins with today in view; else the pill |
| Turned pages, notebooks wider than 66 units | The painter takes the page's turn; a page with no saved ink has an unknown width, so the frame must grow in steps. **Not covered by tests or mockup** |
| A second Transcribe loses the first run's lines | It re-sends the waiting run's ink too; tested through a save |
| Bluetooth delay or bursts | Unknown until the pen test below |

## Tests

Automated, 37 in two files: what the app does today (no ink in any store before pen-up; the first dot leaves the
Timeline), tracker against `pen-sdk.js`, one segment per dot on a 4,666-stroke page, follow rule, routing, midnight,
pen clock on another day, disconnect, the 20-minute end, and covered cards.

Step 3 added: what is sent (deleted, linked, Not text, grey ink and other pages left out); a short underline under
already linked writing; only decorative ink left; a task box kept; a turned page; transcribe, write more, transcribe, save
(every line once, every sent stroke linked, decorative ink unlinked); save, write more, transcribe, save (lines appended);
each row of the asks-or-refuses table; Review, edit, Apply, Save (the edit is on disk, saved lines not doubled); the dialog
and its edits survive a pen disconnect; the left tab and the Timeline unchanged after a run.

With the pen:

1. Timeline open, connect: no window. Write a word: it appears, and letters form as you write.
2. Note the delay between nib and screen. Compare each dot's arrival time with its own timestamp over a page; look for bursts.
3. Write down a full page: moves are few and never under a stroke.
4. Turn to another page and back; write on a volume-2 notebook and on a turned page.
5. Scroll to last week and write: the feed stays put, the pill shows and leads back.
6. Save mid-sitting: no second card. Write more: "N not saved" counts up.
7. Disconnect mid-stroke: the window goes, the header still says Unsaved, the saved card is there.
8. Write from the Library, and import from the pen: both go to the Editor.
9. Write three lines with an underline and a ☐, Transcribe: the underline is left out, the box becomes a TODO.
   Write two more lines, Transcribe again, Save: five lines, none twice.
10. Transcribe: the dialog opens by itself. Fix a word, turn the pen off with the dialog open, Apply, Save: the fix is in the page.

## Decisions

| | |
|---|---|
| D1 | Option A, the card in today (Josh, 2026-12-15) |
| D2 | Read-only for ink (Josh, 2026-12-15) |
| D3 | A Transcribe button that leaves decorative ink out before sending (Josh, 2026-12-15) |
| D4 | On by default, with the Settings choice to switch to the Editor as now (recommended; built so, not objected to) |
| D5 | Build through live dots, not pen-up only (recommended; same) |
| D6 | Transcribe covers the page shown, and waits for Save (proposed here) |
| D7 | Review… opens the Editor's Edit transcript dialog over the Timeline, before Save (Josh, 2026-12-15) |
| D8 | The dialog opens by itself when the window's transcription arrives (Josh, 2026-12-15, after trying the window with the pen) |
| D9 | The window is last in today, after the cards, so the day stays in time order (Josh, 2026-12-15). It was at the top; the mockup still shows it there |

## As built

- The save links only ink the run sent, and canvas ink takes its links after a save. This spec assumed both were already so.
- Pressing Transcribe again with no new ink sends nothing. Review… and Save… are disabled while the page is being transcribed.
- A new line with a saved line's words is told apart by where its ink is (`samePlaceTest`), not by the batch's millimetres.
- Not built: live dots in the Editor.
