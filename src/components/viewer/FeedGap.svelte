<!--
  FeedGap.svelte - the Timeline feed's "nothing written" line for a run of days
  without ink. Split out of TimelineFeed.svelte (v4.0.0, no behaviour change).
-->
<script>
  export let label = '';
</script>

<div class="tf-empty">
  <i></i>
  <span>{label}</span>
  <i></i>
</div>

<style>
  .tf-empty {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 4px 0 30px;
    font-size: 12.5px;
    color: var(--text-soft);
  }
  .tf-empty i { flex: 1; height: 1px; background: var(--rule-soft); }
</style>
