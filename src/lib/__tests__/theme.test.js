import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// Vitest runs from the repo root.
const css = readFileSync(resolve('src/styles/theme.css'), 'utf8');
const token = (name) => {
  const m = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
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

describe('theme tokens', () => {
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

  it('loads nothing from the web', () => {
    const all = css + readFileSync(resolve('src/styles/fonts.css'), 'utf8');
    expect(all).not.toMatch(/https?:|url\(['"]?\/\//);
  });
});
