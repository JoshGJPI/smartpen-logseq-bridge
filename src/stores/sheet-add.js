/** The Editor's selection ⋯ → Add to sheet…: which strokes can go on one, and the dialog that asks which (sheets/AddToSheetDialog.svelte). */
import { writable, get } from 'svelte/store';
import { strokes } from './strokes.js';
import { selectedIndices } from './selection.js';
import { deletedIndices, onDiskStrokeIds } from './pending-changes.js';
import { showToast } from './toast.js';
import { navigateTo } from './viewer.js';
import { openSheetId, sheetList } from './sheets.js';
import { addToSheetFile } from './sheet-actions.js';
import { pickedSources } from '$lib/sheets/source.js';
import { getPage } from '$lib/storage/local-store.js';
import { plural } from '$lib/plural.js';

/** `{ sources, taken, left }` (lib/sheets/source.js pickedSources), or null. */
export const addToSheetDialog = writable(null);

/** Only ink the page files hold goes on a sheet, as a sheet reads them. */
export async function openAddToSheet() {
  const picked = pickedSources(get(strokes), get(selectedIndices), get(onDiskStrokeIds), get(deletedIndices));
  try {
    // The canvas can't tell P151b's ink from P151's; the file can.
    for (const s of picked.sources) {
      const there = new Set(((await getPage(s.book, s.page))?.strokes || []).map((x) => x.id));
      const ids = s.ids.filter((id) => there.has(id));
      picked.left += s.ids.length - ids.length;
      picked.taken -= s.ids.length - ids.length;
      s.ids = ids;
    }
  } catch (err) {
    showToast({ text: `Not added to a sheet: ${err?.message || err}`, kind: 'error' });
    return;
  }
  picked.sources = picked.sources.filter((s) => s.ids.length);
  if (!picked.taken) {
    showToast({ text: 'None of the selected strokes is in its page’s file as it is now. Save the page first.', kind: 'warning' });
    return;
  }
  addToSheetDialog.set(picked);
}

/** @param {string|{name: string, size: string, landscape: boolean}} target  a sheet's id, or a new one  @returns {Promise<boolean>} */
export async function addSelectionTo(target) {
  const picked = get(addToSheetDialog);
  const id = picked && await addToSheetFile(target, picked.sources);
  if (!id) return false;
  addToSheetDialog.set(null);
  const name = typeof target === 'string' ? get(sheetList)?.find((s) => s.id === id)?.name : target.name;
  showToast({
    text: `Added ${picked.taken.toLocaleString()} ${plural(picked.taken, 'stroke')} to “${name}”.`,
    kind: 'success',
    actions: [{ label: 'Open sheet', run: () => { openSheetId.set(id); return navigateTo('sheets'); } }]
  });
  return true;
}
