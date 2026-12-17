<!-- ThemePicker.svelte: the background color (Settings > Display). Each choice shows its own page, sheet and text colors. -->
<script>
  import { THEMES } from '$lib/theme.js';
  import { theme, setTheme } from '$stores/theme.js';
</script>

<fieldset>
  <legend>Background color</legend>
  <div class="opts">
    {#each THEMES as t (t.id)}
      <label class:on={$theme === t.id}>
        <input type="radio" name="theme" value={t.id} checked={$theme === t.id} on:change={() => setTheme(t.id)} />
        <span class="sw {t.id}" aria-hidden="true"><i>Aa</i></span>
        <span class="name">{t.label}</span>
        <span class="hint">{t.hint}</span>
      </label>
    {/each}
  </div>
  <p>Changes at once, in every view. Ink stays dark. Printing is always on white.</p>
</fieldset>

<style>
  fieldset { margin: 0 0 22px; padding: 0 0 18px; border: none; border-bottom: 1px solid var(--rule); }
  legend { margin-bottom: 8px; padding: 0; font-size: 14px; font-weight: 600; }
  .opts { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
  label { position: relative; display: flex; flex-direction: column; padding: 6px 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); cursor: pointer; }
  label:hover { background: var(--hover); }
  label.on { border-color: var(--text); box-shadow: inset 0 -3px 0 var(--cover); }
  label:focus-within { outline: 2px solid var(--link); outline-offset: 2px; }
  input { position: absolute; opacity: 0; pointer-events: none; }
  .name { margin-top: 6px; font-size: 13.5px; font-weight: 600; }
  .hint { font-size: 12px; color: var(--text-soft); }
  p { margin: 10px 0 0; font-size: 12.5px; color: var(--text-soft); }
  /* Samples of every theme at once, so these are written out (theme.test.js keeps them equal to theme.css). */
  .sw { display: flex; align-items: flex-end; justify-content: flex-end; height: 46px; border: 1px solid var(--rule); background: var(--sw-page); }
  .sw i { width: 62%; height: 78%; padding: 2px 6px; background: var(--sw-paper); color: var(--sw-ink); font: 600 17px/1.6 var(--font-head); }
  .white { --sw-page: #F7FAF7; --sw-paper: #FFFFFF; --sw-ink: #1A1A2E; }
  .grey { --sw-page: #D3D8D7; --sw-paper: #E0E4E2; --sw-ink: #1A1A2E; }
  .stone { --sw-page: #D9D4CA; --sw-paper: #E6E1D8; --sw-ink: #1A1A2E; }
  .oat { --sw-page: #E8DDC7; --sw-paper: #F1E9D8; --sw-ink: #1A1A2E; }
  .kraft { --sw-page: #DCC7A2; --sw-paper: #E6D5B5; --sw-ink: #1A1A2E; }
</style>
