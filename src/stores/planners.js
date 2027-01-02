/**
 * Planners store: which notebooks are dated planners (`pages/_planners.json`; the rules are lib/planner.js).
 *
 * Display metadata like notebook types: a change is written at once, optimistic with rollback, never a PageDoc, never
 * `markUnsavedChanges()`. A volume has its own record and takes none from volume 1: another copy is another year.
 */
import { writable, get } from 'svelte/store';
import { getPlanners, setPlanner as writePlanner } from '$lib/storage/local-store.js';
import { normalizePlanner, normalizePlanners } from '$lib/planner.js';
import { dataFolderReady } from './settings.js';
import { log } from './ui.js';

/** `{ book key: record }` */
export const planners = writable({});

let reading = null;

/** Read the sidecar. Never throws: a failure leaves no planners. */
export function loadPlanners() {
  reading = readPlanners();
  return reading;
}

/** The planners, once read: for a page drawn before the scan has got to them. */
export async function plannersReady() {
  await (reading || loadPlanners());
  return get(planners);
}

async function readPlanners() {
  try {
    planners.set(normalizePlanners(await getPlanners()));
  } catch (err) {
    log(`Could not read the planner settings: ${err.message}`, 'warning');
  }
}

/** Forget the old folder's planners (data-folder change). */
export function clearPlanners() {
  reading = null;
  planners.set({});
}

const withEntry = (all, key, value) => {
  const next = { ...all };
  if (value) next[key] = value; else delete next[key];
  return next;
};

/** Make a notebook a planner, change its dates, or (null) make it an ordinary notebook. True when stored. */
export async function setNotebookPlanner(bookKey, value) {
  const key = String(bookKey);
  const before = get(planners)[key] || null;
  const next = value ? normalizePlanner(value) : null;
  if (value && !next) return false;
  if (JSON.stringify(before) === JSON.stringify(next)) return true;
  if (!get(dataFolderReady)) {
    log('Planner dates need a data folder to keep them.', 'warning');
    return false;
  }
  planners.update((all) => withEntry(all, key, next));
  try {
    await writePlanner(key, next);
    return true;
  } catch (err) {
    planners.update((all) => (all[key] === next || (!all[key] && !next) ? withEntry(all, key, before) : all));
    log(`Could not save the planner dates for B${key}: ${err.message}`, 'error');
    return false;
  }
}
