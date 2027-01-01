<!--
  PlannerField.svelte: make one notebook a dated planner, in Settings → Notebooks (lib/planner.js has the rules).

  "Set up as planner…" starts from the year, which fills in everything else the way Neo prints it; each start can then be
  corrected. Every change is saved at once, like the notebook's type, and the line under the fields says which dates
  the pages get, to check against the book.
-->
<script>
  import TextButton from '../ui/TextButton.svelte';
  import { planners, setNotebookPlanner } from '$stores/planners.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { defaultPlanner, normalizePlanner, plannerPage, mondayOf, weekCount, monthCount } from '$lib/planner.js';
  import { dayLabel } from '$lib/timeline.js';
  import { notebookName } from '$utils/formatting.js';
  import { bookAliases } from '$stores/book-aliases.js';

  export let bookKey;

  let open = false;
  let problem = '';

  $: planner = $planners[bookKey] || null;
  $: name = notebookName(bookKey, $bookAliases);

  /** The year named by the notebook ("2027 Planner"), else this one. */
  function startYear() {
    const m = name.match(/\b(20\d\d)\b/);
    return m ? Number(m[1]) : new Date().getFullYear();
  }

  async function start() {
    open = true;
    await save(defaultPlanner(startYear()));
  }

  async function save(next) {
    problem = '';
    const ok = !!normalizePlanner(next);
    if (!ok) problem = 'Those dates don’t fit the planner’s year; nothing was changed.';
    else if (!(await setNotebookPlanner(bookKey, next))) problem = 'Not saved. See the activity log.';
  }

  /** A field's change → the record. A refused value goes back to what is stored. */
  async function change(field, e) {
    const el = e.currentTarget;
    const value = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value;
    const at = { weekPage: planner.weekPage, monthPage: planner.monthPage, monthStart: planner.monthStart };
    if (field === 'year') await save({ ...defaultPlanner(value), ...at });
    else if (field === 'firstMonday') await save({ ...planner, firstMonday: value ? mondayOf(value) : '' });
    else await save({ ...planner, [field]: value });
    el.value = ($planners[bookKey] || {})[field] ?? '';
  }

  const long = (d) => dayLabel(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const monthLong = (m) => dayLabel(`${m}-01`, { month: 'long', year: 'numeric' });
  function summaryOf(p) {
    const lastWeek = p.weekPage + weekCount(p) * 2 - 1;
    const weeks = `Weeks: P${p.weekPage} starts ${long(p.firstMonday)}, P${lastWeek} ends ${long(plannerPage(p, lastWeek).to)}.`;
    const n = monthCount(p);
    if (!n) return weeks;
    return `${weeks} Months: P${p.monthPage} is ${monthLong(p.firstMonth)}, P${p.monthPage + n * 2 - 1} is ${monthLong(plannerPage(p, p.monthPage + n * 2 - 1).month)}.`;
  }
</script>

<div class="pf">
  {#if !planner}
    <TextButton tone="link" disabled={!$dataFolderReady} on:click={start}
      title="Give this notebook's week and month pages their dates">Set up as planner…</TextButton>
  {:else}
    <TextButton tone="link" aria-expanded={open} on:click={() => (open = !open)}>Planner {planner.year}</TextButton>
    {#if open}
      <div class="pf-grid" role="group" aria-label="Planner dates for {name}">
        <label>Year <input type="number" min="2000" max="2199" value={planner.year} on:change={(e) => change('year', e)} /></label>
        <label>First week page <input type="number" min="1" max="9999" value={planner.weekPage} on:change={(e) => change('weekPage', e)} /></label>
        <label>Its Monday <input type="date" value={planner.firstMonday} on:change={(e) => change('firstMonday', e)} /></label>
        <label>First month page <input type="number" min="1" max="9999" value={planner.monthPage ?? ''} placeholder="None" on:change={(e) => change('monthPage', e)} /></label>
        <label>Its month <input type="month" value={planner.firstMonth} on:change={(e) => change('firstMonth', e)} /></label>
        <label>Month columns start on
          <select value={planner.monthStart} on:change={(e) => change('monthStart', e)}>
            <option value="mon">Monday</option><option value="sun">Sunday</option>
          </select></label>
      </div>
      <p>{summaryOf(planner)}</p>
      <TextButton tone="soft" on:click={() => setNotebookPlanner(bookKey, null)} title="Forget these dates. Its pages don't change">Not a planner</TextButton>
    {/if}
  {/if}
  {#if problem}<p class="bad" role="alert">{problem}</p>{/if}
</div>

<style>
  .pf { padding: 0 6px 4px 31px; }
  .pf-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin: 4px 0 6px; }
  label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--text-secondary); }
  input, select {
    min-width: 0; padding: 3px 6px; font: inherit; font-size: 12.5px; background: var(--bg-primary); color: var(--text-primary);
    border: 1px solid var(--border); border-radius: var(--radius);
  }
  p { margin: 0 0 4px; font-size: 12.5px; color: var(--text-secondary); }
  .bad { color: var(--error); }
</style>
