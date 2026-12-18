<!--
  ScopeNote.svelte — under a feed strip, why a page was NOT narrowed to the tag filter's blocks
  (v4.0.0, V4-25 f / TL-04). It used to sit inside the strip's zoom button, with nothing to click.
  Now each reason is a line under the strip, and the one with a fix offers it: a page whose lines
  aren't linked to ink opens the existing Relink dialog (stores/relink.js openRelink).
  `why` is timeline-tags.js scopedStrokes' reason (or blockInk's, which adds 'changed', v4.10.0);
  'scoped' and 'no-tag' say nothing.
-->
<script>
  import { openRelink } from '$stores/relink.js';

  export let why = null;
  export let book;
  export let pageId;

  $: text = why === 'untrusted' ? 'Not narrowed: this page’s lines aren’t linked to its ink.'
    : why === 'untranscribed' ? 'Not narrowed: this page isn’t transcribed yet.'
      : why === 'whole-page' ? 'Tag not written on this page: the whole page counts.'
        : why === 'unreadable' ? 'Not narrowed: this page couldn’t be read.'
          : why === 'changed' ? 'Not narrowed: this block isn’t at that line any more. Rescan to update.' : '';
</script>

{#if text}
  <div class="sn" role="note">
    <span>{text}</span>
    {#if why === 'untrusted'}
      <button type="button" on:click={() => openRelink(book, pageId)}
        title="Link this page's lines to its ink, so the filter can narrow it to the tag's blocks">Relink…</button>
    {/if}
  </div>
{/if}

<style>
  .sn {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border-top: 1px solid color-mix(in srgb, var(--attention) 35%, transparent);
    background: var(--attention-fill);
    font-size: 12px;
    color: var(--attention);
  }
  .sn span { flex: 1; min-width: 0; }
  button {
    flex-shrink: 0;
    padding: 2px 10px;
    border: 1px solid var(--attention);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--attention);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover { background: var(--attention-fill); }
</style>
