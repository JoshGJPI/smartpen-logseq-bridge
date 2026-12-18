<!--
  TagChip.svelte — one tag as a chip (v3.1.0 page tags; Field Book look).

  A project is its number in bold mono inside a solid outline, the most prominent
  thing in its row; its name never goes inside the chip. PRELIMINARY, the
  placeholder project (v4.6.0), is the same shape, dashed, in the attention color,
  so it never reads as a real number. People and topics are quieter: plain text
  with a light outline (person) or a light tint (topic); the type and the label
  come from tagInfo (v3.22.0), so the chip for `tom` reads "Tom". A suggested
  number is light and dashed, with a tick (add as a tag) and a cross (dismiss for
  this page). `size="heading"` (23 px) is for the head of a group or a page. `onRemove` adds a × ; `onClick` makes the whole chip a toggle
  (filters), with `on` for a chosen filter and `count` for a small number after
  the name. `projectLabel="name"` (v5.1.0, the Timeline's View ▾ choice, lib/project-label.js) shows a
  project number's name instead of the number, in the same outline (the number when it has no name; both in
  the tooltip).
-->
<script>
  import { tagTypeOf, tagLabel, isPlaceholderProject } from '$lib/tags.js';
  import { projectChipText } from '$lib/project-label.js';
  import { tagInfo } from '$stores/tags.js';
  import Icon from '../ui/Icon.svelte';

  export let tag;
  export let suggested = false;
  export let on = false;
  /** Small count after the name (filter chips). */
  export let count = null;
  export let onRemove = null;
  /** Makes the name part of a removable chip a link (the × stays a separate button). */
  export let onOpenName = null;
  export let onClick = null;
  /** A link-style chip (v4.0.3): opens something, so it is no toggle (no aria-pressed). */
  export let onOpen = null;
  export let onAccept = null;
  export let onDismiss = null;
  export let disabled = false;
  /** 'normal' | 'heading' (a group head, a tag's own page). */
  export let size = 'normal';
  /** Tooltip; defaults to the label (and the tag, when they differ). */
  export let title = '';
  /** 'number' | 'name': how a project number reads (the Timeline's choice). */
  export let projectLabel = 'number';

  $: type = tagTypeOf(tag, $tagInfo);
  $: proj = projectChipText(tag, $tagInfo, projectLabel);
  $: label = proj ? proj.text : tagLabel(tag, $tagInfo);
  $: named = !!(proj && proj.named);
  $: pre = isPlaceholderProject(tag);
  $: tip = title || (proj ? proj.title : label !== tag ? `${label} (${tag})` : tag);
</script>

{#if onClick || onOpen}
  <button
    type="button"
    class="tg"
    class:p={type === 'project'}
    class:pp={type === 'person'}
    class:pre
    class:named
    class:on
    class:link={!!onOpen}
    class:head={size === 'heading'}
    aria-pressed={onOpen ? undefined : on}
    {disabled}
    title={tip}
    on:click={onOpen || onClick}
  >{label}{#if count != null}<small>{count}</small>{/if}{#if on}<span class="x" aria-hidden="true"><Icon name="close" size={12} /></span>{/if}</button>
{:else}
  <span class="tg" class:p={type === 'project'} class:pp={type === 'person'} class:pre class:named class:s={suggested} class:head={size === 'heading'} title={tip}>
    {#if onOpenName}
      <button type="button" class="nm" {disabled} title="Open {label}'s page" on:click|stopPropagation={onOpenName}>{label}</button>
    {:else}{label}{/if}{#if count != null}<small>{count}</small>{/if}
    {#if onRemove}
      <button type="button" class="x" {disabled} aria-label="Remove tag {label}" title="Remove" on:click|stopPropagation={onRemove}><Icon name="close" size={12} /></button>
    {/if}
    {#if suggested && onAccept}
      <button type="button" class="ok" {disabled} aria-label="Add {tag} as a tag" title="Add as a tag" on:click|stopPropagation={onAccept}><Icon name="check" size={13} /></button>
    {/if}
    {#if suggested && onDismiss}
      <button type="button" class="no" {disabled} aria-label="Dismiss {tag} for this page" title="Dismiss for this page" on:click|stopPropagation={onDismiss}><Icon name="close" size={12} /></button>
    {/if}
  </span>
{/if}

<style>
  .tg {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    padding: 0 6px;
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: var(--hover);
    color: var(--text);
    font-family: inherit;
    font-size: 12.5px;
    line-height: 18px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: middle;
  }
  .tg.pp { background: none; border-color: var(--rule); }
  /* The number: square corners, mono bold, a full-strength outline. Overpass Mono sits high, so it gets a nudge. */
  .tg.p {
    padding: 1px 6px 0; border: 1.5px solid var(--text); border-radius: 0; background: none; color: var(--text);
    font-family: var(--font-mono); font-size: 13px; font-weight: 700; line-height: 17px; letter-spacing: -0.01em;
  }
  /* A project shown by its name: the number's outline, in the body face (a name in mono bold reads as a code). */
  .tg.p.named { font-family: var(--font-body); font-size: 12.5px; font-weight: 600; letter-spacing: 0; padding: 0 6px; line-height: 18px; }
  .tg.pre { border: 1.5px dashed var(--attention); color: var(--attention); }
  .tg.s { border: 1.5px dashed var(--bar); color: var(--text-soft); font-weight: 600; padding-right: 2px; }

  .tg.head { padding: 2px 10px; border-width: 1.5px; font-family: var(--font-head); font-size: 23px; font-weight: 600; line-height: 30px; }
  .tg.p.head { padding: 4px 10px 0; border-width: 2px; font-family: var(--font-mono); font-weight: 700; }

  button.tg { cursor: pointer; }
  button.tg:hover:not(:disabled) { background: var(--select); }
  button.tg.link:hover:not(:disabled) { text-decoration: underline; }
  button.tg:focus-visible { outline-offset: 1px; }
  button.tg.on { background: var(--select); box-shadow: inset 0 0 0 1px var(--link); border-color: var(--link); color: var(--link); }
  small { font-family: var(--font-body); font-size: 12px; font-weight: 400; letter-spacing: 0; color: var(--text-soft); }

  .nm { padding: 0; border: none; background: none; color: inherit; font: inherit; letter-spacing: inherit; cursor: pointer; }
  .nm:hover:not(:disabled) { text-decoration: underline; }
  .nm:focus-visible { outline-offset: -1px; }
  .x, .ok, .no {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-soft);
    cursor: pointer;
  }
  button.x:hover:not(:disabled) { color: var(--text); }
  .on .x { color: inherit; }
  .ok, .no { width: 18px; height: 16px; border-radius: 2px; }
  .ok { color: var(--success); }
  .ok:hover:not(:disabled) { background: var(--success); color: var(--paper); }
  .no:hover:not(:disabled) { background: var(--select); color: var(--text); }
  button:disabled { cursor: default; opacity: 0.5; }
</style>
