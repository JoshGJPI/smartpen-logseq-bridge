/**
 * The tag page's Blocks view (v4.10.0): 'text' (each block's lines) or 'ink' (each
 * block's strokes, components/tags/TagBlockInk.svelte). Session only, one choice for
 * every tag page.
 */
import { writable } from 'svelte/store';

/** @type {import('svelte/store').Writable<'text'|'ink'>} */
export const tagBlocksView = writable('text');
