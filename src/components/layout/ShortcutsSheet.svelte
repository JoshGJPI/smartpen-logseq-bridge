<!--
  ShortcutsSheet.svelte: the Keyboard shortcuts sheet (v4.0.0, V4-24). Opened with `?` (App.svelte) or
  from Settings; drawn from lib/shortcuts.js SHORTCUT_GROUPS, the one list of keys, grouped
  Everywhere / Library reader / Editor / Dialogs. Mounted once in App, after everything else, so it
  shows over Settings when opened from there.
-->
<script>
  import Dialog from '../dialog/Dialog.svelte';
  import { shortcutsOpen } from '$stores/ui.js';
  import { SHORTCUT_GROUPS, combosText } from '$lib/shortcuts.js';
</script>

{#if $shortcutsOpen}
  <Dialog title="Keyboard shortcuts" subtitle="None of these act while you type in a field or a dialog is open."
    width="860px" on:close={() => shortcutsOpen.set(false)}>
    <div class="groups">
      {#each SHORTCUT_GROUPS as g (g.id)}
        <section class="group" aria-labelledby="sc-{g.id}">
          <h3 id="sc-{g.id}">{g.title}</h3>
          <dl>
            {#each g.items as item}
              <dt aria-label={combosText(item.combos)}>
                {#each item.combos as combo, ci}
                  {#if ci}<span class="sep">/</span>{/if}
                  {#each combo as key}<kbd>{key}</kbd>{/each}
                {/each}
              </dt>
              <dd>{item.label}</dd>
            {/each}
          </dl>
        </section>
      {/each}
    </div>
  </Dialog>
{/if}

<style>
  .groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px 22px; }
  h3 { margin: 0 0 6px; font-size: 0.78rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-secondary); }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 5px 10px; margin: 0; align-items: baseline; }
  dt { display: flex; flex-wrap: wrap; gap: 3px; align-items: center; white-space: nowrap; }
  dd { margin: 0; font-size: 0.82rem; }
  kbd {
    min-width: 20px; padding: 1px 5px; border: 1px solid var(--border); border-bottom-width: 2px; border-radius: 4px;
    background: var(--bg-secondary); font: inherit; font-size: 0.75rem; text-align: center;
  }
  .sep { color: var(--text-secondary); font-size: 0.75rem; }
</style>
