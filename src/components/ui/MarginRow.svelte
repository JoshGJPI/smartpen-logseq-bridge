<!--
  MarginRow.svelte: one row of a MarginPage. Slot `margin`: the right-aligned column left of the red line (a day
  number, a count, a task box). Default slot: the content.

  Props: rule (a ruled line under the row), align ('start' | 'center' | 'baseline').
-->
<script>
  export let rule = false;
  export let align = 'start';
</script>

<div class="margin-row" class:rule style:align-items={align}>
  <div class="m"><slot name="margin" /></div>
  <div class="c"><slot /></div>
</div>

<style>
  .margin-row { display: grid; grid-template-columns: var(--margin-col) minmax(0, 1fr); }
  .margin-row.rule { border-bottom: 1px solid var(--rule); }
  .m { min-width: 0; padding-right: 16px; text-align: right; }
  .c { min-width: 0; padding-left: 24px; }
</style>
