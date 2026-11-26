/**
 * confirm-keys.js: what a key does while the in-app confirm is open (v3.31.0 review fix).
 *
 * ConfirmHost listens on window in the capture phase, mounted before every dialog, so it sees each key
 * first. While a question is open nothing behind it may act on a key (the Edit Transcription dialog
 * would otherwise indent, undo or delete lines under the confirm): Escape answers Keep, Tab cycles
 * between the two buttons, Enter / Space press the focused button, and every other key is swallowed.
 */

/**
 * @param {string} key  KeyboardEvent.key
 * @param {{ onButton?: boolean }} [ctx]  onButton: focus is on one of the confirm's buttons
 * @returns {'keep'|'tab'|'press'|'swallow'}
 *   keep: answer Keep; tab: move focus between the buttons; press: let the focused button take it;
 *   swallow: stop it reaching anything else
 */
export function confirmKeyAction(key, { onButton = false } = {}) {
  if (key === 'Escape') return 'keep';
  if (key === 'Tab') return 'tab';
  if ((key === 'Enter' || key === ' ' || key === 'Spacebar') && onButton) return 'press';
  return 'swallow';
}
