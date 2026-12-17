/**
 * The app's background colors (Settings > Display). The colors themselves are in src/styles/theme.css, one
 * `:root[data-theme='…']` block each; White is the plain `:root`. Ink and text are dark on every one. Nothing saved means
 * Oat; White is saved by name like the rest, so a chosen White stays.
 */
export const THEME_KEY = 'smartpen-theme';

/**
 * Ink around what is shown, where a CSS variable can't reach (a canvas, a thumbnail's string). See-through, so it is the
 * same quiet shade of whatever sheet is under it; on white it is --ink-context's #C3C7D4.
 */
export const CONTEXT_INK = 'rgba(55, 68, 112, 0.3)';

export const DEFAULT_THEME = 'oat';

export const THEMES = [
  { id: 'white', label: 'White', hint: 'The brightest' },
  { id: 'grey', label: 'Grey', hint: 'Cool grey' },
  { id: 'stone', label: 'Stone', hint: 'Between grey and warm' },
  { id: 'oat', label: 'Oat', hint: 'Warm and light' },
  { id: 'kraft', label: 'Kraft', hint: 'Warm, the dimmest' }
];

/** A stored or requested theme id; nothing saved, or anything unknown, is the default. */
export function parseTheme(raw) {
  return THEMES.some((t) => t.id === raw) ? raw : DEFAULT_THEME;
}

/** Put a theme on the page. White has no attribute, so nothing changes for it. */
export function applyTheme(id, root = document.documentElement) {
  if (id === 'white') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', id);
}
