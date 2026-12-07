<!--
  TagChip.svelte — one tag as a pill (v3.1.0 page tags; mockups 1–7).

  Topics are grey, project numbers teal, people violet (v3.22.0: the type and
  the label come from tagInfo, so the chip for `tom` reads "Tom"); PRELIMINARY,
  the placeholder project (v4.6.0), is a dashed amber chip in capitals so it
  never reads as a real number; a suggested
  project number is a dashed amber chip with ✓ (add as a tag) and ✕ (dismiss
  for this page). `onRemove` adds a × ; `onClick` makes the whole chip a toggle
  (filters), with `on` for a chosen filter and `count` for a small number after
  the name.
-->
<script>
  import { tagTypeOf, tagLabel, isPlaceholderProject } from '$lib/tags.js';
  import { tagInfo } from '$stores/tags.js';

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
  /** Tooltip; defaults to the label (and the tag, when they differ). */
  export let title = '';

  $: type = tagTypeOf(tag, $tagInfo);
  $: label = tagLabel(tag, $tagInfo);
  $: pre = isPlaceholderProject(tag);
  $: tip = title || (label !== tag ? `${label} (${tag})` : tag);
</script>

{#if onClick || onOpen}
  <button
    type="button"
    class="tg"
    class:p={type === 'project'}
    class:pp={type === 'person'}
    class:pre
    class:on
    class:link={!!onOpen}
    aria-pressed={onOpen ? undefined : on}
    {disabled}
    title={tip}
    on:click={onOpen || onClick}
  >{label}{#if count != null}<small>{count}</small>{/if}{#if on}<span class="x" aria-hidden="true">×</span>{/if}</button>
{:else}
  <span class="tg" class:p={type === 'project'} class:pp={type === 'person'} class:pre class:s={suggested} title={tip}>
    {#if onOpenName}
      <button type="button" class="nm" {disabled} title="Open {label}'s page" on:click|stopPropagation={onOpenName}>{label}</button>
    {:else}{label}{/if}{#if count != null}<small>{count}</small>{/if}
    {#if onRemove}
      <button type="button" class="x" {disabled} aria-label="Remove tag {label}" title="Remove" on:click|stopPropagation={onRemove}>×</button>
    {/if}
    {#if suggested && onAccept}
      <button type="button" class="ok" {disabled} aria-label="Add {tag} as a tag" title="Add as a tag" on:click|stopPropagation={onAccept}>✓</button>
    {/if}
    {#if suggested && onDismiss}
      <button type="button" class="no" {disabled} aria-label="Dismiss {tag} for this page" title="Dismiss for this page" on:click|stopPropagation={onDismiss}>✕</button>
    {/if}
  </span>
{/if}

<style>
  .tg {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    padding: 1px 8px;
    border: 1px solid transparent;
    border-radius: 99px;
    background: #eef0f3;
    color: #555;
    font-size: 11.5px;
    line-height: 1.5;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: inherit;
  }
  .tg.p { background: #e3f5f2; color: #0f766e; font-weight: 600; font-variant-numeric: tabular-nums; }
  .tg.pp { background: #f1ebfb; color: #6a3fa8; font-weight: 600; }
  .tg.pre { background: #fff6e0; color: #8a5a00; border: 1px dashed #d9a640; font-weight: 700; letter-spacing: 0.04em; }
  .tg.s { background: #fff8e1; color: #9a6700; border: 1px dashed #e0b84a; font-weight: 600; padding-right: 3px; }
  button.tg { cursor: pointer; }
  button.tg:hover:not(:disabled) { filter: brightness(0.95); }
  button.tg.link:hover:not(:disabled) { text-decoration: underline; }
  button.tg:focus-visible { outline: 2px solid #4a7cf7; outline-offset: 1px; }
  button.tg.on { outline: 2px solid #4a7cf7; outline-offset: -1px; background: #eef3ff; color: #2c56c4; }
  small { opacity: 0.6; font-size: 10.5px; font-weight: 400; }

  .nm { padding: 0; border: none; background: none; color: inherit; font: inherit; cursor: pointer; }
  .nm:hover:not(:disabled) { text-decoration: underline; }
  .nm:focus-visible { outline: 2px solid #4a7cf7; outline-offset: 1px; border-radius: 3px; }
  .x, .ok, .no {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .x { opacity: 0.5; font-size: 12px; margin-left: 1px; }
  .x:hover:not(:disabled) { opacity: 1; }
  .ok, .no { width: 17px; height: 17px; border-radius: 50%; font-size: 10px; }
  .ok { background: #2f7d4f; color: #fff; }
  .ok:hover:not(:disabled) { background: #25663f; }
  .no { background: rgba(0, 0, 0, 0.07); color: #7a5200; }
  .no:hover:not(:disabled) { background: rgba(0, 0, 0, 0.18); }
  button:disabled { cursor: default; opacity: 0.5; }
</style>
