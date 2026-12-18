<!--
  MarginPage.svelte: a field book page: the red double line and the column left of it. Fill it with MarginRow, which
  puts its `margin` slot left of the line and its content right of it. The line runs the full height of the content,
  so put MarginPage inside the element that scrolls, not around it. It never takes clicks.

      <div class="scroller"><MarginPage>
        <MarginRow rule><svelte:fragment slot="margin">16</svelte:fragment> … </MarginRow>
      </MarginPage></div>

  Props: margin (px left of the line; default the --margin-col token, 156 px). Set it here once: the rows inherit it.
-->
<script>
  export let margin = null;
</script>

<div class="margin-page" style={margin != null ? `--margin-col: ${margin}px` : undefined}>
  <div class="line" aria-hidden="true"></div>
  <slot />
</div>

<style>
  .margin-page { position: relative; min-height: 100%; }
  .line {
    position: absolute; top: 0; bottom: 0; left: var(--margin-col); width: 3px; pointer-events: none;
    border-left: 1px solid var(--margin); border-right: 1px solid var(--margin);
  }
</style>
