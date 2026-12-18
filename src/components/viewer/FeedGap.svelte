<!--
  FeedGap.svelte - the Timeline feed's "nothing written" line for a run of days
  without ink. Split out of TimelineFeed.svelte (v4.0.0, no behaviour change).
-->
<script>
  import MarginRow from '../ui/MarginRow.svelte';

  export let label = '';
</script>

<MarginRow><p>{label}</p></MarginRow>

<style>
  p { margin: 6px 0 18px; font-size: 13.5px; color: var(--text-soft); }
</style>
