/**
 * Makes src/assets/letters.local.json, the handwritten letters built into the app, from a page of them:
 *   node scripts/build-in-letters.mjs <page file, such as …/pages/B388/P77.json>
 * The page is only read. The file is in .gitignore, as this repository is public; copy it to any checkout an app is built from.
 */
import fs from 'node:fs';
import { readLetterPage } from '../src/lib/sheets/letter-page.js';
import { serializeLetterSet, notInSet } from '../src/lib/sheets/letters.js';

const [file] = process.argv.slice(2);
if (!file) { console.error('Which page? node scripts/build-in-letters.mjs <page file>'); process.exit(1); }
const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
const res = readLetterPage(doc.strokes);
if (!res.ok) { console.error(res.message); process.exit(1); }
const { book, volume, page } = doc.pageInfo;
const set = { version: 1, made: new Date().toISOString(), from: { book: volume > 1 ? `${book}v${volume}` : String(book), page: String(page) }, cap: res.cap, letters: res.letters };
fs.mkdirSync(new URL('../src/assets/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../src/assets/letters.local.json', import.meta.url), serializeLetterSet(set));
console.log(`${Object.keys(set.letters).length} characters built in. Not on the page: ${notInSet(set).join(' ') || 'none'}`);
