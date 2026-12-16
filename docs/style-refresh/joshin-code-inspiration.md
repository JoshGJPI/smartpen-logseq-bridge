# joshin-code as style inspiration for smartpen-bridge

Study of `C:\Users\joshg\Documents\joshin-code` (read only, not run). Sources: `src/lib/globalCSS/*.css`,
`src/lib/components/handwriting/*`, `src/app.html`, `docs/claude/site-handwriting.md`, `docs/handwriting-paper.md`.

## 1. What it is

Josh's personal site (joshin.code / developingjosh.com): a blog, games and gallery. SvelteKit 2 + Svelte 4 + TypeScript,
plain PostCSS (no framework), mdsvex, Cloudinary for photos, Vercel. Same Svelte 4 as smartpen-bridge.

The "notebook" is **not a font and not a skin**. Every handwritten word is Josh's own Neo smartpen strokes
(NCode point arrays in JSON under `static/handwriting/`), drawn as SVG `<path>`s. Main parts:

- `HandwrittenProse` renders a page document: words, sketches, links, verse breaks, on **dotted paper**
  (default), ruled, or plain. `HandwrittenWord` / `HandGlyph` draw one word. `HandwrittenScene` / `SceneGroup` draw
  sketches whose stroke groups animate. `BookView` pages a chapter (turn buttons, ← / →) or scrolls it.
- Page chrome is handwritten too: header nav words, `HandwrittenLogo`, `HandwrittenCrumbs`, `BlogIndexRow`
  (a blog "table of contents" where each row is one pitch tall), the `</>` menu button.
- Paper play: `PaperLive` (dots react to pointer), `PaperStickers` + `StickerSheet` (drag sketches onto the paper),
  `PaperSquares` (draw a square, earn a sticker), `SketchDesk` / `SketchLightbox` (gallery, step-by-step viewer).
- A dev-only editor/studio (`/dev/editor`) annotates strokes into words and groups, and calls MyScript, like this app.
- The text is invisible to screen readers, so every page ships a hand-typed hidden transcript. Worth remembering.

There is **no tab metaphor, no spiral binding, no page curl, no folded corners, no coffee stains.** The notebook feel
comes entirely from the dotted grid, the kraft ground and real ink. Cards, tabs and borders are almost absent.

## 2. Visual language

### Palette (all from `defaultStyles.css` and `handwritingPaper.css`)

| Token | Light "pale kraft" (default) | Dark "warm charcoal" (reader's choice) |
|---|---|---|
| Paper `--hw-paper` | `#dcc7a2` | `#17140f` (rgba 23,20,15) |
| Ink `--hw-ink` | `#261b11` (10.2:1) | `#f5eee3` (15.9:1) |
| Rule `--hw-rule` | `#bba27b` | ink at 0.11 alpha |
| Dot `--hw-dot` | `#a58b67` (darker than paper) | ink at 0.15 alpha |
| Faint ink `--hw-ink-faint` | `#261b1128` | ink at 0.12 |
| Paper shadow (hover fill) | `#cfb890` | `#241f18` |
| Link / live dot | `#1c4670` (5.9:1) | `#e2ac6f` kraft-amber (9.1:1) |
| Accent `--primary-color` | `#46511a` deep olive (5.2:1) | `#828c51` moss (5.1:1) |
| Verse highlight | `#c89a3a` | same |
| Heat ramp (logo pulse) | `#1c4670 / #0e6b6b / #46511a / #9c2a1e` | white / yellow / orange / red |

Other literals: `--background-light #fbf9ef`, `--secondary-color rgb(126,163,204)` (fails on kraft, unused there),
toast `rgba(20,20,20,.92)` text `#f5efe6`. Light is the default; dark is an explicit toggle stored as `hw-paper-mode`,
applied by an inline script before first paint. `prefers-color-scheme` is deliberately ignored.

### Type
- Typed text: **system stack only, no webfont**:
  `'Iowan Old Style', Charter, 'Bitstream Charter', 'Palatino Linotype', Palatino, 'URW Palladio L', P052, Georgia, serif`
  (`--primary-font`). Root `font-size: 10px` (1rem = 10px), `line-height: 1.6`. h1 4rem, h2/h3/p/li 2rem, nav 2.5rem bold.
- Everything personal is ink. Games use the browser's control font.

### Paper, grid, rules
One number drives the page: `--hw-pitch: 3.3em` (snapped to whole pixels with `round(3.3em, 1px)`), page size `1.2rem`
so the pitch is about 40px. Every row is exactly one pitch tall, so one repeating gradient lands under every baseline.
Dot row sits 0.18em *below* the baseline ("a floor, not a rail"). Paragraph gap = one blank, still-dotted band. Dots bleed
full width (`--hw-bleed: calc(var(--hw-pitch) * 48)`), clipped by the layout.

```css
/* the dotted paper: one dot per band, 2px above the tile floor so the tile doesn't clip it */
.hw-band {
  background-image: radial-gradient(circle at 50% calc(100% - 2px),
      var(--hw-dot) var(--hw-dot-r, 1.25px), transparent calc(var(--hw-dot-r, 1.25px) + .6px));
  background-size: var(--hw-pitch) var(--hw-pitch);
  background-position: calc(var(--hw-word-gap) - var(--hw-pitch) / 2) calc(2px + var(--hw-dot-drop));
  margin-inline: calc(-1 * var(--hw-bleed)); padding-inline: var(--hw-bleed); /* full-bleed paper */
}
```

```css
/* theme tokens as plain attribute selectors, so any subtree can opt in */
:root, [data-hw-theme='dark']  { --hw-paper:#17140f; --hw-ink:#f5eee3; --hw-dot:rgba(245,238,227,.15); --hw-ink-weight:1.15; }
[data-hw-theme='light']        { --hw-paper:#dcc7a2; --hw-ink:#261b11; --hw-dot:#a58b67; --hw-ink-weight:1.35; }
```

Pen weight is a token (`--hw-ink-weight`, 1.15 dark, 1.35 light: dark ink on light looks thinner). Strokes are
`fill:none; stroke-linecap/linejoin: round; vector-effect: non-scaling-stroke`.

### Borders, shadows, small details
- Almost no borders. Surfaces are the paper plus a 1px `--hw-ink-faint` hairline when something floats.
- Loader: 88px round disc in the reader's paper, `1px solid var(--hw-ink-faint)`, `box-shadow: 0 2px 12px rgba(0,0,0,.18)`.
- Sticker tool pill: `border-radius: 24px; border: 1px solid var(--hw-rule); box-shadow: 0 4px 12px rgba(0,0,0,.2)`.
- Toast: pill, radius 999px, `0 4px 16px rgba(0,0,0,.35)`. Row hover: 4px-radius fill of `--hw-paper-shadow`, no outline.
- Games sit on the paper as framed boards: margin, the paper's rule as edge, a drop shadow.
- Hand-drawn details: logo with cycling names, moon/sun paper toggle, `</>` menu glyph, frog loader, breadcrumbs, sketches.
- "Event paper": the dot is swapped for a tiny star or tint on dates; shapes are SVG data-URIs under 2:1 contrast,
  deliberately quieter than ink.

```css
/* a mark that must stay quieter than the writing: tint via color-mix, no extra markup */
[data-hw-event='lamplight'] { --hw-dot: color-mix(in srgb, var(--hw-link-color) 30%, transparent); --hw-dot-r: 1.6px; }
```

### Layout metaphors
Header: full two-line logo scrolls away; a one-line "mini bar" (`dev<j/>` + nav at 1.4rem, 65-69px) takes over once it is
off-screen. Blog index: a list of one-pitch rows, title left, date right. Books: page turn buttons or scroll.
A 2px reading-progress line (`--hw-link-color`) sits under the mini bar.

## 3. Motion

| Animation | Trigger | Duration / easing / technique | Reduced motion |
|---|---|---|---|
| **Prose draw-in** (stroke by stroke write-on) | Blog pieces only, on mount / when visible | JS rAF loop, whole strokes revealed by opacity. Scheduler: `drawSpeed 900`, `interStrokePause 18ms`, `interWordPause 45ms`, `interLinePause 90ms` (about 26 s for a full page, mostly pauses). Elsewhere pages simply appear | **No guard** (its own doc says so). Off by design outside the blog |
| Word glyph ink-in (`hw-glyph-ink`) | Nav / crumb words on render | 0.16s ease-out opacity per path, staggered with `--hw-glyph-d` | Yes, `animation:none; opacity:1` |
| Link / hover colour | Hover or focus on a word or row | `stroke` / `color` 0.15-0.2s ease; row fill 0.12s ease | Not needed (colour only) |
| Group presets (sway, shake-rotate, shake-translate, scale-pulse, skew, opacity, jitter, color-shift) | Always on sketches, from first frame | CSS keyframes on `<g>`, tuned by `--hw-anim-amplitude/-duration/-delay`. `sway` = `cubic-bezier(.45,0,.55,1)`; jitter is linear with irregular stops. Transform/opacity only, `will-change` set | Yes, one rule: `[data-hw-anim]{animation:none!important}` |
| Draw-in for sketch groups | Sketch groups set to `draw-in` | `stroke-dasharray/-dashoffset` over the cycle, `linear()` easing built per scene; ends on `dasharray:none`, so removal leaves it drawn | Yes, paths shown whole |
| Frog loader | Navigation busy for over 250ms | Fade 150ms; frog's tongue `shake-rotate`; round 88px disc | Yes, via the global rule |
| `HandwrittenLoader` (unused alt.) | Loop | Web Animations per path, dashoffset 1 to 0, 2600ms cycle, hold, fade | Yes, shown whole |
| Logo heat pulse | Always | `bracket-stroke-glow` 4s infinite, 5 stops on `stroke` through the heat ramp | **No guard** |
| PaperLive dots | Pointer hover on bare paper (lens radius 2.2 cells), tap ripple 800ms reaching 6 cells, pen-warm during draw-in, hold ring 300ms, optional twinkle | Canvas-free SVG circle pool (96), dot grows `r = min(max, 1.25 + swell * t^curve)`; listeners passive, never captures pointer | Yes, JS check and CSS; mouse-only (`hover:hover`) |
| Sticker / square pop | New sticker or square | 320ms `cubic-bezier(.3,1.6,.5,1)` from `scale(.4) rotate(-12deg) opacity 0` | Yes |
| Mini bar slide | Scroll past header | Svelte `fly` y -80, 200ms | Yes (duration 0) |
| Lightbox open | Open sketch | 0.18s ease-out opacity | Yes |
| Toast | Share link copied | 2.2s: in 8%, hold to 85%, out; slides 0.5rem | No |
| Reading progress | Scroll | `scaleX` transform; `top` 200ms ease-out | Yes |
| Sketch step viewer, sticker sheet slide | Open / dock | Svelte `slide`; smooth scroll falls back to `auto` | Yes |

## 4. Transfer to a work app (hours a day, dense lists, real handwriting on screen)

| Idea | Rating | Reason |
|---|---|---|
| Warm paper + warm-black palette pair (`#dcc7a2` / `#17140f`, ink `#261b11` / `#f5eee3`) | **Tone down** | Less tiring than white; kraft is mid-tone (10:1 ink) so use a paler `#e8dcc2`-ish ground for lists and keep kraft for page backdrops only. |
| Dark mode as explicit choice, no-flash inline script | **Use as is** | Cheap, avoids a white flash in Electron; already your own stack. |
| Token layer: `--hw-ink/-paper/-rule/-link` via `data-hw-theme` attribute selectors | **Use as is** | Lets the Editor, a dialog or print preview opt into either paper. |
| Contrast-checked accent per paper (link navy on kraft, amber on charcoal) | **Use as is** | Ratios are measured; blue-on-kraft and moss-on-kraft failures are documented. |
| Dotted grid behind transcript and ink views | **Tone down** | Great for reading ink in the Library and Editor, but dots at ink alpha 0.15 can read as noise behind real strokes: keep very faint, off under selection or dense lists. |
| One pitch for every row (fixed rhythm) | **Tone down** | Gives calm lists and aligns transcript text to ink; only where rows are one line, never for variable cards. |
| "Floor not rail": dot row 0.18em below baseline | **Use as is** | Keeps the dots from running through counters of real handwriting. |
| Serif system stack for headings / transcript text | **Tone down** | Free and warm; for 8-hour lists keep a clean sans for dense data and tables, serif for titles and transcript. |
| Hand-drawn logo, toggle icon, crumbs | **Tone down** | Nice identity in the header; compete with the user's ink if used per row. One logo + one toggle only. |
| Quiet hover fill (4px radius `--hw-paper-shadow`, 0.12s) | **Use as is** | Fast, no layout shift, no motion. |
| 2px reading-progress line | **Use as is** | Tiny, non-distracting; fits the reader. |
| Mini bar replacing the large header on scroll | **Tone down** | Saves space, but the 200ms slide should be instant for a work app. |
| Loader that waits 250ms before showing | **Use as is** | Pattern is right: never flash a spinner on fast actions. Swap frog for a small pen-stroke loop. |
| Draw-in write-on for pages | **Tone down** | Lovely as a one-off when opening a transcribed page for the first time; slow by design (about 26 s). Keep under ~1 s, once, off by default. |
| Pen-warm dots following live pen strokes | **Tone down** | A real fit for the live pen window; keep under 1s of fade, and nothing for pointer hover. |
| Looping sketch animation (sway / jitter / pulse) | **Leave out** | Motion beside real ink is a constant distraction; also stray CPU. |
| Logo heat-pulse (4s infinite) | **Leave out** | Perpetual colour change in the corner of the eye; it ignores reduced motion. |
| Tap ripples, hover lens, twinkles on paper | **Leave out** | Play, not work; pointer-driven dots over a transcript fight text selection. |
| Stickers, squares, event paper, sticker pop | **Leave out** | Delight features with no job in a records tool. |
| Bounce easing `cubic-bezier(.3,1.6,.5,1)` | **Leave out** | Overshoot reads as toy; use ease-out 120-180ms. |
| Reduced-motion discipline (one global rule, `animation:none` not paused) | **Use as is** | Best habit in the codebase; copy the rule shape exactly. |
| Hidden typed transcript beside ink | **Use as is** | Already your app's job; keeps search and accessibility working. |
| Pitch-tall tap targets, px for touch sizes | **Use as is** | Same reasoning as CLAUDE.md rule 11 there. |

## 5. Fonts and assets

- **Fonts**: none shipped. No `@font-face`, no woff/ttf in `src` or `static`. Only the system serif stack above (the fonts
  belong to the OS; no license issue). Handwriting is Josh's own pen data, so it is his own work.
- **Handwriting JSON** (`static/handwriting/`: books, collections, icons, library words, scenes): captured with a Neo
  smartpen and annotated in the dev editor. Authored by Josh. The project states no license.
- **Scripture text**: the World English Bible, which the site itself calls public domain (a handwritten note on `/blog/bible`).
- **Mythic Circus card art** (`static/games/mythic-circus/images/*.png`): origin and license **unknown**; the repo says nothing.
  Do not reuse.
- **Photos / thumbnails**: hosted on Cloudinary (`cloudinary.config.js`); terms not recorded. Origin of the images: unknown.
- **Icons** (`static/handwriting/icons/*`, about 67): hand-drawn by Josh. `src/lib/assets/svelte-logo.svg` is the SvelteKit
  template logo (Svelte's own license, unused for styling).
- No LICENSE file was found in the repo root, and `package.json` is `private: true`. Treat reuse of code as Josh's own;
  copy techniques, not game art.

## 6. Bottom line for mockups

Carry over the **paper tokens, the quiet dotted floor, the stroke-ink weighting rule and the reduced-motion habit**.
Leave behind looping or playful motion, stickers, bounce easing and hand-drawn chrome beyond a logo and one toggle.
