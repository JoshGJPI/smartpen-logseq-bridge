<!--
  Icon.svelte: the Field Book line icons (20 × 20, 1.6 stroke, currentColor), instead of emoji and text glyphs.
  Decorative: the button around it carries the name (aria-label or text).

  Props: name (a key of ICONS), size (px, default 18).
-->
<script context="module">
  /** name → SVG markup. Fixed strings, so {@html} below never sees outside text. */
  export const ICONS = {
    back: '<path d="M12 4 6 10l6 6"/>',
    forward: '<path d="m8 4 6 6-6 6"/>',
    down: '<path d="m6 8 4 4 4-4"/>',
    up: '<path d="m6 12 4-4 4 4"/>',
    search: '<circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2 17 17"/>',
    settings: '<path d="M3 6h8M15 6h2M3 14h2M9 14h8"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/>',
    more: '<path d="M5 10h.01M10 10h.01M15 10h.01" stroke-width="2.6"/>',
    pages: '<path d="M4 4h8v10H4zM8 14v2.5h8V7h-4"/>',
    lines: '<path d="M4 5h12M4 9h12M4 13h8"/>',
    book: '<path d="M4 4h5c1 0 1 1 1 1v11s0-1-1-1H4zM16 4h-5c-1 0-1 1-1 1v11s0-1 1-1h5z"/>',
    hide: '<path d="M11 5 6 10l5 5M15 5l-5 5 5 5"/>',
    show: '<path d="m9 5 5 5-5 5M5 5l5 5-5 5"/>',
    close: '<path d="m6 6 8 8M14 6l-8 8"/>',
    check: '<path d="m5 10.5 3.2 3.2L15 7"/>',
    print: '<path d="M6 8V3h8v5M6 14H3.5V8h13v6H14M6 12h8v5H6z"/>',
    days: '<path d="M3.5 5h13v11.5h-13zM3.5 8.5h13M7 3v3M13 3v3"/>',
    tag: '<path d="M3.5 4v5.5l7 7 6-6-7-7H4a.5.5 0 0 0-.5.5zM7 7h.01"/>',
    refresh: '<path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3.2h-3.2"/>',
    folder: '<path d="M3 5h5l1.5 2H17v8.5H3z"/>',
    warning: '<path d="M10 3.5 17.5 16h-15zM10 8.5v3.5M10 14h.01"/>',
    trash: '<path d="M4 6h12M8 6V4h4v2M5.5 6l.7 10.5h7.6L14.5 6"/>',
    import: '<path d="M10 3v9M6.5 8.5 10 12l3.5-3.5M4 16h12"/>',
    plus: '<path d="M10 4v12M4 10h12"/>',
    lock: '<path d="M5 9h10v7.5H5zM7 9V6.5a3 3 0 0 1 6 0V9"/>',
    unlock: '<path d="M5 9h10v7.5H5zM7 9V6.5a3 3 0 0 1 5.8-1"/>',
    'align-left': '<path d="M3.5 3v14M6.5 5h9v3.5h-9zM6.5 11.5h5V15h-5z"/>',
    'align-center': '<path d="M10 3v2M10 8.5v3M10 15v2M4.5 5h11v3.5h-11zM7 11.5h6V15H7z"/>',
    'align-right': '<path d="M16.5 3v14M4.5 5h9v3.5h-9zM8.5 11.5h5V15h-5z"/>',
    'align-top': '<path d="M3 3.5h14M5 6.5h3.5v9H5zM11.5 6.5H15v5h-3.5z"/>',
    'align-middle': '<path d="M3 10h2M8.5 10h3M15 10h2M5 4.5h3.5v11H5zM11.5 7H15v6h-3.5z"/>',
    'align-bottom': '<path d="M3 16.5h14M5 4.5h3.5v9H5zM11.5 8.5H15v5h-3.5z"/>',
    edit: '<path d="m4 16 1-3.5L13.5 4 16 6.5 7.5 15z"/>'
  };
</script>

<script>
  export let name;
  export let size = 18;
</script>

<svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html ICONS[name] || ''}</svg>

<style>
  svg { flex: none; display: block; }
</style>
