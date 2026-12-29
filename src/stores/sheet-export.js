/**
 * The open sheet as files: its PDF (full size, half size, or over Letter pages), PNG and SVG. What is in them comes from
 * lib/sheets/html.js; main asks where to save and writes.
 */
import { get, writable } from 'svelte/store';
import { confirmAction } from './confirm.js';
import { showToast } from './toast.js';
import { savedPdfToast } from './print.js';
import { sheet, openSheetId } from './sheets.js';
import { placedItems, readSheetPages } from './sheet-ink.js';
import { sheetBusy, itemName, fail } from './sheet-actions.js';
import { sheetHtml, tiledHtml, sheetSvgFile, pictureArea } from '$lib/sheets/html.js';
import { pixelSize } from '$lib/sheets/png.js';
import { svgToPng } from '$lib/sheets/raster.js';
import { plural } from '$lib/plural.js';

/** How far a PNG is, 0 to 1. */
export const exportProgress = writable(0);

/** The open sheet's ink now, for lib/sheets/html.js. */
export const inkNow = () => {
  const inks = new Map(get(placedItems).map((p) => [p.item.id, p.ink]));
  return (item) => inks.get(item.id) || null;
};

/** Read its pages once more, and ask when something on it can't be drawn. @returns {Promise<{sheet, inkOf}|null>} null = don't */
async function ready(only = null) {
  const id = get(openSheetId);
  if (!get(sheet).frozen) await readSheetPages(get(sheet));
  if (get(openSheetId) !== id || !get(sheet)) return null;
  const empty = get(placedItems).filter((p) => !p.ink && (!only || only.has(p.item.id)));
  if (empty.length && !(await confirmAction({
    title: 'Save without them?',
    message: `${empty.length} ${plural(empty.length, 'item')} can’t be drawn and won’t be in the file: ${empty.map((p) => itemName(p.item)).join(', ')}.`,
    confirmLabel: 'Save',
    destructive: false
  }))) return null;
  return { sheet: get(sheet), inkOf: inkNow() };
}

function api(name) {
  const it = typeof window !== 'undefined' ? window[name] : null;
  if (!it) throw new Error('it needs the desktop app');
  return it;
}
function answer(res) {
  if (!res || res.ok === false) throw new Error((res && res.error) || 'it could not be made');
  return res.result;
}

/** One file at a time. @returns {Promise<boolean>} whether it was saved */
async function run(busy, what, fn) {
  if (get(sheetBusy) || !get(sheet)) return false;
  sheetBusy.set(busy);
  try {
    return (await fn()) === true;
  } catch (err) {
    fail(`${what} not saved`, err);
    return false;
  } finally {
    sheetBusy.set('');
  }
}

const PDFS = {
  full: { make: (s, inkOf) => sheetHtml(s, inkOf), suffix: '' },
  half: { make: (s, inkOf) => sheetHtml(s, inkOf, 0.5), suffix: ' (half size)' },
  letter: { make: tiledHtml, suffix: ' (Letter pages)' }
};

/** @param {'full'|'half'|'letter'} [size] */
export const saveSheetPdf = (size = 'full') => run('pdf', 'PDF', async () => {
  const now = await ready();
  if (!now) return false;
  const { make, suffix } = PDFS[size];
  const res = answer(await api('printAPI').savePdf(make(now.sheet, now.inkOf), now.sheet.name + suffix, false));
  if (res.canceled) return false;
  showToast(savedPdfToast(`“${now.sheet.name}”`, res.path));
  return true;
});

/** @param {'png'|'svg'} kind  @param {{ only?: Set<string>|null, transparent?: boolean, dpi?: number }} o  `only`: ids of the items to draw */
export const saveSheetPicture = (kind, { only = null, transparent = false, dpi = 300 }) => run('export', kind.toUpperCase(), async () => {
  const now = await ready(only);
  if (!now) return false;
  const area = pictureArea(now.sheet, now.inkOf, only);
  if (!area) throw new Error('nothing chosen can be drawn');
  const files = api('sheetsAPI');
  if (answer(await files.pickPicture(kind, now.sheet.name)).canceled) return false;
  let bytes;
  if (kind === 'svg') bytes = new TextEncoder().encode(sheetSvgFile(now.sheet, now.inkOf, { only, paper: !transparent }));
  else {
    const px = pixelSize(area, dpi);
    if (!px.ok) throw new Error('that is too many pixels');
    exportProgress.set(0);
    bytes = await svgToPng(sheetSvgFile(now.sheet, now.inkOf, { only, paper: !transparent, px }), { ...px, dpi, transparent, onProgress: (v) => exportProgress.set(v) });
  }
  const { path } = answer(await files.writePicture(bytes));
  showToast(savedPdfToast(only ? `${only.size} ${plural(only.size, 'item')} of “${now.sheet.name}”` : `“${now.sheet.name}”`, path, kind.toUpperCase()));
  return true;
});
