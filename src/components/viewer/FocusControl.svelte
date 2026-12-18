<!--
  FocusControl.svelte — opens, runs and closes focus mode for the reader (BookViewer), and shows its bar (FocusBar)
  while it is on. The rules are lib/viewer/focus-mode.js, the state stores/focus-mode.js. Mounted while a page is open,
  so every route that leaves the page leaves focus mode with it.

  Nothing is remounted by going in or out: the pages keep their draft, hold and zoom. Only a change that would close an
  editor (hiding the transcript, or the right page it is on) goes through `settle`, the reader's unsaved-edits question.
-->
<script>
  import { onDestroy, tick } from 'svelte';
  import { clearReaderFocus } from '$stores';
  import { sketchMark } from '$stores/sketch-lines.js';
  import { focusMode, focusParts, setFocusPart } from '$stores/focus-mode.js';
  import { focusView, viewChangeDropsEdit, focusKey, focusEscape } from '$lib/viewer/focus-mode.js';
  import { isSearchShortcut } from '$lib/global-search.js';
  import { canvasSaveRequest } from '$stores/save-request.js';
  import { isSearchTabKey, modalOpen } from '$lib/left-panel.js';
  import FocusBar from './FocusBar.svelte';

  /** The reader's own view, to come back to: { contentMode, spread } */
  export let readerView;
  /** 'left' | 'right' while that page's transcript is edited, else null. */
  export let editingSide = null;
  /** A line is marked on a page shown; a page is zoomed by hand. */
  export let marked = false;
  export let zoomed = false;
  /** (fn) => result or Promise: asks about unsaved edits, closes the editor, then runs fn. */
  export let settle = (fn) => fn();
  /** The element the keys land on once a clicked button is gone. */
  export let homeEl = null;
  export let name = '';
  export let place = null;
  export let onGoTo = () => true;
  export let onFit = () => {};

  onDestroy(() => focusMode.set(false));

  /** Change what the pages show; asks first only when that would close an editor. */
  function changeView(to, apply) {
    const drops = viewChangeDropsEdit({ editingSide, toMode: to.contentMode, toSpread: to.spread });
    return Promise.resolve(drops ? settle(apply) : apply());
  }

  export function setFocus(on) {
    if (on === $focusMode) return Promise.resolve();
    return changeView(on ? focusView($focusParts) : readerView, () => {
      focusMode.set(on);
      if (editingSide == null) tick().then(() => homeEl?.focus({ preventScroll: true }));
    });
  }

  // The Save dialog (a message's Save…) lives in the header, which focus mode hides.
  let saves = $canvasSaveRequest;
  $: if ($canvasSaveRequest !== saves) {
    saves = $canvasSaveRequest;
    setFocus(false);
  }

  function togglePart(id) {
    const next = { ...$focusParts, [id]: !$focusParts[id] };
    changeView(focusView(next), () => setFocusPart(id, next[id]));
  }

  function onKey(e) {
    if (modalOpen()) return;
    const menuOpen = !!document.querySelector('[role="menu"], [role="listbox"], [role="dialog"]');
    const esc = $focusMode ? focusEscape(e, { menuOpen, marking: !!$sketchMark, marked }) : null;
    const act = esc || focusKey(e, { focus: $focusMode, editing: editingSide != null, menuOpen });
    if (!act) return;
    e.preventDefault();
    if (act === 'clear-mark') clearReaderFocus();
    else if (act === 'enter' || act === 'leave') setFocus(act === 'enter');
    else togglePart(act);
  }

  // Ctrl K belongs to the header's search field and Ctrl Shift F to the left panel's Search tab; focus mode hides
  // both: leave it, then pass the key on.
  function onKeyCapture(e) {
    if (!$focusMode || modalOpen()) return;
    if (!isSearchTabKey(e) && !isSearchShortcut(e, { editing: editingSide != null })) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { key, code, ctrlKey, metaKey, shiftKey } = e;
    setFocus(false).then(tick).then(() => {
      if (!$focusMode) window.dispatchEvent(new KeyboardEvent('keydown', { key, code, ctrlKey, metaKey, shiftKey, bubbles: true, cancelable: true }));
    });
  }
</script>

<svelte:window on:keydown|capture={onKeyCapture} on:keydown={onKey} />

{#if $focusMode}
  <FocusBar parts={$focusParts} {name} {place} {zoomed} onLeave={() => setFocus(false)} onToggle={togglePart} {onGoTo} {onFit} />
{/if}
