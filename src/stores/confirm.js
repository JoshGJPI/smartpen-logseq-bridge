/**
 * confirm.js: one in-app confirm for the app (v3.31.0, V4-02).
 *
 * `confirmDiscard()` replaces `window.confirm` on every "drop unsaved edits" route: its buttons are
 * **Keep editing** (the default, Enter) and **Discard edits** (destructive), so the safe answer is the
 * one a stray Enter gives. `confirmAction()` is the general form Wave 3's dialog shell builds on.
 *
 * Both return a Promise<boolean> (true = go ahead). The dialog is `ConfirmHost.svelte`, mounted once in
 * App; it registers itself here. With no host mounted (unit tests, a window without App) the question
 * falls back to `window.confirm`, and with no window to false (never discard silently).
 * One question at a time: a second ask while one is open waits for the first.
 */
import { writable } from 'svelte/store';
import { DISCARD_PROMPT } from '../lib/navigation.js';

/** The question on screen, or null: { title, message, confirmLabel, cancelLabel, destructive, resolve }. */
export const confirmRequest = writable(null);

let hostMounted = 0;
let chain = Promise.resolve();

/** ConfirmHost calls this on mount; the returned function on destroy. */
export function registerConfirmHost() {
  hostMounted += 1;
  return () => {
    hostMounted = Math.max(0, hostMounted - 1);
  };
}

function fallbackConfirm(message) {
  return typeof window !== 'undefined' && typeof window.confirm === 'function'
    ? !!window.confirm(message)
    : false;
}

/**
 * Ask a yes / no question in the app.
 * @param {{ title?: string, message: string, confirmLabel?: string, cancelLabel?: string, destructive?: boolean }} q
 * @returns {Promise<boolean>}
 */
export function confirmAction(q) {
  const req = {
    title: q.title || '',
    message: q.message || '',
    confirmLabel: q.confirmLabel || 'OK',
    cancelLabel: q.cancelLabel || 'Cancel',
    destructive: q.destructive !== false
  };
  if (!hostMounted) return Promise.resolve(fallbackConfirm([req.title, req.message].filter(Boolean).join('\n\n')));
  const next = chain.then(
    () => new Promise((resolve) => confirmRequest.set({ ...req, resolve }))
  );
  // A rejected ask must not wedge the queue.
  chain = next.catch(() => {});
  return next;
}

/**
 * "Drop unsaved edits?" with Keep editing (default) / Discard edits.
 * @param {string} [message] - what will be lost; defaults to DISCARD_PROMPT
 * @param {{ title?: string }} [opts]
 * @returns {Promise<boolean>} true = discard
 */
export function confirmDiscard(message = DISCARD_PROMPT, { title = 'Discard edits?' } = {}) {
  return confirmAction({
    title,
    message,
    confirmLabel: 'Discard edits',
    cancelLabel: 'Keep editing',
    destructive: true
  });
}

/** ConfirmHost: answer the question on screen. */
export function answerConfirm(ok) {
  let req = null;
  confirmRequest.update((r) => {
    req = r;
    return null;
  });
  req?.resolve(!!ok);
}

/**
 * Ask, and ask again if what the answer is about changed while the question was open (v3.31.0 review
 * fix: pen strokes arriving during "Clear the canvas?" were cleared unsaved by the yes given before
 * they came). `read()` returns a value that changes identity when the state does (a store's array).
 * @param {() => unknown} read
 * @param {(again: boolean) => Promise<boolean>} ask  `again` is true from the second time on
 * @param {number} [max]  give up (answer no) after this many asks
 * @returns {Promise<boolean>} true only for a yes given to the state as it still is
 */
export async function confirmWhileUnchanged(read, ask, max = 5) {
  for (let i = 0; i < max; i++) {
    const before = read();
    if (!(await ask(i > 0))) return false;
    if (read() === before) return true;
  }
  return false;
}
