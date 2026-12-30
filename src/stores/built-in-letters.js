/**
 * The handwritten letters built into the app: src/assets/letters.local.json, made by scripts/build-in-letters.mjs and kept out of git
 * (the repository is public). An app built without the file has none, and asks for a page of letters as before.
 */
import { readLetterSet } from '$lib/sheets/letters.js';

const files = import.meta.glob('../assets/letters.local.json', { query: '?raw', import: 'default' });

let known; // the promise: the same set every time, so what is drawn with it is kept

/** @returns {Promise<object|null>} */
export function builtInLetters() {
  const [open] = Object.values(files);
  return (known ??= !open ? Promise.resolve(null) : open().then(readLetterSet).then((res) => (res.ok ? res.set : null), () => null));
}
