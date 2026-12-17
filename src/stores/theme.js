/** The background color chosen in Settings > Display, remembered per viewer. main-svelte.js imports it before the app draws. */
import { writable } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';
import { THEME_KEY, parseTheme, applyTheme } from '$lib/theme.js';

export const theme = writable(parseTheme(readString(THEME_KEY)));
theme.subscribe((id) => applyTheme(id));

export function setTheme(id) {
  const next = parseTheme(id);
  write(THEME_KEY, next);
  theme.set(next);
}
