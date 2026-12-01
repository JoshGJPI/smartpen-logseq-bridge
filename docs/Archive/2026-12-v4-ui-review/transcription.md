# v4 UI/UX review: transcription, relink and sketch lines

Read-only review of the code at `6f41066` (v3.30.1), 2026-11-25. The app was not run. Scope: the Editor's
Transcripts tab (Review, Re-transcribe), the Edit Transcription dialog and its prompts, Relink (one page, selection,
bulk), sketch lines (Make sketch, Mark sketch, sketch rows, Remove sketch) and Convert task boxes.

## 1. Summary

- **Eleven ways to change a transcript, with no map between them.** Transcribe, Reset (two icons), Re-transcribe,
  Edit Structure, ✎ Edit, ✏️ (Pages tab), the Library's Edit, Relink…, Relink again…, Relink selection… and the bulk
  Relink each live in a different place. Nothing tells the user which one fits "the text is wrong" vs "the ink isn't
  lit" vs "start over" (TR-04).
- **One action has three names and three behaviours.** Reset / Reset transcript / Re-transcribe all call
  `resetPageTranscript()`, but only one of them offers Undo, and one also throws away the pending run (TR-03).
- **The same dialog's Confirm means two different things.** From Review, Confirm only stages the lines for the
  header's Save. From ✎ Edit or the Pages tab, it writes to disk at once. The dialog looks identical in both cases
  (TR-02).
- **A dead control in the Review list.** The per-page checkboxes and Select All are not read by any save path
  (TR-01).
- **The "Not text" idea has six phrasings.** Not text, never transcribe it · Transcribe it again next time · Leave
  out / Include in transcripts · Mark them Not text (otherwise left unlinked) · Leave unlinked · unlinked (the next
  Transcribe sends them). The two underlying states never change (TR-06). Sketches add "Delete" vs "Remove" and a
  prompt that says the ink is "unlinked" while the default is Not text (TR-07).
- **Closing can lose work without asking, and the rule differs per dialog.** In Edit Transcription, Escape asks but
  the header ✕ doesn't. In Relink, Escape, the backdrop and ✕ all drop a reviewed page's word fixes and typed new
  lines without asking (TR-05).
- **MyScript failures are only in the Activity Log, as raw HTTP text.** A batch keeps sending after a 401 or 429. The
  bulk Relink files every quota failure under "skipped". Nothing shows the 2,000/month budget being used, although
  three places quote it (TR-08).
- **The Relink review is accurate but dense.** One idea goes by three names ("given ink", "✓ ink added", "→ added to
  #N"). Leftover ink is one `<select>` holding 4 + N options plus a duplicate "+" button. Matched rows can't be refused
  (TR-09 to TR-11).

**Status of the earlier review** (`docs/TAGS-TASKS-UX-REVIEW.html`, Oct 2026), for items in this area:
- Fixed:
  - T1 / T2: merge and split now carry task state (`lib/editor-lines.js`).
  - T3: the Pages-tab save now goes through `SavedTranscriptEditor` → `buildEditedTranscript` (state kept from disk)
    and calls `refreshAfterSave`.
  - T6: Make task / Not a task are in ⋯, and Library Edit parses typed markers.
- Still open, not raised again here:
  - **T7**: the Edit Transcription dialog still shows no task state beside a line. `TranscriptEditorLine.svelte` has
    no `checked` / `marker` rendering, so a task can be edited without any hint that it is one.
  - **G4**: page tags in the dialog footer still save at once beside Cancel, with no "saved as you go" note
    (`TranscriptEditorFooter.svelte:25-27`).

## 2. Findings

Ranked by impact.

### TR-01 · Review checkboxes and Select All do nothing
**Severity:** bug · **Where:** `src/components/transcription/TranscriptionView.svelte:208-213`, `:232-237`;
`src/stores/transcription.js:15` (`selectedPagesForImport`)

Every Review card has a checkbox, and the header has Select All / Deselect All. `selectedPagesForImport` is written
by these controls and read only by them: `stores/canvas-save.js` saves the pages ticked in the Save dialog, which has
its own list. Unticking a card therefore suggests "don't save this one", but the card still saves. The name is a
v1 left-over ("import" into LogSeq).

**Fix:** remove the checkboxes, Select All and the store. If a per-run choice is wanted, the Save dialog already has
it. Otherwise give each card a **Discard run** action (see TR-13).

```
Before                                          After
┌ 2 Pages Transcribed        [Deselect All] ┐   ┌ 2 transcripts to review ───────────────┐
│ Use the main Save button in the header…   │   │ Save (header) writes them with the ink.│
├───────────────────────────────────────────┤   ├────────────────────────────────────────┤
│ ☑ JPI Dotted / P12    38 strokes ⧉ ⌄ ↺ ✕ │   │ JPI Dotted · p. 12   38 strokes   ⋯    │
│ ☐ JPI Dotted / P13    21 strokes ⧉ ⌄ ↺ ✕ │   │ JPI Dotted · p. 13   21 strokes   ⋯    │
└───────────────────────────────────────────┘   └────────────────────────────────────────┘
  ☐ looks like "skip P13"; P13 is saved anyway
```

### TR-02 · Edit Transcription's Confirm stages in one place and writes to disk in another
**Severity:** confusing · **Where:** `src/components/dialog/TranscriptEditorFooter.svelte:39-42`;
`TranscriptionView.svelte:128-157` (stages only, logs "use Save to persist changes");
`src/components/saved-pages/SavedTranscriptEditor.svelte:66-104` (writes at once)

It is one modal with one **Confirm** button.
- Opened from a Review card (Edit Structure), Confirm hands the lines back, and nothing reaches disk until the header
  Save.
- Opened from the Transcripts tab's ✎ Edit or the Pages tab's ✏️, Confirm writes the PageDoc straight away
  (`savePage`). In that path the ink choice is applied at once too.

Nothing in the dialog says which case is open. A user who learns "Confirm, then Save" will think a saved-page edit is
still pending. One who learns "Confirm saves" will close the Editor with a staged Review edit still unsaved.

**Fix:** give the dialog a `writesNow` prop. Label the button **Save transcript** when it writes, and **Apply** when
it stages. Put a one-line footer note in the staging case ("Applied to the review. The header's Save writes it.").
Use the same title in both cases.

```
Before (both cases)                         After
┌ Edit Transcription — B388/P12 ─────────┐   staging (from Review)
│ …                                       │   │ Applied to this review; Save in the header writes it. │
│ #tags…          [Cancel]  [Confirm]     │   │                         [Cancel]  [Apply]             │
└─────────────────────────────────────────┘
                                            saved page (✎ Edit / Pages tab)
                                            │ Writes to the page now.  [Cancel]  [Save transcript]  │
```

### TR-03 · Reset / Reset transcript / Re-transcribe: one action, three names, three behaviours
**Severity:** inconsistent · **Where:**
- Review card ↺: `TranscriptionView.svelte:271-280` (title "removes block associations from strokes"), `:171-180`
  (also drops the pending run, no Undo)
- Pages tab: `src/components/saved-pages/PageCard.svelte:228-231` ("↺ Reset", no Undo)
- Transcripts tab: `src/components/transcription/RetranscribePages.svelte:88-95` ("↺ Re-transcribe", with Undo)

All three call `resetPageTranscript()`, but:
- Only the Transcripts-tab row offers **Undo**.
- The Review card's ↺ also silently clears the run being reviewed, and sits beside a ✕ ("Remove this transcription
  (keeps block associations on strokes)") that looks almost the same.
- "Block associations" is LogSeq-era wording that appears nowhere else in v3.

**Fix:** call it **Re-transcribe** everywhere, with one tooltip: "Unlink this page's ink so Transcribe reads it
again. Saving the new run replaces the saved transcript; task states carry over where the text matches." Offer Undo
everywhere: put the Re-transcribe state on the Transcripts-tab row the reset creates, or show a toast with Undo.
On a Review card, move it into the card's ⋯ menu and ask first when it would discard the run.

```
Before                                   After (one card ⋯, same words as the Transcripts tab)
P12  38 strokes  ⧉  ⌄  ↺  ✕              P12  38 strokes                    ⧉  ⋯
        ↺ "Reset transcript — removes          ├ Edit…
           block associations…"                ├ Re-transcribe (replaces the saved text)…
        ✕ "Remove this transcription           ├ Discard this run
           (keeps block associations…)"        └ Copy as LogSeq markdown
Pages tab: "↺ Reset"   Transcripts tab: "↺ Re-transcribe" + Undo   → all "Re-transcribe", all with Undo
```

### TR-04 · Eleven transcript-changing entry points and no guidance on which to use
**Severity:** confusing · **Where:**
- Editor: `src/components/header/ActionBar.svelte:128` (Transcribe), `TranscriptionView.svelte:340` (Edit
  Structure), `RetranscribePages.svelte:87,95` (✎ Edit, ↺ Re-transcribe), `PageCard.svelte:231` (↺ Reset, plus ✏️)
- Library: `src/components/viewer/TranscriptPane.svelte:251` (Edit), `src/components/viewer/PageHeader.svelte:89,94`
  (Relink…, ⋯ Relink again…)
- Canvas: `src/components/canvas/SelectionTranscriptMenu.svelte:125` (Relink selection…)
- Settings: `MaintenanceSettings.svelte:59` (Relink old transcripts…)

What the actions do, set side by side:

| Want to… | Today's tool | Where |
|---|---|---|
| Fix words, indent, merge / split, delete lines | Library **Edit** (inline: text and indent only), or the **Edit Transcription** dialog | Library reader; Editor Review card, Transcripts tab, Pages tab |
| Make lines light their ink, keeping text | **Relink…** / **Relink again…** / **Relink selection…** | Library page header; Editor canvas ⋯ |
| Throw the text away and read the ink again | **Re-transcribe** / **Reset** | Editor only |
| Read new ink | **Transcribe** | Editor only |

Three things make this hard:
- The two editors have different powers (merge and split are only in the dialog), and you reach the dialog from the
  Editor, not from the reader you are looking at.
- Re-transcribe isn't offered in the Library, but Relink is.
- Relink again… is buried in a ⋯ menu that holds only that one item.

**Fix:** keep every action, and give each page one **Transcript ⋯** menu with the same items and order in the reader
and on the Editor's page cards. Each item gets a short "when to use" subtitle. Items an area can't do in place hand
off: from the Library, Re-transcribe opens the page in the Editor with the reset already applied. Library Edit stays
the quick inline path, and a "More editing…" item opens the full dialog on the same page.

```
Before (reader)                           After (reader, and the same menu on Editor cards)
[Edit]  [Relink…]  ⋯ ─ Relink again…      [Edit]  Transcript ⋯
                                                  ├ Edit lines…           merge, split, delete, move
                                                  ├ Relink…               keep the text, find each line's ink
                                                  ├ Re-transcribe…        read the ink again, replace the text
                                                  │                       (opens in the Editor)
                                                  ├ Mark sketch           a drawing becomes a sketch line
                                                  └ Copy as markdown
```

### TR-05 · Closing a dialog can lose work without asking, and each dialog has its own rule
**Severity:** bug · **Where:**
- `src/components/dialog/TranscriptionEditorModal.svelte:310-313` (Escape and backdrop ask first); `:383` →
  `TranscriptEditorHeader.svelte:36` (✕ calls `handleClose`, no ask)
- `RelinkDialog.svelte:134-139` (Escape), `:179` (backdrop), `:183` (✕): all close with no ask
- `MakeSketchDialog.svelte:148` (backdrop closes)

In Edit Transcription, the header ✕ throws away every edit at once, while Escape asks "Discard your edits…?".

In Relink, a reviewed page can hold real work: word fixes taken, new lines typed and indented, Add to #N choices, a
sketch. A stray click on the backdrop drops all of it. For an uncached run, the MyScript request is cached, so the
reading survives, but the decisions are lost.

**Fix:** one rule for every editing dialog: Escape, the backdrop and ✕ ask "Discard your changes?" once something has
changed, and Cancel stays immediate. Relink's "changed" test can be `reviewSummary()` non-empty, or any decision that
differs from `defaultDecisions()`.

```
Before                                   After
Relink B388/P12            ✕             Relink · JPI Dotted · p. 12                 ✕
 3 word fixes · 2 new lines typed         … (backdrop / Esc / ✕)
 (backdrop click) → gone                  ┌ Discard this review? ─────────────────────┐
                                          │ 3 word fixes, 2 new lines and 1 sketch    │
                                          │ won't be saved. The MyScript reading stays│
                                          │ cached.             [Keep reviewing] [Discard]│
                                          └───────────────────────────────────────────┘
```

### TR-06 · "Not text" vs "transcribe again": two states, six phrasings
**Severity:** inconsistent · **Where:**
- `src/components/dialog/DeletedInkChoice.svelte:20-22` ("Not text, never transcribe it" / "Transcribe it again next
  time")
- `SelectionTranscriptMenu.svelte:115-121` ("Leave out of transcripts" / "Include in transcripts")
- `RelinkDialog.svelte:224-229` ("Mark them Not text (otherwise left unlinked)")
- `RelinkRows.svelte:168-170` ("Leave unlinked" / "Not text")
- `src/stores/sketch-lines.js:99` ("are unlinked (the next Transcribe sends them)")
- `src/stores/relink.js:198` ("left out as Not text")

The model is simple: a stroke is either **Not text** (never sent) or free (sent on the next Transcribe). The UI
describes each state from a different angle. "Leave unlinked" in Relink means exactly "Transcribe it again next
time", but nothing says so. "Leave out" in the canvas menu reads like "leave it alone".

**Fix:** use one noun and one verb pair everywhere:
- **Not text**, glossed once as "never sent to MyScript".
- **Transcribe again**, glossed as "sent on the next Transcribe".

Canvas menu: "Mark as Not text" / "Clear Not text". Relink's leftover default: "Transcribe later". Held back: a
"☑ Not text" checkbox with the gloss "(else transcribed later)". Never write "unlinked" as a user-facing choice.

```
Before                                        After
Ink of the deleted line:                      Ink of the deleted line (never deleted):
 ◉ Not text, never transcribe it               ◉ Not text — never sent to MyScript
 ○ Transcribe it again next time               ○ Transcribe again — sent on the next Transcribe
Canvas ⋯  Leave out of transcripts  3         Canvas ⋯  Mark as Not text      3
          Include in transcripts              Canvas ⋯  Clear Not text
Relink    [Leave unlinked ▾]                  Relink    [Transcribe later ▾]
Relink    2 underlines not sent. ☑ Mark them  Relink    2 underlines not sent. ☑ Not text
          Not text (otherwise left unlinked)            (else transcribed later)
```

### TR-07 · Removing a sketch: "Delete" or "Remove", and a prompt that contradicts the default
**Severity:** inconsistent · **Where:**
- `src/lib/delete-lines.js:96-102` (`sketchConfirmText`: "Delete the sketch '…'?")
- `DeleteLinesPrompt.svelte:26,51,57,62` ("Its strokes stay on the page, unlinked.")
- `RemoveSketchPrompt.svelte:37-39` (title "Remove the sketch", while its `DeletedInkChoice` reads "Ink of the deleted
  line:")
- `SketchRow.svelte:55` ("Remove sketch…")

In Edit Transcription and Library Edit, deleting a sketch row shows "Delete the sketch …? Their strokes stay on the
page, unlinked." The footer's ink choice then defaults to **Not text**, so the prompt describes the non-default
outcome. The reader's **Remove sketch** prompt asks the same question in its own words, and its radio legend talks
about a "deleted line".

**Fix:** use **Remove sketch** everywhere, since its strokes are never deleted. Word the prompt as "Remove the sketch
'Floor plan'? Its strokes stay on the page; the ink choice below decides whether Transcribe reads them." Give
`DeletedInkChoice` a `noun` prop ("the deleted line" / "the sketch").

```
Before (Edit Transcription)                    After
┌ Delete the sketch 'Floor plan'? ────────┐    ┌ Remove the sketch 'Floor plan'? ─────────┐
│ Their strokes stay on the page, unlinked│    │ Its 42 strokes stay on the page (never   │
│              [Cancel]  [Delete]         │    │ deleted). Their ink follows the choice   │
└─────────────────────────────────────────┘    │ under the lines: Not text.               │
footer: Ink of the deleted line: ◉ Not text    │            [Cancel]  [Remove sketch]     │
                                               └──────────────────────────────────────────┘
Reader: "Ink of the deleted line:"  →  "Ink of the sketch:"
```

### TR-08 · MyScript failures and quota are only in the Activity Log, raw, and batches don't stop
**Severity:** confusing · **Where:**
- `src/lib/myscript-api.js:597,617` (`MyScript API error (429): {raw body}`)
- `src/stores/canvas-transcribe.js:116,126` (failures are only `log()` calls)
- `TranscriptionView.svelte:184-202` (the Review panel shows no failure state)
- `src/stores/relink.js:233` (bulk: every failed send goes into `skipped` and the loop continues)
- `RelinkDialog.svelte:89` (`MyScript failed: …`)
- `RelinkOldDialog.svelte:115-118`

A Transcribe that fails leaves the Review panel saying "Select strokes and click Transcribe", so the only trace is in
the Activity Log. With wrong keys (401/403) or the monthly quota spent (429), a multi-page Transcribe and the bulk
Relink keep sending one request per page. Each failure shows the raw JSON body, and in the bulk run it is listed under
**skipped** as if the page had been refused. Three places quote "2,000 a month", but nothing counts the requests made.

**Fix:**
- Map statuses to plain text: 401/403 "MyScript rejected the keys (Settings → Handwriting recognition)"; 429 "Monthly
  MyScript limit reached; try again next month or later today"; network "Offline: MyScript not reached".
- Stop a batch on 401, 403 or 429, and say how many pages are left.
- Show the last failure as a banner at the top of the Transcripts tab and in the Relink dialogs.
- Bulk Relink gets a **failed** list apart from **skipped**.
- Optional: a local monthly request counter in Settings (`<userData>`, never the data folder), shown next to "2,000 a
  month" wherever that is quoted.

```
Before (Review panel after a 429)            After
┌ Review │ Search ────────────────────┐      ┌ Review │ Search ─────────────────────────────┐
│ Select strokes and click "Transcribe"│      │ ⚠ MyScript limit reached (429). 0 of 4 pages│
│ to convert handwriting to text.      │      │   read; nothing was sent after the first.   │
│ Get MyScript API keys (free: 2,000…) │      │   Requests this month: 2,000 of 2,000.      │
└──────────────────────────────────────┘      │                         [Activity Log] [✕]  │
Log: ✗ Failed … MyScript API error (429):    └─────────────────────────────────────────────┘
     {"code":"…","message":"…"}  ×4
```

### TR-09 · Relink review: one idea, three names; a Save label that undersells the save
**Severity:** inconsistent · **Where:** `RelinkDialog.svelte:213-221` (counts: "given ink", "N to confirm (2 moved, 1
not linked)", "ink left over (N unlinked)"); `RelinkRows.svelte:124` ("→ added to #N"), `:161-162` ("✓ ink added");
`src/lib/relink.js:522` ("leftovers added to lines"); `RelinkDialog.svelte:244-246` ("Save links")

The counts line packs six segments with nested parentheses. Leftover ink given to a stored line appears as "given ink"
in the counts, "✓ ink added" in the Match column of the receiving row, "→ added to #N" on the giving row, and
"leftovers added to lines" in the footer. The primary button says **Save links**, though the same write can also
change words, add lines and make a sketch. The footer's "Also: …" is the only hint of that.

**Fix:** use one phrase, "added to #N" / "ink from leftover", on both rows and in the footer. Render the counts as
chips (hover lights the ink, as today) and drop the parentheses. Label the button **Save** with the summary beside it
("Save · 14 links, 3 word fixes, 2 new lines").

```
Before
 11 matched · 3 to confirm (1 moved, 1 not linked) · 2 no ink (kept) · 1 given ink · 4 ink left over (2 unlinked) · 6 tasks unchanged
                                        Also: 2 word fixes, 1 leftover added to lines.   [Cancel] [Save links]
After
 (11 matched) (3 to confirm) (2 no ink) (4 left over)            tasks: 6, unchanged   · MyScript: cached
                       Writes 14 links · 2 word fixes · 1 added to #7         [Cancel]  [Save]
```

### TR-10 · Relink's leftover-ink control: a long select plus a duplicate "+"
**Severity:** confusing · **Where:** `RelinkRows.svelte:147-150` ("+" button), `:166-178` (select: Leave unlinked, Add
as new line, Not text, Make sketch, then "Add to #n …" for **every** stored line)

On a 40-line page, each leftover row's select holds 44 options. The suggested line (`joinSuggestion`) is only
pre-selected, so nothing marks it as suggested. "+" does what one of the options does. **Make sketch** in the select
quietly merges every row marked that way into one sketch labelled "Sketch", which can only be renamed later in the
reader (the option's `title` says so, but titles on `<option>` rarely show).

**Fix:** show the common choices as a small segmented control, and move "Add to…" into a searchable combobox that
lists the suggested line first and the rest in page order underneath, rather than pulling the suggestion out of order
(the 2026-11-25 objection). Once one row is marked Sketch, show a single **Sketch label** field above the table.

```
Before
│ ink left over │ Rev beam B2 +  │ [Leave unlinked            ▾] │
                                   ├ Add as new line             │
                                   ├ Not text                    │
                                   ├ Make sketch                 │
                                   └ Add to line: #1 … #40 (×40) │
After
│ ink left over │ Rev beam B2    │ (Later) (+ New line) (Add to #12 ▾) (Not text) (Sketch) │
                                         Add to: [type # or words…]  suggested: #12 Beam B2
 Sketch label for 2 rows: [Floor plan              ]
```

### TR-11 · A matched row can't be refused
**Severity:** confusing · **Where:** `RelinkRows.svelte:153-154` (matched shows only "✓ 92%"); `src/lib/relink.js:30`
(`MATCH_AT = 0.85`)

Only "confirm" rows (60–85% similar) get Link / Don't link. A line at or above 85% is linked with no way to say no.
That matters on pages with repeated short lines ("Call Tom", "TODO check") or a moved block, where a high-similarity
pairing can still be the wrong ink. The ink preview shows the problem, but the only fix is to cancel the whole review.

**Fix:** give matched rows the same Link / Don't link control, collapsed to "✓ 92%" and revealed on hover or focus.

```
Before                       After (hover)
│ #4 Call Tom │ Call Tom │ ✓ 100% │    │ #4 Call Tom │ Call Tom │ ✓ 100%  [Link|Don't link] │
```

### TR-12 · Dialog titles name pages by raw key; the cards use the notebook's name
**Severity:** inconsistent · **Where:** `TranscriptEditorHeader.svelte:17` ("Edit Transcription — B388v2/P12");
`RelinkDialog.svelte:182` ("Relink B388/P12"); `MakeSketchDialog.svelte:154,193`;
`ConvertTaskBoxesDialog.svelte:134` ("B388/12", with no P); against `TranscriptionView.svelte:239-240` and
`RetranscribePages.svelte:54` (formatted alias, "JPI Dotted / P12")

The card you click says "JPI Dotted / P12", and the dialog it opens says "B388v2/P12". A volume-2 key reads like a
typo, and the Convert list drops the "P".

**Fix:** every dialog title and row uses `formatBookName(book, aliases, 'full')` and one page form. Proposed: "JPI
Dotted (vol. 2) · p. 12", with the raw key in a `title` tooltip for support. The vocabulary table below lists all the
forms.

```
Before                                   After
Edit Transcription — B388v2/P12          Edit transcript · JPI Dotted (vol. 2) · p. 12
Relink B388/P12                          Relink · JPI Dotted · p. 12
B388/12  TODO  ☐ call Tom → call Tom     JPI Dotted · p. 12   TODO  ☐ call Tom → call Tom
```

### TR-13 · Review card: v1 leftovers and an unclear Edit button
**Severity:** polish · **Where:** `TranscriptionView.svelte:207` ("N Pages Transcribed"), `:294-319` (lines / words /
chars / "✓ indented" / commands), `:331-341` ("Edit Structure"), `:352-366` ("Detected Commands"), `:216-219`

The stats strip is engineering output: chars, an "indented ✓" flag, and "Detected Commands" (LogSeq-era `[command]`
detection). The button says **Edit Structure** and opens a dialog titled **Edit Transcription**. The same dialog is
**✎ Edit** one section lower and ✏️ in the Pages tab. "Transcribed Text" heads the lines.

**Fix:** keep "N lines · N words" and the task count (from `reviewLinesForCopy`). Drop chars and indented. Drop
Commands unless they are still used. Name the button **Edit…** everywhere, with the dialog titled "Edit transcript".
Make the heading "N to review", which matches the tab's count badge.

```
Before                                        After
┌☐ JPI Dotted / P12   38 strokes ⧉ ⌄ ↺ ✕┐     ┌ JPI Dotted · p. 12 · 38 strokes      ⧉  ⋯ ┐
│ 14 lines  62 words  341 chars ✓indented│     │ 14 lines · 62 words · 3 tasks              │
│ #tags…                                 │     │ #tags…                                     │
│ [✎ Edit Structure]                     │     │ [Edit…]                                    │
│ Transcribed Text                       │     │ ☐ Revise footing F3 calc                   │
│  …                                     │     │   …                                        │
│ Detected Commands  [cmd] value         │     └────────────────────────────────────────────┘
```

### TR-14 · Re-transcribe is a recipe written in prose
**Severity:** confusing · **Where:** `RetranscribePages.svelte:67-68` (hint ends "Fix the links first, then edit the
text."), `:75` ("Unlinked — select its text (leave drawings out), Transcribe, Save"), `:58` (log)

After ↺ Re-transcribe, the user must:
1. Select the page's text strokes on a canvas that may hold several pages.
2. Avoid drawings.
3. Press Transcribe in the header.
4. Review.
5. Press Save.

"Fix the links first, then edit the text" seems to mean "Re-transcribe or Relink before you Edit", but it reads as
an instruction for this row. Textless strokes and sketch ink are already never sent, so "leave drawings out" only
applies to drawings not yet marked. Nothing points at Mark sketch / Not text as the lasting way to do that.

**Fix:** turn the reset row into a three-step strip with a **Transcribe this page** button, which sends only that
page's free strokes and runs the same `transcribeCanvas` with a page filter. Show "Drawings: mark them Not text or as
a sketch first" as a link that selects nothing and opens the hint. Delete the "Fix the links first" sentence, or move
it into the TR-04 menu subtitles.

```
Before
JPI Dotted / P12   Unlinked — select its text (leave drawings out), Transcribe, Save   [Undo]
After
JPI Dotted · p. 12   ① Unlinked ✓   ② [Transcribe this page]   ③ Review, then Save    [Undo]
                     Drawings on it? Mark them Not text or Make sketch first — they're never sent.
```

### TR-15 · Sketch stroke wording drifts between the menu, the reader panel and the dialog
**Severity:** polish · **Where:** `SketchRow.svelte:51-54` ("Add strokes…", "Remove strokes…", tooltip "unlinked");
`SketchMarkLayer.svelte:131-132,142` ("Leave" / "Take", "Add N", "Take out N", "Make sketch… (N)");
`MakeSketchDialog.svelte:198-199` ("Leave in #N" / "Take them"), `:193` (shows `[sketch] label` code);
`StrokeCanvas.svelte:1978` ("🖼 Make sketch…")

The menu says Remove strokes, and the panel's button says Take out. The reader panel says Leave / Take, and the dialog
says Leave in #N / Take them. The Make sketch dialog shows the scan format `[sketch] Floor plan`, which is internal.

**Fix:**
- Remove strokes… → panel button **Remove N**.
- Use **Leave in #N** / **Take into sketch** in both places.
- Show the placement as "Goes under #7 'Footing F3', as a sketch line" without the code form.
- Keep **Make sketch** (the verb) and **Mark sketch** (the reader mode). They are distinct, and the spec chose them.

```
Before (reader panel)                         After
#7 "Footing F3": 5 strokes  [Leave][Take]     #7 "Footing F3": 5 strokes  [Leave in #7][Take into sketch]
[Cancel] [Clear]  [Take out 5]                [Cancel] [Clear]  [Remove 5]
Goes in the transcript under #7, as           Goes under #7 "Footing F3" as a sketch line,
  [sketch] Floor plan                           labelled "Floor plan".
```

### TR-16 · The maintenance one-offs are hard to find from where the problem shows
**Severity:** polish · **Where:** `MaintenanceSettings.svelte:59` (Relink old transcripts…);
`ConvertTaskBoxesDialog.svelte:110-129`; the Library's orange "to relink" dots (`electron/ink-trust.cjs` →
`_timeline.json` `linked`)

The Library marks pages still to relink with orange dots, but the bulk run lives only under Settings → Maintenance.
The reverse holds too: the bulk dialog's review queue (`relinkQueue`) is session-only and can't be reached from the
Library. Convert task boxes is a v3.3 migration. In v4 it will almost always report "No saved transcript has a task
box left in its text".

**Fix:** where the Library shows orange dots, add a small "N pages to relink · Relink all…" link that opens
RelinkOldDialog, and keep its review queue reachable there. Gate Convert task boxes on a cheap count (scan
`transcriptionText` for a leading ☐ / ☑ / `[ ]`), and hide or grey it with "Nothing to convert" when the count is 0.

```
Before: Settings → Maintenance → Relink old transcripts…   (Library shows dots, no action)
After:  Library Contents  ● 23 pages to relink   [Relink all…]   (3 waiting for review)
        Settings → Maintenance  Convert task boxes…   (nothing to convert — greyed)
```

## 3. Vocabulary table

User-visible wording in this area for the cross-cutting concepts. Paths are under `src/components/` unless noted.

| Concept | Label / verb as shown | file:line |
|---|---|---|
| Save | "Use the main **Save** button in the header…" | transcription/TranscriptionView.svelte:216-218 |
| | "**Confirm**" (stages only) / "**Confirm**" (writes now) | dialog/TranscriptEditorFooter.svelte:41 |
| | "Saved, unchanged" / "saved" badge; "N saved" header stat | dialog/TranscriptEditorLine.svelte:30-33; dialog/TranscriptEditorHeader.svelte:20 |
| | "**Save links**" / "Saving…" | dialog/RelinkDialog.svelte:246 |
| | "Saved at once, like a task tick." | dialog/MakeSketchDialog.svelte:204 |
| | "…saved, … to review" (bulk) | dialog/RelinkOldDialog.svelte:111,115 |
| Edit | "**Edit Structure**" | transcription/TranscriptionView.svelte:340 |
| | "**Edit Transcription** — B…/P…" (title) | dialog/TranscriptEditorHeader.svelte:17 |
| | "**✎ Edit**" | transcription/RetranscribePages.svelte:87 |
| | "**Edit**" (Library inline) | viewer/TranscriptPane.svelte:251 |
| | "Updated structure for Book …" (log) | transcription/TranscriptionView.svelte:152 |
| Transcribe | "Select strokes and click "Transcribe"…" | transcription/TranscriptionView.svelte:194 |
| | "Transcribing handwriting..." | transcription/TranscriptionView.svelte:187 |
| | "N Page(s) Transcribed" | transcription/TranscriptionView.svelte:207 |
| | "Transcribed Text" | transcription/TranscriptionView.svelte:346 |
| | "All strokes already transcribed" | header/ActionBar.svelte:79 |
| Re-transcribe | "↺ **Re-transcribe**", "Re-transcribe a saved page" | transcription/RetranscribePages.svelte:67,95 |
| | "↺ **Reset**" | saved-pages/PageCard.svelte:231 |
| | icon "**Reset transcript** — removes block associations…" | transcription/TranscriptionView.svelte:274 |
| | "Unlinked — select its text (leave drawings out), Transcribe, Save" | transcription/RetranscribePages.svelte:75 |
| | "Transcribe it again next time" (ink choice) | dialog/DeletedInkChoice.svelte:22 |
| Relink | "**Relink…**" | viewer/PageHeader.svelte:89 |
| | "**Relink again…**" (⋯), button "Relink again" | viewer/PageHeader.svelte:94; dialog/RelinkDialog.svelte:249 |
| | "**Relink selection…**" | canvas/SelectionTranscriptMenu.svelte:125 |
| | "**Relink old transcripts**" / "Run on N pages" / "Review" | dialog/RelinkOldDialog.svelte:85,130,147 |
| | "Send to MyScript" / "Sending…" | dialog/RelinkDialog.svelte:252 |
| | matched · to confirm · moved · no ink (kept) · not in this selection · given ink · ink left over · unlinked | dialog/RelinkDialog.svelte:214-219; dialog/RelinkRows.svelte:156 |
| | "Link" / "Don't link" | dialog/RelinkRows.svelte:158-159 |
| | "Use" / "Undo" (word fix) | dialog/RelinkRows.svelte:139 |
| | "Leave unlinked" · "Add as new line" · "Not text" · "Make sketch" · "Add to #n …" · "+" | dialog/RelinkRows.svelte:148,168-175 |
| | "→ added to #N" / "✓ ink added" | dialog/RelinkRows.svelte:124,162 |
| | "⤒ Merge" / "⤒ merged into the new line above" / "Split" | dialog/RelinkNewLine.svelte:57,62-64 |
| Not text | "Not text, never transcribe it" | dialog/DeletedInkChoice.svelte:21 |
| | "Leave out of transcripts" / "Include in transcripts" | canvas/SelectionTranscriptMenu.svelte:116,120 |
| | "Mark them Not text (otherwise left unlinked)" | dialog/RelinkDialog.svelte:227-228 |
| | "left out as Not text" (log, summary) | stores/relink.js:198; lib/relink.js:525 |
| Delete / remove | "Delete" (toolbar), "Delete line" / "Delete block" | dialog/TranscriptEditorToolbar.svelte:34; dialog/DeleteLinesPrompt.svelte:48,54 |
| | "Delete the task '…'?" / "Delete the sketch '…'?" | lib/delete-lines.js:99,115 |
| | "Remove sketch…" / "Remove the sketch "…"?" | transcription/SketchRow.svelte:55; transcription/RemoveSketchPrompt.svelte:37,42 |
| | "Remove strokes…" / panel "Take out N" | transcription/SketchRow.svelte:52; viewer/SketchMarkLayer.svelte:142 |
| | ✕ "Remove this transcription" | transcription/TranscriptionView.svelte:284 |
| | "Discard your edits to this transcription?" | dialog/TranscriptionEditorModal.svelte:311 |
| Tag | "#tags" via PageTagsInline in Review card and dialog footer | transcription/TranscriptionView.svelte:323; dialog/TranscriptEditorFooter.svelte:26 |
| | "From this page's tags" (sketch label chips) | dialog/MakeSketchDialog.svelte:179 |
| Task states | "TODO" / "DONE" / "WAITING" / "CANCELLED" badge in Relink rows | dialog/RelinkRows.svelte:126 |
| | "N task(s) unchanged" | dialog/RelinkDialog.svelte:219 |
| | "N TODO, N DONE" (Convert) | dialog/ConvertTaskBoxesDialog.svelte:128 |
| Sketch | "Make sketch" (title, button), "🖼 Make sketch…" (Editor toolbar), "Make sketch… (N)" (reader panel) | dialog/MakeSketchDialog.svelte:151,209; canvas/StrokeCanvas.svelte:1978; viewer/SketchMarkLayer.svelte:142 |
| | "Mark sketch" / "Stop marking" | viewer/SketchMarkLayer.svelte:114 |
| | "SKETCH" badge | transcription/SketchRow.svelte:99; dialog/TranscriptEditorLine.svelte:88 |
| | "Also draw with pen pressure (Pressure ink, off by default)" | dialog/MakeSketchDialog.svelte:189-190 |
| | "Leave in #N" / "Take them" vs "Leave" / "Take" | dialog/MakeSketchDialog.svelte:198-199; viewer/SketchMarkLayer.svelte:131-132 |
| Notebook / book / page | "JPI Dotted / P12" (formatted) | transcription/TranscriptionView.svelte:239-240; transcription/RetranscribePages.svelte:54 |
| | "B388v2/P12" (raw key) | dialog/TranscriptEditorHeader.svelte:17; dialog/RelinkDialog.svelte:182; dialog/MakeSketchDialog.svelte:154 |
| | "B388/12" | dialog/ConvertTaskBoxesDialog.svelte:134 |
| | "Book 388/Page 12" (log) | transcription/TranscriptionView.svelte:152 |
| Library / Editor | "Saved transcripts are read in the Library." | transcription/TranscriptionView.svelte:192 |
| | "edit it from the Pages tab" | transcription/RetranscribePages.svelte:86 |
| Cancel / close / done | Cancel + Confirm (Edit dialog); ✕ Close (header, no ask) | dialog/TranscriptEditorFooter.svelte:40-41; dialog/TranscriptEditorHeader.svelte:36 |
| | Cancel + Save links / Cancel + Send to MyScript / Close (error) | dialog/RelinkDialog.svelte:245-254 |
| | Close / Stop / "Stopping…" (bulk) | dialog/RelinkOldDialog.svelte:143-145 |
| | Cancel + Make sketch; Cancel / Clear (reader panel) | dialog/MakeSketchDialog.svelte:207-209; viewer/SketchMarkLayer.svelte:139-140 |
| | Cancel + Remove sketch | transcription/RemoveSketchPrompt.svelte:41-42 |
| | Cancel / Close + Convert N lines | dialog/ConvertTaskBoxesDialog.svelte:165-169 |
| | "Undo" (Re-transcribe row), "↶ Undo" / "↷ Redo" (dialog) | transcription/RetranscribePages.svelte:76; dialog/TranscriptEditorToolbar.svelte:22-23 |

## 4. Cross-area notes

- **Library:** Relink again… is the only item in its ⋯ menu (`viewer/PageHeader.svelte:94`). A Transcript ⋯ menu
  (TR-04) would hold it, Edit lines…, Re-transcribe… and Mark sketch.
- **Library:** Library Edit (inline) has no merge or split, and the full dialog can't be reached from the reader;
  TR-04 suggests "More editing…".
- **Editor / shell:** the Pages tab's ✏️ / ↺ Reset (`saved-pages/PageCard.svelte:228-231`) duplicate the Transcripts
  tab's ✎ Edit / ↺ Re-transcribe with different names (TR-03, TR-13).
- **Editor:** the canvas ⋯ menu's "Leave out of transcripts / Include in transcripts" should follow TR-06's wording.
- **Shell / Settings:** MyScript usage (a request counter) belongs in Settings → Handwriting recognition (TR-08).
  "Relink old transcripts" and "Convert task boxes" placement (TR-16).
- **Shell:** native `alert()` is used for transcript load and save errors in `saved-pages/SavedTranscriptEditor.svelte:50,60,70,76,102`,
  while the rest of the area uses inline notes and the Activity Log.
- **Tags-tasks:** Edit Transcription still shows no task state per line (earlier review T7). Its footer tag row still
  saves at once beside Cancel (G4).
- **Timeline / Library:** the orange "to relink" dots have no action attached (TR-16).
