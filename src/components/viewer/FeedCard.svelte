<!--
  FeedCard.svelte — one sitting in the Timeline feed.

  A sitting is every stroke chained by pauses of 20 minutes or less, across
  however many pages it touched (see daySessions). The card shows one FeedPart
  per page, in the order they were first written on, so a meeting that turned
  two pages reads as one card with two strips rather than two cards.

  Every card has one header for the sitting (TL-10, deferred past Wave 3): "Sitting · time · length ·
  strokes" (its tooltip says what a sitting is) and one ⋯ with Load sitting and Print, so the
  sitting's actions sit at one depth whatever its page count. A one-page card's header is slim; a
  multi-page one also names the pages, and each part heads itself with its page and share of the
  strokes. A page's own ⋯ holds only Show the whole page.
  Load lives in an overflow (package C): Open page is the card's one plain
  action; editing is the deliberate step.

  v4.0.0 (V4-25): Open page hands the feed the sitting too (it remembers the card
  for Back), and a card whose sitting answers `timelineFocus` scrolls itself to
  the middle and is outlined for a moment (claimed once per request).
-->
<script>
  import FeedPart from './FeedPart.svelte';
  import OverflowMenu from './OverflowMenu.svelte';
  import { addToPrintList } from '$stores/print.js';
  import { formatDuration, SITTING_TITLE } from '$lib/timeline-feed.js';
  import { bookAliases } from '$stores';
  import { notebookName, pageLabel } from '$utils/formatting.js';
  import { tick } from 'svelte';
  import { timelineFocus, claimTimelineFocus } from '$stores/timeline.js';
  import { sessionMatchesFocus, focusFresh } from '$lib/timeline-place.js';

  /** A session from daySessions(). */
  export let session;
  /** Map "book/pageId" → indexPageStrokes() result, for the day's pages. */
  export let pages;
  export let onOpen = () => {};
  export let onLoad = async () => {};

  let loading = false;
  let el;
  let outlined = false;

  // Open page with the sitting, so the feed can come back to this card.
  const openPart = (part) => onOpen(part, session);

  $: answer($timelineFocus, shown.length > 0);
  function answer(f, drawn) {
    if (!drawn || !focusFresh(f) || !sessionMatchesFocus(session, f) || !claimTimelineFocus(f.n)) return;
    outlined = true;
    tick().then(() => el && el.scrollIntoView({ block: 'center' }));
    setTimeout(() => { outlined = false; }, 2600);
  }

  // What a sitting is (TL-10): the card's meta line and the rail's time say it on hover.
  const SITTING_HINT = SITTING_TITLE;

  const clock = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const strokesLabel = (n) => `${n.toLocaleString()} stroke${n === 1 ? '' : 's'}`;
  const bookName = (book, aliases) => notebookName(book, aliases);

  // A part whose page couldn't be read is left out rather than drawn empty.
  $: shown = session.parts.filter((p) => pages.get(`${p.book}/${p.pageId}`));

  $: start = clock(session.startTime);
  $: end = clock(session.endTime);
  $: timeMeta = `${start === end ? start : `${start} – ${end}`} · `
    + `${formatDuration(session.endTime - session.startTime)} · ${strokesLabel(session.count)}`;

  // "JPI Dotted · P149, P167" — pages grouped under their notebook, in the
  // order the sitting reached each notebook.
  $: multiTitle = groupedTitle(shown, $bookAliases);

  function groupedTitle(parts, aliases) {
    const groups = [];
    for (const p of parts) {
      const last = groups[groups.length - 1];
      if (last && last.book === p.book) last.ids.push(p.pageId);
      else groups.push({ book: p.book, ids: [p.pageId] });
    }
    return groups.map((g) => `${bookName(g.book, aliases)} · P${g.ids.join(', P')}`).join(' + ');
  }

  $: loadItem = {
    label: loading ? 'Loading…' : 'Load sitting into Editor',
    title: 'The rest of each page comes along as grey context',
    disabled: loading,
    onSelect: load
  };
  $: printItem = {
    label: shown.length > 1 ? `Add ${shown.length} pages to print list` : 'Add page to print list',
    onSelect: () => addToPrintList(shown.map((p) => ({ book: p.book, pageId: p.pageId })))
  };

  async function load() {
    if (loading) return;
    loading = true;
    try {
      await onLoad(session);
    } finally {
      loading = false;
    }
  }
</script>

<article class="fc" class:outlined bind:this={el}>
  {#if shown.length > 0}
    <header class="fc-head" class:slim={shown.length === 1}>
      <div class="fc-id">
        {#if shown.length > 1}<div class="fc-title">{multiTitle}</div>{/if}
        <div class="fc-meta" title={SITTING_HINT}>
          <span class="fc-kind">Sitting</span> · {timeMeta}{shown.length > 1 ? ` · ${shown.length} pages` : ''}
        </div>
      </div>
      <OverflowMenu items={[loadItem, printItem]} label="More for this sitting" />
    </header>
    {#each shown as part, i (`${part.book}/${part.pageId}`)}
      <FeedPart
        {part}
        page={pages.get(`${part.book}/${part.pageId}`)}
        title={pageLabel(part.book, part.pageId, $bookAliases)}
        meta={shown.length > 1 ? `${clock(part.firstStart)} · ${strokesLabel(part.count)}` : ''}
        divided={i > 0}
        onOpen={openPart}
      />
    {/each}
  {/if}
</article>

<style>
  .fc {
    flex: 1;
    min-width: 0;
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: 0;
    overflow: hidden;
    box-shadow: none;
    transition: box-shadow 0.4s, border-color 0.4s;
  }
  /* The card you came back to, or the sitting asked for from the Library (V4-25). */
  .fc.outlined { border-color: var(--link); box-shadow: 0 0 0 3px color-mix(in srgb, var(--link) 35%, transparent); }

  .fc-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    background: var(--page);
    border-bottom: 1px solid var(--rule);
  }

  .fc-id {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .fc-title,
  .fc-meta {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fc-title {
    font-size: 13.5px;
    font-weight: 650;
    color: var(--text);
  }

  .fc-head.slim { padding: 5px 12px; }
  .fc-kind { font-weight: 600; color: var(--text); }

  .fc-meta {
    font-size: 12px;
    color: var(--text-soft);
    font-variant-numeric: tabular-nums;
  }

</style>
