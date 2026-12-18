/**
 * The Timeline entries' open tasks (Field Book slice 7; lib/feed-tasks.js has the rules). `pageTaskRows` is every
 * page's task rows, live. `openTaskLists` holds which entries' lists are open and the rows each has shown: kept here,
 * not in the card, because a day lets its cards go when it scrolls far away and the feed itself goes when a task's page
 * is opened; coming back finds the list as it was. Session-only.
 */
import { derived, get, writable } from 'svelte/store';
import { savedPages } from './saved-pages.js';
import { taskRows } from './tasks.js';
import { taskRowsByPage, withOpenSeen } from '$lib/feed-tasks.js';

export const pageTaskRows = derived([savedPages, taskRows], ([$pages, $rows]) => taskRowsByPage($pages, $rows));

/** entryKey → Set of row keys seen open since the list was opened. */
export const openTaskLists = writable(new Map());

/** Open or close an entry's list. */
export function toggleTaskList(key, rows) {
  openTaskLists.update((m) => {
    const next = new Map(m);
    if (!next.delete(key)) next.set(key, withOpenSeen(null, rows));
    return next;
  });
}

/**
 * Rows that became open while the list is open stay in it too. Every open list calls this whenever the store changes,
 * so it must not touch the store with nothing to add: a Svelte store announces an object even when it is the same one,
 * and two open lists then woke each other forever (the app froze on the second list).
 */
export function noteTaskList(key, rows) {
  const lists = get(openTaskLists);
  const seen = lists.get(key);
  const next = seen && withOpenSeen(seen, rows);
  if (next !== seen) openTaskLists.set(new Map(lists).set(key, next));
}

/** A data-folder change. */
export function clearTaskLists() {
  openTaskLists.set(new Map());
}
