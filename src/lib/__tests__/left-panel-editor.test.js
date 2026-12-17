/**
 * The Editor's left panel (Field Book): closed until opened, and remembered apart from the reading views' panel.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';
import { LEFT_PANEL_KEY, EDITOR_PANEL_KEY, parseEditorCollapsed } from '$lib/left-panel.js';

describe('parseEditorCollapsed', () => {
  it('is closed unless it was opened', () => {
    expect(parseEditorCollapsed('0')).toBe(false);
    for (const raw of ['1', null, undefined, '', '{not json']) expect(parseEditorCollapsed(raw)).toBe(true);
  });
});

describe('two remembered panels', () => {
  let panel, viewerMode;
  const load = async () => {
    vi.resetModules();
    panel = await import('$stores/left-panel.js');
    ({ viewerMode } = await import('$stores/viewer.js'));
  };
  beforeEach(async () => { localStorage.clear(); await load(); });

  it('starts closed in the Editor and open beside reading', () => {
    viewerMode.set('editor');
    expect(get(panel.leftPanelCollapsed)).toBe(true);
    viewerMode.set('book');
    expect(get(panel.leftPanelCollapsed)).toBe(false);
  });

  it('a change is the view on screen\'s only, and is remembered', async () => {
    viewerMode.set('editor');
    panel.expandLeftPanel();
    expect(localStorage.getItem(EDITOR_PANEL_KEY)).toBe('0');
    expect(localStorage.getItem(LEFT_PANEL_KEY)).toBe(null);
    viewerMode.set('book');
    panel.collapseLeftPanel();
    expect(localStorage.getItem(EDITOR_PANEL_KEY)).toBe('0');

    await load();
    viewerMode.set('editor');
    expect(get(panel.leftPanelCollapsed)).toBe(false);
    viewerMode.set('book');
    expect(get(panel.leftPanelCollapsed)).toBe(true);
  });
});
