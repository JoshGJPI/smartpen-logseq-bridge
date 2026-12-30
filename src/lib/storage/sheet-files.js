/**
 * The sheets folder, from the window (docs/SHEETS-SPEC.md): <dataRoot>/sheets/<id>.json through main's `sheetsAPI`
 * (electron/sheet-store.cjs). The data folder is always passed in, never read here: a save that was waiting when the
 * folder changed must still go to the folder its sheet came from.
 */
function api() {
  if (typeof window === 'undefined' || !window.sheetsAPI) throw new Error('Sheets need the desktop app. Restart it if it was just updated.');
  return window.sheetsAPI;
}

function unwrap(res) {
  if (!res || res.ok === false) throw new Error((res && res.error) || 'The sheets folder didn’t answer');
  return res.result;
}

/** @returns {Promise<Array<{id, state: 'ok'|'newer'|'corrupt', updated, name, size, landscape, items, frozen, first}>>} */
export const listSheetFiles = async (root) => unwrap(await api().list(root));

/** The file's text, or null when there is none. */
export const readSheetFile = async (root, id) => unwrap(await api().read(root, id));

export const writeSheetFile = async (root, id, text, { create = false } = {}) => unwrap(await api().save(root, id, text, { create }));

/** One's own handwritten letters (electron/letter-store.cjs): the file's text, or null when there is none. */
export const readLettersFile = async (root) => unwrap(await api().readLetters(root));
export const writeLettersFile = async (root, text) => unwrap(await api().saveLetters(root, text));

/** To the Recycle Bin. */
export const trashSheetFile = async (root, id) => unwrap(await api().trash(root, id));
