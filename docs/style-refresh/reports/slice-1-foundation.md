# Slice 1: foundation

Branch `claude/field-book-foundation-e8a0d5`, from `claude/field-book`. Spec: [FIELD-BOOK-SPEC.md](../FIELD-BOOK-SPEC.md).
Look and layout only: no change to the PageDoc format, sidecars, save, merge, transcription, pen or MCP code.

## What changed

1. **Test profile.** `SMARTPEN_PROFILE=<name>` gives the app its own settings folder
   (`%APPDATA%\smartpen-logseq-bridge-<name>`), its own single-instance lock and its name in the window title. Unset = as
   before. The name check is `electron/profile.cjs`; a bad name stops the app with a message, so it can never fall back
   to the real profile. With a profile, DevTools does not open by itself.
   - `npm run dev:fieldbook` starts it on port 3100 with the profile `fieldbook`, beside the installed app.
   - `node scripts/make-demo-data.mjs <new-or-empty-folder>` writes 40 invented pages in 3 notebooks. It refuses a
     folder that is not empty.
2. **Tokens and fonts.** `src/styles/theme.css` holds every color, font, radius and shadow. The 19 old variables are aliases
   of the tokens. Zilla Slab, Public Sans and Overpass Mono are bundled (`src/styles/fonts/`, licenses in
   `public/licenses/`). `theme.test.js` checks text contrast (4.5:1 or better) and that nothing loads from the web.
3. **Shared pieces** in `src/components/ui/`, listed below, and the project number chip in `tags/TagChip.svelte`.
4. **Header** as text tabs, with the orange window edge down the left side.
5. **Color and font pass** over every component, menu and dialog. No hex or `rgba()` is left in a component. No text is
   under 12 px. One primary button color (blue), one dialog backdrop, one look for "pick one of these" controls.

## What moved or looks different

| Was | Now |
|---|---|
| Tasks button at the right of the header | The fourth text tab, with the open count. `tasks/TasksButton.svelte` is gone; `DestinationSwitch` has it |
| Green Apply / Done buttons (Set time, Edit points, copies) | The same blue as every other main button |
| Emoji icons (folder, books, magnifier, tag, trash, warning) | Line icons from `ui/Icon`, or plain words |
| Export and Tags menus on the Editor's bottom bar opened below the window edge | They open upward |
| Manage tags: the details form could cover the Delete buttons | Below 1640 px the form sits above the table |
| Page names on the Editor canvas in a pale notebook color | The same color, darker, so it reads on white; the page frame keeps the pale color |
| Sort buttons in the Library home | The same underlined control as Notebook / Tag |

| "Unsaved: …" in the header | The word always shows whole. At 1500 px and below what is unsaved is in the tooltip and label; wider, the search field gives way first |
| Task groups in the left panel showed "preliminary" | PRELIMINARY, as everywhere else |

Every action, shortcut and menu item is still there. A reviewer read every change outside the style blocks and found no lost
handler, label or condition. The header's current tab is now announced with `aria-current` instead of `aria-pressed`.

## Shared components

Use these in slices 2, 3 and 4. Set colors and fonts only from the tokens.

| Component | Props |
|---|---|
| `ui/TextTabs` | `items` `[{ id, label, badge?, badgeLabel?, title?, disabled? }]`, `value`, `onSelect(id)` (also called for the current tab), `label`, `kind` `'nav' \| 'tabs'`, `size` `'page' \| 'panel'`; slot `end` |
| `ui/Segmented` | `items` `[{ id, label, title?, disabled? }]`, `value`, `onChange(id)`, `label` |
| `ui/TextButton` | `tone` `text \| soft \| link \| danger`, `icon` (Icon name), `caret`, `pressed` (`null \| true \| false`), `disabled`; any other attribute; `on:click`; method `focus()` |
| `ui/SolidButton` | `kind` `primary \| outline \| danger`, `small`, `disabled`; any other attribute; `on:click`; method `focus()` |
| `ui/MarginPage` | `margin` (px left of the red line, default `--margin-col`, 156). Put it inside the element that scrolls |
| `ui/MarginRow` | `rule` (line under the row), `align` `'start' \| 'center' \| 'baseline'`; slots `margin` and default |
| `ui/Icon` | `name`, `size` (18). Names: back, forward, down, up, search, settings, more, pages, lines, book, hide, show, close, check, print, days, tag, edit, refresh, folder, warning, trash, import |
| `tags/TagChip` | As before, plus `size` `'normal' \| 'heading'` (23 px). Project = solid outline, PRELIMINARY = dashed, person = light outline, topic = light tint |

`MarginPage` and `MarginRow` are built but not used by a screen yet; slices 2 and 3 are the first.

Extra tokens beyond the spec's twelve: `--success`, `--error`, `--destructive`, `--todo`, `--waiting`, `--done`, `--cancelled`,
`--date`, `--sketch` (most with a `-fill`), `--highlight`, `--ink`, `--ink-context`, `--pick`, `--pick-taken`, `--scrim`,
`--shadow-menu`, `--shadow-dialog`, `--shadow-page`, `--radius`, `--margin-col`.

## Hexes left on purpose

- `lib/canvas-renderer.js`: ink, selection, point handles and notebook frame colors drawn on the canvas.
- `lib/ink-roles.js`, `lib/live-ink.js`: ink colors that carry meaning.
- `lib/viewer/page-svg.js`: stroke colors inside page SVGs and thumbnails.
- `lib/print/print-html.js`: printed sheets. They also keep Segoe UI, since the document is self-contained.
- `electron/main.cjs`: the window background before the page loads (same value as `--page`).

## Checked

The built app ran with a test profile and demo data at 1440 and 1200 px: Timeline, Library home (notebooks, tags), notebook
pages, reader, Tasks, tag pages, Manage tags, search, the Editor (empty, loaded, selected, points, text view), all three panel
tabs, the collapsed panel, and the dialogs for Save, Edit transcript, Set time, Make sketch, Relink, Tag this block,
Print (preview only), Settings (all sections), Shortcuts, Maintenance tools, delete tag and discard edits. Not every
menu and dialog was captured at both widths. A script measured text contrast, size and clipping on each capture.

## Not checked

- Anything with a real pen: the pen menu while connected, the device picker, Manage pen memory, import progress and the live
  pen window. Their colors were changed with the rest but not seen.
- MyScript results: no keys in the test profile, so the transcribe progress, the review cards and the Relink review table
  were not seen.
- Tag suggestions: the demo data had none to show.
- Real notes. Only invented pages were used, so long names and full pages may wrap differently.
- Printing and Save PDF. Only the in-app preview was opened.

## Left for later slices

- Task rows still show the old "overdue" pill. Slice 3 removes it.
- At 1200 px the reader's Mark sketch button can cover the first words of a page that starts at the very top. This was so
  before; slice 4 reworks the reader.
- `docs/ARCHITECTURE.md` still lists `TasksButton`. It was out of bounds here.

## Check list for Josh

1. `node scripts/make-demo-data.mjs "$env:TEMP\fieldbook-demo"`, then `npm run dev:fieldbook`. The title says
   "(fieldbook)". In Settings → Data folder pick that demo folder.
2. Click Library, Timeline, Editor and Tasks, then press Ctrl 1, 2 and 3. Is the selected tab clear enough?
3. Look at a page with two project numbers. Do the numbers lead, with the name second?
4. In the Editor, load a day, select some ink, and open More, Tags and Export. Nothing should run off the screen.
5. Connect the pen and write a line. The pen menu and the live window were not seen in this slice.
6. Open Settings and go through its sections.
