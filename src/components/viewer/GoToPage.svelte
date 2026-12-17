<!--
  GoToPage.svelte — the Go to page box ("42", "P42", "151b"). One is on screen at a time: at the top of the pages
  panel, in the reader's toolbar while that panel is folded, or in focus mode's bar. G in the reader puts the cursor in
  whichever it is (`goToPageFocus`).
-->
<script>
  import { onMount } from 'svelte';
  import { goToPageFocus } from '$stores/viewer.js';

  /** (text) => boolean: false when no such page. */
  export let onGoTo = () => true;
  /** Underlined, with no frame. */
  export let compact = false;

  let text = '';
  let el;
  let notFound = false;

  // A count rather than a flag, so G works again after the box was left. Only presses after this box appeared.
  let seen = $goToPageFocus;
  let mounted = false;
  onMount(() => { mounted = true; });
  $: if (mounted && $goToPageFocus !== seen) {
    seen = $goToPageFocus;
    take();
  }
  // Not in a hidden copy (the pages panel behind focus mode).
  function take() {
    const box = el;
    if (box && box.offsetParent !== null) { box.focus(); box.select(); }
  }

  function submit() {
    if (!text.trim()) return;
    notFound = !onGoTo(text);
    if (!notFound) { text = ''; el.blur(); }
  }

  function onKey(e) {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    else if (e.key === 'Escape') { e.preventDefault(); text = ''; notFound = false; e.currentTarget.blur(); }
  }
</script>

<form class="go" class:compact on:submit|preventDefault={submit}>
  <input type="text" class:bad={notFound} bind:value={text} bind:this={el} on:input={() => (notFound = false)} on:keydown={onKey}
    placeholder="Go to page" aria-label="Go to page" aria-invalid={notFound}
    title={notFound ? 'No such page in this notebook' : 'Page number, e.g. 42 or 151b (G)'} size="9" />
  {#if notFound}<span class="go-no" role="status">No such page</span>{/if}
</form>

<style>
  .go { flex: none; display: flex; align-items: center; gap: 8px; }
  input {
    width: 96px; padding: 4px 8px; border: 1px solid var(--rule); border-radius: var(--radius);
    background: var(--paper); color: var(--text); font-size: 13px;
  }
  .compact input { width: 84px; padding: 3px 2px; border-width: 0 0 1px; border-radius: 0; border-color: var(--text-soft); background: none; }
  input::placeholder { color: var(--text-soft); opacity: 1; }
  input:focus { border-color: var(--link); }
  input.bad { border-color: var(--destructive); }
  .go-no { font-size: 12px; color: var(--destructive); white-space: nowrap; }
</style>
