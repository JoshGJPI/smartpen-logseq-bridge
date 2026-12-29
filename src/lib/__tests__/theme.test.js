import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { THEMES, THEME_KEY, DEFAULT_THEME, parseTheme, applyTheme } from '$lib/theme.js';

// Vitest runs from the repo root.
const css = readFileSync(resolve('src/styles/theme.css'), 'utf8');
// `theme` null = White (`:root`); the others override some of its tokens.
const block = (id) => css.slice(css.indexOf(`:root[data-theme='${id}']`)).split('}')[0];
let theme = null;
const token = (name) => {
  const m = (theme && block(theme).match(new RegExp(`--${name}:\\s*([^;]+);`))) || css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`no token --${name}`);
  const alias = m[1].match(/^var\(--([a-z-]+)\)$/);
  return alias ? token(alias[1]) : m[1].trim();
};
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(token(a)), lum(token(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(THEMES.map((t) => t.id))('theme tokens: %s', (id) => {
  beforeEach(() => { theme = id === 'white' ? null : id; });
  const texts = ['text', 'text-soft', 'link', 'attention', 'success', 'error', 'todo', 'waiting', 'done', 'cancelled', 'date', 'sketch'];
  it('text tokens read at 4.5:1 or better on every ground', () => {
    const low = [];
    for (const t of texts) for (const g of ['page', 'paper', 'select', 'hover']) if (contrast(t, g) < 4.5) low.push(`${t} on ${g}: ${contrast(t, g).toFixed(2)}`);
    for (const t of ['attention', 'success', 'error', 'todo', 'waiting', 'date', 'sketch']) if (contrast(t, `${t}-fill`) < 4.5) low.push(`${t} on its fill: ${contrast(t, `${t}-fill`).toFixed(2)}`);
    for (const t of ['text', 'text-soft']) if (contrast(t, 'highlight') < 4.5) low.push(`${t} on highlight`);
    expect(low).toEqual([]);
  });

  it('paper reads on every filled button and badge', () => {
    for (const f of ['link', 'link-hover', 'attention', 'success', 'success-hover', 'error', 'destructive', 'destructive-hover', 'waiting', 'todo']) {
      expect(contrast('paper', f), f).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('ink is dark and strong on the sheet, and text is dark', () => {
    expect(contrast('ink', 'paper')).toBeGreaterThanOrEqual(11);
    expect(lum(token('paper'))).toBeGreaterThan(lum(token('page')));
    expect(lum(token('text'))).toBeLessThan(0.05);
  });

  it('hidden strokes on a sheet can be seen, and told from ink', () => {
    expect(contrast('hidden-ink', 'paper')).toBeGreaterThanOrEqual(3);
    expect(contrast('hidden-ink', 'ink')).toBeGreaterThanOrEqual(3);
  });

  it('the Settings sample shows its own colors', () => {
    const picker = readFileSync(resolve('src/components/settings/ThemePicker.svelte'), 'utf8');
    expect(picker).toContain(`.${id} { --sw-page: ${token('page')}; --sw-paper: ${token('paper')}; --sw-ink: ${token('ink')}; }`);
  });

  it('loads nothing from the web', () => {
    const all = css + readFileSync(resolve('src/styles/fonts.css'), 'utf8');
    expect(all).not.toMatch(/https?:|url\(['"]?\/\//);
  });
});

describe('choosing a theme', () => {
  it('nothing saved, or anything unknown, is Oat; every choice reads back as itself', () => {
    expect(DEFAULT_THEME).toBe('oat');
    for (const x of [null, '', 'dark', undefined]) expect(parseTheme(x)).toBe('oat');
    for (const t of THEMES) expect(parseTheme(t.id)).toBe(t.id);
  });

  it('a chosen White is saved by name, so it stays White at the next start', async () => {
    const start = async () => { vi.resetModules(); return import('$stores/theme.js'); };
    const now = (store) => { let v; store.subscribe((x) => { v = x; })(); return v; };
    const root = document.documentElement;
    localStorage.removeItem(THEME_KEY);
    const first = await start();
    expect(now(first.theme)).toBe('oat');
    expect(root.getAttribute('data-theme')).toBe('oat');
    first.setTheme('white');
    expect(localStorage.getItem(THEME_KEY)).toBe('white');
    const second = await start();
    expect(now(second.theme)).toBe('white');
    expect(root.hasAttribute('data-theme')).toBe(false);
    localStorage.removeItem(THEME_KEY);
  });

  it('the window opens in the default color', () => {
    theme = DEFAULT_THEME;
    expect(readFileSync(resolve('electron/main.cjs'), 'utf8')).toContain(`backgroundColor: '${token('page')}'`);
  });

  it('marks the page, and White leaves no mark', () => {
    const el = document.createElement('div');
    applyTheme('oat', el);
    expect(el.getAttribute('data-theme')).toBe('oat');
    applyTheme('white', el);
    expect(el.hasAttribute('data-theme')).toBe(false);
  });
});
