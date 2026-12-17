<!--
  FeedCard.svelte: one sitting in the Timeline feed.

  A sitting is every stroke chained by pauses of 20 minutes or less, across however many pages it touched (see
  daySessions). It shows one FeedPart per page, in the order they were first written on, so a meeting that turned two
  pages reads as one sitting with two strips: the first has the sitting's start and end in the margin, a later page only
  when its ink began. The times' tooltip says what a sitting is, how long this one took and its strokes.

  Load and Print sit in each page's ⋯ (package C): opening the page is the plain action, editing the deliberate step.

  v4.0.0 (V4-25): opening a page hands the feed the sitting too (it remembers the card for Back), and a sitting that
  answers `timelineFocus` scrolls itself to the middle and is outlined for a moment (claimed once per request).
-->
<script>
  import FeedPart from './FeedPart.svelte';
  import { addToPrintList } from '$stores/print.js';
  import { formatDuration, SITTING_TITLE } from '$lib/timeline-feed.js';
  import { bookAliases } from '$stores';
  import { pageLabel } from '$utils/formatting.js';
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
  const openTask = (row) => onOpen(row, session, row);

  $: answer($timelineFocus, shown.length > 0);
  function answer(f, drawn) {
    if (!drawn || !focusFresh(f) || !sessionMatchesFocus(session, f) || !claimTimelineFocus(f.n)) return;
    outlined = true;
    tick().then(() => el && el.scrollIntoView({ block: 'center' }));
    setTimeout(() => { outlined = false; }, 2600);
  }

  const clock = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const strokesLabel = (n) => `${n.toLocaleString()} stroke${n === 1 ? '' : 's'}`;

  // A part whose page couldn't be read is left out rather than drawn empty.
  $: shown = session.parts.filter((p) => pages.get(`${p.book}/${p.pageId}`));

  $: start = clock(session.startTime);
  $: end = clock(session.endTime);
  $: timesTitle = `${start === end ? start : `${start} to ${end}`}, ${formatDuration(session.endTime - session.startTime)}, `
    + `${strokesLabel(session.count)}${shown.length > 1 ? ` on ${shown.length} pages` : ''}.\n${SITTING_TITLE}`;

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

  // A sitting over several pages says so above its own actions, since every page's ⋯ offers them.
  $: menuItems = shown.length > 1
    ? [{ separator: true }, { heading: `The whole sitting, ${shown.length} pages` }, loadItem, printItem]
    : [loadItem, printItem];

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

<article class="fc" bind:this={el}>
  {#each shown as part, i (`${part.book}/${part.pageId}`)}
    <FeedPart
      {part}
      page={pages.get(`${part.book}/${part.pageId}`)}
      title={pageLabel(part.book, part.pageId, $bookAliases)}
      start={i === 0 ? start : clock(part.firstStart)}
      end={i === 0 ? end : ''}
      timesTitle={i === 0 ? timesTitle : `The same sitting, on to this page: ${strokesLabel(part.count)} here`}
      {outlined}
      {menuItems}
      onOpen={openPart}
      onOpenTask={openTask}
    />
  {/each}
</article>

<style>
  .fc { min-width: 0; }
</style>
