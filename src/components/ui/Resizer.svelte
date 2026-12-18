<!--
  Resizer.svelte: the edge between two panes that you drag to share out the room. Nothing shows until the pointer is on
  it (or it has the keyboard): the panes' own rule is the line. Double-click puts the panel's own size back; with the
  keyboard the arrows move it and Home resets.

  It takes no room: a zero-width strip with a wider grip over it. In a flex row just put it between the panes; elsewhere
  place it with `at` (a CSS position). Sizes live in stores/panel-widths.js, their limits in lib/panel-widths.js.
-->
<script>
  import { setPanelWidth, resetPanelWidth } from '$stores/panel-widths.js';
  import { PANEL_LIMITS } from '$lib/panel-widths.js';

  /** A PANEL_LIMITS id. */
  export let id;
  /** What it sizes, for the tooltip and screen readers: "the transcript". */
  export let label = 'this panel';
  /** () => the panel's size now, px. */
  export let measure;
  /** () => the area a `share` size is a fraction of, px. */
  export let area = null;
  /** () => the most it may take now, px. */
  export let room = null;
  /** 'x' = side by side, 'y' = one above the other. */
  export let axis = 'x';
  /** The panel is before the edge (left / above): dragging away from it grows it. false = after. */
  export let before = true;
  /** CSS placing it absolutely; '' = in the flow of a flex row or column. */
  export let at = '';
  /** A tab stop. Off where the same edge repeats down a page. */
  export let tab = true;

  const STEP = 16;
  let drag = null; // { from, size, area, room }
  $: share = !!PANEL_LIMITS[id]?.share;

  const start = () => ({ size: measure(), area: share ? area() : 1, room: room ? room() : Infinity });

  function set(s, by) {
    setPanelWidth(id, (s.size + (before ? by : -by)) / s.area, s.room / s.area);
  }

  const along = (e) => (axis === 'x' ? e.clientX : e.clientY);

  function down(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    drag = { from: along(e), ...start() };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e) { if (drag && along(e) !== drag.from) set(drag, along(e) - drag.from); }
  function up() { drag = null; }

  function key(e) {
    const by = { ArrowLeft: -STEP, ArrowUp: -STEP, ArrowRight: STEP, ArrowDown: STEP }[e.key];
    const mine = axis === 'x' ? /Left|Right/.test(e.key) : /Up|Down/.test(e.key);
    if (e.key !== 'Home' && !(by && mine)) return;
    // Handled here: the reader would turn the page.
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Home') resetPanelWidth(id);
    else set(start(), by);
  }
</script>

<!-- svelte-ignore a11y-no-noninteractive-tabindex a11y-no-noninteractive-element-interactions -->
<div class="rz {axis}" class:dragging={!!drag} class:placed={!!at} style={at} role="separator" tabindex={tab ? 0 : -1}
  aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'} aria-label="Resize {label}"
  title="Drag to resize {label}; double-click for its usual size"
  on:pointerdown={down} on:pointermove={move} on:pointerup={up} on:pointercancel={up} on:lostpointercapture={up}
  on:click|stopPropagation on:dblclick|stopPropagation={() => resetPanelWidth(id)} on:keydown={key}></div>

<style>
  .rz { position: relative; flex: 0 0 0; z-index: 2; touch-action: none; outline: none; }
  .rz.placed { position: absolute; }
  .rz.x { width: 0; cursor: col-resize; }
  .rz.y { height: 0; cursor: row-resize; }
  /* The grip. */
  .rz::before { content: ''; position: absolute; }
  .rz.x::before { top: 0; bottom: 0; left: -5px; width: 10px; }
  .rz.y::before { left: 0; right: 0; top: -5px; height: 10px; }
  /* The line that shows under the pointer. */
  .rz::after { content: ''; position: absolute; background: var(--link); opacity: 0; transition: opacity 0.12s 0.08s; }
  .rz.x::after { top: 0; bottom: 0; left: -1px; width: 3px; }
  .rz.y::after { left: 0; right: 0; top: -1px; height: 3px; }
  .rz:hover::after, .rz:focus-visible::after, .rz.dragging::after { opacity: 1; }
  @media (prefers-reduced-motion: reduce) { .rz::after { transition: none; } }
</style>
