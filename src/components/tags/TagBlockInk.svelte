<!--
  TagBlockInk.svelte — one block of a tag's page drawn as ink (v4.10.0, the Blocks
  list's Ink view). The Timeline's own FeedPart draws it: the block's strokes in
  ink, from every day they were written, cut into strips around them; the rest
  of the page grey; a click shows the whole page. A whole-page entry is the page's
  ink. Which strokes are the block's is lib/timeline-tags.js `blockInk()`, the
  Timeline tag filter's rule for one block.

  The page is read only while the card is near the screen (an IntersectionObserver,
  through the list's shared feed-pages loader, never the reader's page cache) and
  let go when it scrolls far away, holding its height so the list doesn't jump.
-->
<script>
  import { onMount, onDestroy } from 'svelte';
  import FeedPart from '../viewer/FeedPart.svelte';
  import { indexPageStrokes } from '$lib/timeline-feed.js';
  import { blockInk } from '$lib/timeline-tags.js';
  import { isTrustworthyTranscript } from '$lib/viewer/ink-text.js';
  import { tagInfo, tagBlocks } from '$stores/tags.js';

  /** A tagBlockEntries() entry. */
  export let entry;
  export let tag;
  /** createFeedPageLoader() shared by the list. */
  export let loader;
  export let title = '';
  export let meta = '';
  export let onOpen = () => {};

  const NEAR = '120% 0px';
  const PLACEHOLDER = 140;

  let el;
  let near = false;
  let status = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
  let doc = null;
  let held = false;   // a page written since is read again: the list remounts the cards with a new loader
  let measured = 0;
  let token = 0;
  let observer = null;

  $: book = String(entry.record.book);
  $: pageId = entry.record.pageId != null ? String(entry.record.pageId) : String(entry.record.page);

  $: if (near && status === 'idle') load();
  $: if (!near && (status === 'ready' || status === 'error')) unload();

  async function load() {
    const my = ++token;
    status = 'loading';
    held = true;
    try {
      const d = await loader.acquire(book, pageId);
      if (my !== token) return;
      doc = d;
      status = d ? 'ready' : 'error';
    } catch {
      if (my === token) status = 'error';
    }
  }

  function unload() {
    if (el && status === 'ready') measured = el.offsetHeight;
    token += 1;
    if (held) loader.release(book, pageId);
    held = false;
    doc = null;
    status = 'idle';
  }

  $: correction = (($tagBlocks || {})[`${book}/${pageId}`] || {})[tag] || null;
  $: ink = doc ? blockInk(doc, entry, { tag, info: $tagInfo, correction, trusted: isTrustworthyTranscript(doc) }) : null;
  $: page = doc ? { ...indexPageStrokes(doc), scopeWhy: ink && ink.why !== 'whole-page' ? ink.why : null } : null;
  $: part = doc && ink ? partOf(doc, ink.strokes) : null;

  function partOf(d, strokes) {
    const own = strokes || new Set(d.strokes || []);
    let first = Infinity;
    let last = -Infinity;
    for (const s of own) {
      const t = Number(s.startTime);
      if (!Number.isFinite(t) || t <= 0) continue;
      if (t < first) first = t;
      if (t > last) last = t;
    }
    return {
      book, pageId, strokes: own, count: own.size,
      firstStart: Number.isFinite(first) ? first : null,
      lastStart: Number.isFinite(last) ? last : null
    };
  }

  onMount(() => {
    observer = new IntersectionObserver((list) => {
      for (const e of list) near = e.isIntersecting;
    }, { rootMargin: NEAR });
    observer.observe(el);
  });

  onDestroy(() => {
    token += 1;
    if (observer) observer.disconnect();
    if (held) loader.release(book, pageId);
    held = false;
  });
</script>

<div class="tbi" bind:this={el} style:min-height={status === 'ready' ? null : `${measured || PLACEHOLDER}px`}>
  {#if status === 'ready' && part && page}
    {#if part.count === 0}
      <p class="note">No ink found for this block. <button type="button" on:click={() => onOpen(entry)}>Open the page</button></p>
    {:else}
      <FeedPart {part} {page} {title} {meta} onOpen={() => onOpen(entry)} />
    {/if}
  {:else if status === 'error'}
    <p class="note">This page couldn’t be read. <button type="button" on:click={() => { unload(); if (near) load(); }}>Try again</button></p>
  {:else}
    <p class="note dim">{title}{status === 'loading' ? ' · Loading ink…' : ''}</p>
  {/if}
</div>

<style>
  .tbi { background: var(--paper); }
  .note { margin: 0; padding: 12px; font-size: 12.5px; color: var(--text-soft); }
  .note.dim { color: var(--text-soft); }
  .note button { padding: 0; border: none; background: none; color: var(--link); font: inherit; cursor: pointer; }
  .note button:hover { text-decoration: underline; }
</style>
