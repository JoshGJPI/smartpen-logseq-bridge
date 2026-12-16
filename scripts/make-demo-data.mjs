/**
 * Write an invented data folder for trying a test build without anyone's real notes:
 *
 *     node scripts/make-demo-data.mjs <empty-or-new-folder> [--today YYYY-MM-DD]
 *
 * Three notebooks (one of them a Vol 2), 40 pages over two years up to today, tasks in all four states, project
 * numbers (one without a name, one closed), a proposal, PRELIMINARY, people, topics, sketches, rotated pages, pages
 * to relink and untranscribed ones. Every name, number and word is made up; the ink is a drawn stroke font.
 *
 * Refuses a folder that is not empty, so it can never write into a real data folder.
 */
import { mkdirSync, readdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { NCODE_TO_MM, MYSCRIPT_INK_ORIGIN_MM } from '../src/lib/myscript-api.js';

const require = createRequire(import.meta.url);
const { serializePageDoc } = require('../electron/page-store.cjs');

const args = process.argv.slice(2);
const todayAt = args.indexOf('--today');
const todayArg = todayAt >= 0 ? args.splice(todayAt, 2)[1] : null;
const target = args[0];
if (!target || args.length > 1 || (todayAt >= 0 && !/^\d{4}-\d{2}-\d{2}$/.test(todayArg || ''))) {
  console.error('Usage: node scripts/make-demo-data.mjs <empty-or-new-folder> [--today YYYY-MM-DD]');
  process.exit(1);
}
const root = resolve(target);
if (existsSync(root) && (!statSync(root).isDirectory() || readdirSync(root).length > 0)) {
  console.error(`Not written: ${root} is not an empty folder. Give a new or empty one.`);
  process.exit(1);
}

// ----- Repeatable randomness -----
let seed = 20261216;
function rnd() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const jit = (a) => (rnd() - 0.5) * a;

// ----- A stroke font: block capitals on a 4 × 6 grid, y up; lower case is drawn as small capitals -----
const GLYPHS = {
  A: '0,0 2,6 4,0|0.8,2 3.2,2', B: '0,0 0,6 3,6 3.6,4.6 3,3.2 0,3.2|3,3.2 4,1.6 3,0 0,0', C: '4,5 2.6,6 1,5.6 0,3 1,0.4 2.6,0 4,1',
  D: '0,0 0,6 2.4,6 4,4 4,2 2.4,0 0,0', E: '4,6 0,6 0,0 4,0|0,3.2 3,3.2', F: '4,6 0,6 0,0|0,3.2 3,3.2',
  G: '4,5 2.6,6 1,5.6 0,3 1,0.4 2.6,0 4,1 4,2.8 2.4,2.8', H: '0,6 0,0|4,6 4,0|0,3 4,3', I: '2,6 2,0', J: '3.4,6 3.4,1.2 2.2,0 0.8,0.4 0.2,1.6',
  K: '0,6 0,0|4,6 0,2.6|1.4,3.6 4,0', L: '0,6 0,0 3.8,0', M: '0,0 0.4,6 2,2 3.6,6 4,0', N: '0,0 0,6 4,0 4,6',
  O: '2,6 0.4,5 0,3 0.4,1 2,0 3.6,1 4,3 3.6,5 2,6', P: '0,0 0,6 3,6 4,4.6 3,3 0,3', Q: '2,6 0.4,5 0,3 0.4,1 2,0 3.6,1 4,3 3.6,5 2,6|2.6,1.6 4.2,-0.4',
  R: '0,0 0,6 3,6 4,4.6 3,3 0,3|1.8,3 4,0', S: '3.8,5.2 2.4,6 0.6,5.4 0.6,3.8 3.4,2.4 3.6,0.8 2,0 0.2,0.8', T: '0,6 4,6|2,6 2,0',
  U: '0,6 0,1.4 1.4,0 2.8,0 4,1.4 4,6', V: '0,6 2,0 4,6', W: '0,6 1,0 2,4 3,0 4,6', X: '0,6 4,0|4,6 0,0', Y: '0,6 2,3 4,6|2,3 2,0',
  Z: '0,6 4,6 0,0 4,0', 0: '2,6 0.4,5 0,3 0.4,1 2,0 3.6,1 4,3 3.6,5 2,6', 1: '1,5 2.2,6 2.2,0', 2: '0.2,4.8 1.4,6 3.2,5.8 3.6,4.2 0,0 4,0',
  3: '0.2,5.4 2,6 3.6,4.8 2,3.2 3.8,1.6 2,0 0,0.8', 4: '3,0 3,6 0,2 4,2', 5: '3.6,6 0.6,6 0.4,3.4 2.4,3.8 3.8,2 2.4,0 0.2,0.4',
  6: '3.4,6 1,4 0.2,1.8 1.6,0 3.4,0.6 3.6,2.4 2,3.2 0.4,2.4', 7: '0,6 4,6 1.4,0', 8: '2,3.2 0.4,4.6 2,6 3.6,4.6 2,3.2 0.2,1.4 2,0 3.8,1.4 2,3.2',
  9: '3.6,3.6 2,2.8 0.4,4.2 1.8,6 3.6,5 3.6,3.6 2.6,0', '.': '1.6,0.2 1.9,0', ',': '2,0.4 1.4,-1', ':': '2,4 2.1,3.8|2,1 2.1,0.8', '-': '0.6,3 3.4,3',
  '/': '0.4,-0.4 3.6,6.4', '?': '0.4,5 2,6 3.6,4.8 2,2.8 2,1.8|2,0.4 2.1,0.2', '(': '2.8,6.6 1.4,3 2.8,-0.6', ')': '1.2,6.6 2.6,3 1.2,-0.6',
  '"': '1.2,6.4 1,5|2.8,6.4 2.6,5', "'": '2,6.4 1.8,5', '#': '1.4,6 0.8,0|3.2,6 2.6,0|0.2,4 4,4|0,2 3.8,2', '+': '2,5 2,1|0.2,3 3.8,3', '=': '0.4,4 3.6,4|0.4,2 3.6,2'
};
const CAP = 2.1;     // capital height, Ncode units (about 5 mm)
const PITCH = 4.1;   // line spacing

const round = (n) => Math.round(n * 100) / 100;

/** Stroke writer for one page: keeps the clock, so ids (`s<startTime>`) stay unique and in order. */
function makePen(startMs) {
  let t = startMs;
  const strokes = [];
  function draw(points, lineId, extra = {}) {
    const startTime = t;
    const dense = [];
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      if (i) {
        const [px, py] = points[i - 1];
        const n = Math.max(1, Math.round(Math.hypot(x - px, y - py) / 0.5));
        for (let k = 1; k <= n; k++) dense.push([px + ((x - px) * k) / n, py + ((y - py) * k) / n]);
      } else dense.push([x, y]);
    }
    const pts = dense.map(([x, y], i) => [round(x + jit(0.06)), round(y + jit(0.06)), startTime + i * 12, Math.round(380 + 160 * Math.sin((i / dense.length) * Math.PI) + jit(60))]);
    t = startTime + dense.length * 12 + 90 + Math.round(rnd() * 120);
    strokes.push({ id: `s${startTime}`, startTime, endTime: startTime + (dense.length - 1) * 12, lineId: lineId ?? null, ...extra, points: pts });
  }
  function text(str, x, y, lineId) {
    const slant = 0.12;
    for (const ch of str) {
      if (ch === ' ') { x += 1; continue; }
      const up = ch.toUpperCase();
      const small = up !== ch && /[A-Z]/.test(up);
      const h = (small ? 0.78 : 1) * CAP;
      const s = h / 6;
      const dy = jit(0.12);
      for (const part of (GLYPHS[up] || GLYPHS['?']).split('|')) {
        draw(part.split(' ').map((p) => p.split(',').map(Number)).map(([gx, gy]) => [x + gx * s * 0.92 + gy * s * slant, y + CAP - gy * s + dy]), lineId);
      }
      x += 4 * s * 0.92 + 0.42;
    }
    t += 900 + Math.round(rnd() * 1800);
    return x;
  }
  return { strokes, draw, text, wait: (ms) => { t += ms; }, at: (ms) => { t = Math.max(t, ms); } };
}

// ----- Invented people, projects and pages -----
const TODAY = todayArg ? new Date(`${todayArg}T12:00:00`) : new Date();
/** Local time `daysAgo` days before today. */
function when(daysAgo, hh, mm) {
  return new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - daysAgo, hh, mm, 0, 0).getTime();
}

// A line: [indent, text, state?]; state 'TODO' | 'DONE' | 'WAITING' | 'CANCELLED'; `sketch:` lines are drawings.
const T = 'TODO', D = 'DONE', W = 'WAITING', X = 'CANCELLED';
const P = [
  // [book, page, daysAgo, start hour, lines, options]
  ['901v2', 12, 0, 9, [[0, '9021-014 Canopy coordination'], [1, 'Dana: column grid moved 8 in. east'], [1, 'Check uplift at the east bay', T], [1, 'Send revised base plate by Friday', T], [1, 'sketch:Base plate'], [1, 'Waiting on soils addendum', W]],
    { tags: ['9021-014', 'dana', 'anchors'], second: [13, 20, [[0, '9108-002 Stair at grid C'], [1, 'Stringer bears on the new beam'], [1, 'Confirm guard post spacing', T], [1, 'Field verify landing height', T]]], moreTags: ['9108-002'] }],
  ['901v2', 11, 1, 14, [[0, '9034-007 Pump house roof'], [1, 'Deck gauge is 20, not 22'], [1, 'Update the deck note on sheet 4', D], [1, 'Ask Marlow for the curb sizes', W], [1, 'sketch:Roof opening'], [1, 'Frame opening with C8', T]], { tags: ['9034-007', 'marlow', 'framing'] }],
  ['901v2', 10, 2, 8, [[0, 'PRELIMINARY Loading dock study'], [1, 'Owner wants two bays, maybe three'], [1, 'Price a steel and a concrete option', T], [1, 'Call the owner tomorrow', T], [0, '9021-014 punch list'], [1, 'Touch up paint at the splice', D]], { tags: ['preliminary', '9021-014'] }],
  ['901v2', 9, 5, 10, [[0, 'P2099-041 Boat shelter proposal'], [1, 'Scope: piles, frame, wind study'], [1, 'Draft the fee letter', T], [1, 'Dana to send the survey', W]], { tags: ['P2099-041', 'dana'] }],
  ['901v2', 8, 6, 11, [[0, '9108-002 Site visit'], [1, 'Crack at north wall, 1/8 in'], [1, 'Monitor for movement', T], [1, 'Photos are in the job folder'], [1, 'sketch:Crack location']], { tags: ['9108-002'], rotate: 90 }],
  ['901v2', 7, 8, 15, null, { tags: [] }],
  ['901v2', 6, 12, 9, [[0, '9021-014 Anchor layout'], [1, 'Anchor rods 3/4 in, 12 in embed'], [1, 'Submit anchor drawing', D], [1, 'Template by the fabricator', X]], { tags: ['9021-014', 'anchors'] }],
  ['901v2', 5, 15, 13, [[0, 'Office: standards meeting'], [1, 'One title block for all jobs'], [1, 'Review the detail library', T], [1, 'Marlow owns the wood details']], { tags: ['marlow'] }],
  ['901v2', 4, 20, 10, [[0, '9034-007 Pump house walls'], [1, 'CMU 8 in, grout at 32 in'], [1, 'Lintel over the roll up door', D], [1, 'sketch:Lintel section']], { tags: ['9034-007', 'framing'] }],
  ['901v2', 3, 33, 9, [[0, '9108-002 Kickoff'], [1, 'No project name yet'], [1, 'Get the as built drawings', W], [1, 'Set up the model', D]], { tags: ['9108-002'] }],
  ['901v2', 2, 41, 16, null, { tags: ['9021-014'] }],
  ['901v2', 1, 47, 8, [[0, '9021-014 Harbor St. Canopy'], [1, 'Kickoff with Dana and the owner'], [1, 'Collect wind criteria', D], [1, 'Snow drift at the high roof', D]], { tags: ['9021-014', 'dana'] }],
];
const OLDER = [
  [[0, '9021-014 Framing plan'], [1, 'Bay spacing 24 ft'], [1, 'Check the girder camber', D], [1, 'Verify joist reactions', D]],
  [[0, '8800-003 Footing check'], [1, 'Bearing 2500 psf'], [1, 'Redo the east footing', D], [1, 'Footing too close to the pipe', X]],
  [[0, 'Phone log'], [1, 'Marlow asked about fees'], [1, 'Return the call', D]],
  [[0, '9034-007 First site walk'], [1, 'Old slab is 5 in thick'], [1, 'Core the slab', D], [1, 'Order the cores', D], [1, 'sketch:Slab cores']],
  [[0, '8800-003 Retaining wall'], [1, 'Wall height 9 ft max'], [1, 'Drain behind the wall', D], [1, 'Ask for soils report', W]],
  [[0, 'Reading notes: framing'], [1, 'Diaphragm chords at openings'], [1, 'Try the span table', T]],
  [[0, 'P2099-017 Shed addition'], [1, 'Client wants a fixed fee'], [1, 'Send the letter', D], [1, 'sketch:Plan of the shed']]
];
const OLDER_TAGS = [['9021-014', 'framing'], ['8800-003'], ['marlow'], ['9034-007'], ['8800-003', 'dana'], ['framing'], ['P2099-017']];
const OLDER_AGO = [64, 71, 85, 99, 118, 133, 150, 171, 190, 214, 236, 259, 281, 300, 322, 347, 369, 401, 430, 462, 495, 530, 566, 604, 640, 671, 700, 729];
OLDER_AGO.forEach((ago, i) => {
  const planner = i % 3 === 2;
  const k = i % OLDER.length;
  P.push([planner ? '905' : '901', planner ? 40 - i : 60 - i, ago, 8 + (i % 8), i % 9 === 8 ? null : OLDER[k],
    { tags: i % 9 === 8 ? [] : OLDER_TAGS[k], relink: i % 5 === 1, rotate: i === 12 ? 270 : 0 }]);
});

// ----- Build -----
const tags = { version: 1, pages: {}, dismissed: {}, info: {
  '9021-014': { name: 'Harbor St. Canopy', client: 'Whitlock Holdings', active: true },
  '9034-007': { name: 'Pump House Addition', client: 'Town of Elmsworth', active: true },
  '8800-003': { name: 'Miller Road Wall', active: false },
  'P2099-041': { name: 'Boat Shelter', active: true },
  dana: { type: 'person', label: 'Dana', company: 'Whitlock Holdings', aliases: ['Dana Whitlock'] },
  marlow: { type: 'person', label: 'Marlow', aliases: ['Marlow Finch'] },
  anchors: { label: 'Anchors', aliases: ['anchor'] }
} };
const orientation = { version: 1, pages: {} };
let count = 0;

/** A rough drawing: a box, a circle and a dimension line. */
function drawSketch(pen, x, y, w, h, lineId) {
  pen.draw([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], lineId);
  pen.draw([[x + w * 0.2, y], [x + w * 0.2, y + h]], lineId);
  pen.draw([[x + w * 0.8, y], [x + w * 0.8, y + h]], lineId);
  pen.draw(Array.from({ length: 13 }, (_, i) => [x + w / 2 + (h / 4) * Math.cos((i * Math.PI) / 6), y + h / 2 + (h / 4) * Math.sin((i * Math.PI) / 6)]), lineId);
  pen.draw([[x, y + h + 1.4], [x + w, y + h + 1.4]], lineId);
  pen.draw([[x, y + h + 0.8], [x, y + h + 2]], lineId);
  pen.draw([[x + w, y + h + 0.8], [x + w, y + h + 2]], lineId);
}

function box(strokes) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of strokes) for (const [x, y] of s.points) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

/** Written with the notebook turned: the upright ink goes to where it sits on the portrait sheet (66 × 92). */
function turnPage(strokes, lines, rotation) {
  for (const s of strokes) {
    s.points = s.points.map(([u, v, ...rest]) => (rotation === 90 ? [round(v), round(92 - u), ...rest] : [round(66 - v), round(u), ...rest]));
  }
  for (const l of lines) if (l.kind) l.bounds = box(strokes.filter((s) => s.lineId === l.id));
}

/** Write lines top-down from `y0`; returns the transcript lines and the next y. */
function writeLines(pen, lines, y0, key, { blank = false, wrongLinks = false } = {}) {
  const out = [];
  const stack = [];
  let y = y0;
  lines.forEach(([indent, text, state], i) => {
    const id = `demo-${key}-${i}`;
    const linkId = blank ? null : wrongLinks && out.length ? out[out.length - 1].id : id;
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const line = { id, text, indentLevel: indent, parentId: stack.length ? stack[stack.length - 1].id : null, checked: null, yBounds: null };
    const x = 5 + indent * 3.2;
    if (text.startsWith('sketch:')) {
      const from = pen.strokes.length;
      drawSketch(pen, x + 2, y + 0.6, 22, 11, blank ? null : id);
      Object.assign(line, { kind: 'sketch', text: text.slice(7), bounds: box(pen.strokes.slice(from)) });
      y += 16.4;
    } else {
      if (state) {
        line.checked = state === D || state === X;
        if (state === W || state === X) line.marker = state;
        pen.draw([[x, y + 0.2], [x + 1.8, y + 0.2], [x + 1.8, y + 2], [x, y + 2], [x, y + 0.2]], linkId);
        if (line.checked) pen.draw([[x + 0.3, y + 1.2], [x + 0.8, y + 1.8], [x + 2.2, y - 0.2]], linkId);
      }
      pen.text(text, x + (state ? 2.8 : 0), y, linkId);
      line.yBounds = { minY: round((y - y0) * NCODE_TO_MM + MYSCRIPT_INK_ORIGIN_MM), maxY: round((y - y0 + CAP) * NCODE_TO_MM + MYSCRIPT_INK_ORIGIN_MM) };
      y += PITCH;
    }
    out.push(line);
    stack.push({ indent, id });
  });
  return { out, y };
}

for (const [book, page, ago, hour, lines, opt] of P) {
  const [ncodeBook, vol] = book.split('v').map(Number);
  const key = `${book}/${page}`;
  const pen = makePen(when(ago, hour, 4 + (page % 50)));
  const plain = [[0, 'Notes not transcribed yet'], [1, 'Beam mark B12 has no size'], [1, 'Ask about the weld at the cap']];
  const first = writeLines(pen, lines || plain, 16, `${book}-${page}`, { blank: !lines, wrongLinks: !!opt.relink });
  const out = first.out;
  if (opt.second) {
    const [h2, m2, more] = opt.second;
    pen.at(when(ago, h2, m2));
    out.push(...writeLines(pen, more, first.y + 3, `${book}-${page}b`).out);
  }
  if (opt.rotate) turnPage(pen.strokes, out, opt.rotate);
  const last = pen.strokes[pen.strokes.length - 1].endTime;
  // Pages to relink were transcribed before the line matching fix (Aug 2026).
  const transcribed = opt.relink ? Date.UTC(2026, 5, 10) : Math.max(last + 600000, Date.UTC(2026, 8, 1));
  const doc = {
    version: '2.0',
    pageInfo: { section: 3, owner: 27, book: ncodeBook, page, ...(vol ? { volume: vol } : {}) },
    metadata: { lastUpdated: new Date(Math.max(last + 660000, transcribed)).toISOString(), totalStrokes: pen.strokes.length, bounds: box(pen.strokes) },
    transcript: { lastTranscribed: lines ? new Date(transcribed).toISOString() : null, lines: lines ? out : [] },
    strokes: pen.strokes
  };
  const dir = join(root, 'pages', `B${book}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `P${page}.json`), serializePageDoc(doc));
  const pageTags = [...(opt.tags || []), ...(opt.moreTags || [])];
  if (pageTags.length) tags.pages[`${book}/${page}`] = pageTags;
  if (opt.rotate) orientation.pages[key] = opt.rotate;
  count++;
}

const sidecar = (name, data) => writeFileSync(join(root, 'pages', name), JSON.stringify(data, null, 2));
sidecar('_aliases.json', { 901: 'Field Dotted', '901v2': 'Field Dotted', 905: 'Site Planner' });
sidecar('_volumes.json', { version: 1, active: { 901: 2 } });
sidecar('_book-types.json', { version: 1, books: { 901: 'Work', 905: 'Planner' } });
sidecar('_orientation.json', orientation);
sidecar('_tags.json', tags);
console.log(`Wrote ${count} invented pages to ${root}`);
