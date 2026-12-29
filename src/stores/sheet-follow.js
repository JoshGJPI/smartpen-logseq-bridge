/**
 * After an Editor save that gave strokes other ids (Set time) or another page (Move to volume), every sheet that shows them
 * is changed to match (lib/sheets/follow.js), the open one in place and the others in their files.
 *
 * It runs once the pages are written and never stands in their way: nothing here throws, and what goes wrong is said.
 */
import { get } from 'svelte/store';
import { strokes } from './strokes.js';
import { deletedIndices } from './pending-changes.js';
import { dataRoot } from './settings.js';
import { changeSheet } from './sheets.js';
import { showToast } from './toast.js';
import { log } from './ui.js';
import { getPage } from '$lib/storage/local-store.js';
import { listSheetFiles, readSheetFile } from '$lib/storage/sheet-files.js';
import { inkChanges, followInk } from '$lib/sheets/follow.js';
import { pageKey } from '$lib/sheets/source.js';
import { plural } from '$lib/plural.js';

const idsOf = (doc) => (doc?.strokes || []).map((s) => s.id);
const readKey = (key) => {
  const at = key.indexOf('/');
  return getPage(key.slice(0, at), key.slice(at + 1));
};

function report(problems) {
  const text = `Some sheets don’t follow the ink you moved or retimed: ${problems.join('; ')}`;
  log(text, 'error');
  showToast({ text, kind: 'error' });
}

/** Before a page is saved, which spends the markers: what its save changes. Hand them all to followSavedInk(). */
export async function noteInkChanges(book, page) {
  let changes = [];
  try {
    changes = inkChanges(get(strokes), get(deletedIndices), book, page);
    if (!changes.some((c) => c.from !== c.to)) return changes;
    // A move takes ink out of its transcript line: this is what a sketch on a sheet was made of.
    const lines = {};
    for (const s of (await getPage(book, page))?.strokes || []) if (s.lineId) (lines[s.lineId] ||= []).push(s.id);
    return changes.map((c) => ({ ...c, lines }));
  } catch (err) {
    log(`Sheets: the sketches of ${pageKey(book, page)} can’t be read before the move: ${err?.message || err}`, 'warning');
    return changes;
  }
}

/** What is on the two pages of a move now that all is written. */
async function withPages(change, all) {
  if (change.from === change.to) return change;
  const arrived = new Set(all.filter((c) => c.to === change.to).flatMap((c) => [...c.ids.values()]));
  const elsewhere = all.filter((c) => c.from === change.from && c.to !== change.from && c.to !== change.to).flatMap((c) => [...c.ids.keys()]);
  const [from, to] = await Promise.all([readKey(change.from), readKey(change.to)]);
  return { ...change, left: new Set([...idsOf(from), ...elsewhere]), had: idsOf(to).filter((id) => !arrived.has(id)) };
}

/** @param {Array<object>} noted  of noteInkChanges(), for the pages whose save succeeded */
export async function followSavedInk(noted) {
  if (!noted.length) return;
  const root = get(dataRoot);
  const problems = [];
  try {
    const files = await listSheetFiles(root);
    if (!files.length) return;
    const changes = await Promise.all(noted.map((c) => withPages(c, noted)));
    let followed = 0;
    for (const f of files) {
      const name = f.name ? `“${f.name}”` : `${f.id}.json`;
      try {
        if (f.state === 'ok') {
          if (await changeSheet(root, f.id, (s) => followInk(s, changes), { refs: true })) followed++;
        } else if (f.state === 'newer') {
          const text = (await readSheetFile(root, f.id)) || '';
          const shows = changes.some((c) => c.from.split('/').every((part) => text.includes(JSON.stringify(part))));
          if (shows) problems.push(`${name} was made by a newer version of the app`);
        }
      } catch (err) {
        problems.push(`${name}: ${err?.message || err}`);
      }
    }
    if (followed) log(`${followed} ${plural(followed, 'sheet')} now ${followed === 1 ? 'points' : 'point'} at the ink where it is`, 'info');
  } catch (err) {
    problems.push(err?.message || String(err));
  }
  if (problems.length) report(problems);
}
