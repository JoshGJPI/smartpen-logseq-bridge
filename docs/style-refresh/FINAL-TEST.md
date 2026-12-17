# Final test before merging Field Book (v4.15.0)

Run it in the test copy with your real data folder: `npm run dev:fieldbook` from the `field-book` folder. The page
format is unchanged, so 4.14.0 still reads everything this version writes, and going back is safe.

Tick each item as you go. The first group has never been tried with this build, so it carries the most risk.

## 1. Never tried on this build (most risk)

- [ ] **Pen, live.** Connect, write a few lines on today's page from the Timeline. The live window shows at the end of
      today. Transcribe it there; the edit dialog opens by itself. Save.
- [ ] **Pen, offline import.** Import a notebook's stored pages. The Editor shows them and **Load all…** fits every sheet.
- [ ] **MyScript in the Editor.** Load a page, Transcribe with the left panel closed. The Transcripts panel opens by
      itself. Edit…, Save, then reopen the page in the Library: the text and ink line up.
- [ ] **Relink** a page from the reader's ⋯ (Relink again…) and look at the review table.
- [ ] **Print** two pages to PDF with the ruling on and off. The paper is white; only ink, ruling and labels print.
- [ ] **First start after updating** reads every page once (about as slow as before). Close and start again: much quicker.

## 2. Writes, each followed by Undo

- [ ] Tasks view: tick, WAITING, CANCELLED; Undo.
- [ ] Timeline: open "N open" on **two** entries, tick in both, Ctrl Z. Tick a task in Points to today.
- [ ] Library home: tick a task; open a project from a notebook card.
- [ ] Tag a page, assign a PRELIMINARY block, merge two tags (a scratch tag), each with Undo.
- [ ] Editor: delete a stroke, Mark as Not text, Set time; Undo each; then a real Save.
- [ ] Reader: E to edit a transcript, change a word, Save.

## 3. Look and find

- [ ] Each destination (Ctrl 1, 2, 3 and Tasks) in **Oat**, then once in **White**.
- [ ] Your largest notebook's page grid and a busy project page scroll smoothly.
- [ ] Focus mode (F) with P, T, I and 1; Esc closes it.
- [ ] Ctrl K search, then Back and Forward.
- [ ] Drag a panel edge, restart, and check that the width was kept.
- [ ] Settings: every section opens; Rescan data folder finishes.

## 4. Merge

When it all passes, say so. The merge then adds `claude/field-book` to `main`. It is not pushed unless you ask.
