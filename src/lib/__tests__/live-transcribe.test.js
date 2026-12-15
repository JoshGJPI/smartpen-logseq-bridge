/**
 * The live pen window's Transcribe, from the press to the file (docs/TIMELINE-LIVE-PEN-SPEC.md,
 * "Transcribe"). The stores, the plan, transcribeCanvas(), the MyScript parser and the Editor's
 * save are the app's own; the MyScript server and the disk are faked.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

const disk = vi.hoisted(() => new Map());
vi.mock('$lib/storage/local-store.js', async (original) => ({
  ...(await original()),
  getPage: vi.fn(async (b, p) => structuredClone(disk.get(`${b}/${p}`) || null)),
  recordRetimes: vi.fn(async () => ({ version: 1, pages: {} })),
  savePage: vi.fn(async (b, p, doc) => { disk.set(`${b}/${p}`, structuredClone(doc)); return { path: 'x' }; })
}));
vi.mock('$lib/storage/refresh.js', () => ({ refreshAfterSave: vi.fn() }));

import { strokes, addStroke, clearStrokes } from '$stores/strokes.js';
import { markStrokesDeleted, clearDeletedIndices } from '$stores/pending-changes.js';
import { pageTranscriptions, clearTranscription, setIsTranscribing, updatePageTranscriptionLines } from '$stores/transcription.js';
import { resetPages } from '$stores/transcript-reset.js';
import { pageOrientations } from '$stores/orientation.js';
import { myscriptAppKey, myscriptHmacKey, dataRoot, dataFolderReady } from '$stores/settings.js';
import { penConnected } from '$stores/pen.js';
import { activeTab } from '$stores/ui.js';
import { toast, dismissToast } from '$stores/toast.js';
import { confirmRequest, registerConfirmHost } from '$stores/confirm.js';
import { destination, navigateTo } from '$stores/viewer.js';
import { saveCanvasPages } from '$stores/canvas-save.js';
import { liveWindow, liveView, livePicked, noteLiveStroke, liveInkDot, firstSight } from '$stores/live-ink.js';
import { transcribeLivePage, liveRuns, liveRunning } from '$stores/live-transcribe.js';
import { liveNotSent, liveTranscribePlan } from '$lib/live-ink.js';
import { requestReview, reviewRequest } from '$stores/review-request.js';
import { editorLinesForRun } from '$lib/editor-lines.js';
import { computePageChangesFolder } from '$lib/storage/page-changes.js';

const INFO = { section: 3, owner: 1012, book: 388, page: 42 };
const KEY = 'S3/O1012/B388/P42';
const T = new Date(2026, 11, 15, 14, 0).getTime();

let now, requests, text, reply, closeHost;

/** Store a stroke as the pen would; `live: false` for ink that came from the disk. */
function ink(points, { page = 42, live = true, label, ...extra } = {}) {
  const startTime = (now += 300);
  vi.setSystemTime(now + 150);
  const s = {
    pageInfo: { ...INFO, page }, startTime, endTime: startTime + 100,
    dotArray: points.map(([x, y], i) => ({ x, y, f: 400, timestamp: startTime + i })), ...extra
  };
  if (live) {
    noteLiveStroke(s);
    const at = (dotType, x, y) => liveInkDot({ dotType, x, y, timeStamp: startTime }, s.pageInfo);
    at(0, -1, -1); at(1, ...points[0]); at(2, 0, 0);
  }
  addStroke(s);
  text.set(startTime, label || null);
  return String(startTime);
}
/** A written row: wiggly letters at y (Ncode), read back as `label`. */
function row(label, y, opt = {}) {
  return Array.from({ length: 8 }, (_, i) => ink(
    Array.from({ length: 12 }, (_, k) => [8 + i * 1.7 + Math.sin(k / 2) * 0.5, y + 1 + Math.cos(k / 2 + i) * 0.9]), { ...opt, label }
  ));
}
const line = (x0, x1, y) => Array.from({ length: 30 }, (_, i) => [x0 + ((x1 - x0) * i) / 29, y + (i % 2) * 0.03]);
const underline = (y, opt) => ink(line(8, 24, y), opt);
/** A task box drawn in one go, left of a row at y. */
const box = (y, label) => ink(
  [[5, y], [6.4, y], [6.4, y + 1.4], [5, y + 1.4], [5, y]].flatMap(([x, yy], i, a) => {
    const [nx, ny] = a[Math.min(i + 1, 4)];
    return [0, 0.25, 0.5, 0.75].map((f) => [x + (nx - x) * f, yy + (ny - yy) * f]);
  }), { label }
);

/** MyScript: one line per label, boxed by its strokes, in millimetres from the batch's top left. */
function recognise(body) {
  const mm = 25.4 / 96;
  const rows = new Map();
  const sent = JSON.parse(body).strokeGroups[0].strokes;
  requests.push(sent.map((s) => String(s.t[0])));
  for (const s of sent) {
    const label = text.get(s.t[0]) || '~';
    if (!rows.has(label)) rows.set(label, { x: [], y: [] });
    rows.get(label).x.push(...s.x);
    rows.get(label).y.push(...s.y);
  }
  const lines = [...rows].map(([label, b]) => ({
    label, x: Math.min(...b.x) * mm - 1, y: Math.min(...b.y) * mm - 1,
    X: Math.max(...b.x) * mm - 1, Y: Math.max(...b.y) * mm - 1
  })).sort((a, b) => a.y - b.y);
  const words = lines.flatMap((l, i) => {
    const ws = l.label.split(' '), w = (l.X - l.x) / ws.length;
    return [...(i ? [{ label: '\n' }] : []),
      ...ws.map((t, k) => ({ label: t, 'bounding-box': { x: l.x + k * w, y: l.y, width: w, height: l.Y - l.y } }))];
  });
  return { status: 200, body: JSON.stringify({ label: lines.map((l) => l.label).join('\n'), words }) };
}

const waiting = (key = KEY) => get(pageTranscriptions).get(key);
const lines = (key = KEY) => waiting(key)?.lines.map((l) => l.text);
const saved = (page = 42) => disk.get(`388/${page}`);
const savedText = () => saved().transcript.lines.map((l) => l.text);
const save = (page = 42) => saveCanvasPages([`388-${page}`]);
const note = () => get(liveRuns).get('388/42')?.note;

/** Answer the next in-app question. */
function answer(yes) {
  const asked = [];
  const un = confirmRequest.subscribe((r) => {
    if (!r) return;
    asked.push(r);
    queueMicrotask(() => { confirmRequest.set(null); r.resolve(yes); });
  });
  return { asked, un };
}

beforeEach(() => {
  vi.useFakeTimers({ now: T, toFake: ['Date'] });
  now = T;
  disk.clear();
  requests = [];
  text = new Map();
  reply = recognise;
  window.electronAPI = { myscriptApiCall: vi.fn(async (_a, _h, body) => reply(body)) };
  myscriptAppKey.set('test');
  myscriptHmacKey.set('test');
  dataRoot.set('C:/test');
  dataFolderReady.set(true);
  clearDeletedIndices();
  clearStrokes();
  clearTranscription();
  resetPages.set(new Map());
  pageOrientations.set({});
  liveRuns.set(new Map());
  setIsTranscribing(false);
  dismissToast();
  activeTab.set('dates');
  navigateTo('timeline');
  penConnected.set(false);
  penConnected.set(true);
  liveView.set('in');
  closeHost = registerConfirmHost();
});
afterEach(() => {
  closeHost();
  penConnected.set(false);
  vi.useRealTimers();
});

describe('what is sent', () => {
  it('is the page\'s new ink: not grey, linked, Not text or deleted ink, nor another page\'s', async () => {
    row('old', 5, { live: false });
    row('other page', 5, { page: 43 });
    const sent = row('Call Troy', 10);
    ink([[8, 14], [9, 15]], { blockUuid: 'L1' });
    ink([[8, 14], [9, 15]], { textless: true });
    ink([[8, 14], [9, 15]]);
    markStrokesDeleted([get(strokes).length - 1]);
    await transcribeLivePage();
    expect(requests).toEqual([sent]);
    expect(lines()).toEqual(['Call Troy']);
    expect(disk.size).toBe(0); // it waits for Save
  });

  it('is the page picked from the chips', async () => {
    const first = row('first page', 5);
    row('second page', 5, { page: 43 });
    livePicked.set('388/42');
    await transcribeLivePage();
    expect(requests).toEqual([first]);
  });

  it('leaves decorative ink out, says which, and keeps a task box', async () => {
    const sent = [...row('Call Troy', 10)];
    const u = underline(12.3);
    const b = box(13.6, 'TODO Order steel');
    sent.push(b, ...row('TODO Order steel', 13.4));
    await transcribeLivePage();
    expect(requests[0]).not.toContain(u);
    expect(new Set(requests[0])).toEqual(new Set(sent));
    expect(get(liveRuns).get('388/42')).toMatchObject({ note: null, stats: { underlines: 1, boxes: 0, circles: 0 } });
    await save();
    expect(saved().transcript.lines.map((l) => [l.text, l.checked])).toEqual([['Call Troy', null], ['Order steel', false]]);
    const link = (id) => saved().strokes.find((s) => s.id === `s${id}`).lineId;
    expect(link(u)).toBe(null);
    for (const id of sent) expect(link(id)).toBeTruthy();
    expect(saved().strokes.some((s) => s.textless)).toBe(false);
  });

  it('knows a short underline by the writing on it, even when that is linked already', async () => {
    row('Call Troy', 10, { live: false, blockUuid: 'L1' });
    ink(line(8, 11.2, 12.2)); // 7.6 mm
    await transcribeLivePage();
    expect(requests).toEqual([]);
    expect(note()).toBe('Nothing new to transcribe');
  });

  it('a turned page goes upright, its underline found, its ink linked', async () => {
    pageOrientations.set({ '388/42': 90 });
    // Shown turned 90 degrees clockwise, the stored page's y runs right to left and its x runs down.
    const turn = (pts) => pts.map(([x, y]) => [y, 80 - x]);
    const ids = Array.from({ length: 8 }, (_, i) => ink(turn(
      Array.from({ length: 12 }, (_, k) => [8 + i * 1.7 + Math.sin(k / 2) * 0.5, 11 + Math.cos(k / 2 + i) * 0.9])), { label: 'Sideways' }));
    const u = ink(turn(line(8, 24, 12.3)));
    await transcribeLivePage();
    expect(requests).toEqual([ids]);
    expect(waiting().rotation).toBe(90);
    await save();
    expect(savedText()).toEqual(['Sideways']);
    for (const s of saved().strokes) expect(!!s.lineId).toBe(s.id !== `s${u}`);
  });
});

describe('pressing it again', () => {
  it('before Save sends the first run\'s ink too, so no line is lost or doubled', async () => {
    row('one', 5);
    underline(7.4);
    await transcribeLivePage();
    row('two', 10);
    expect(liveNotSent(get(liveWindow).page.strokes, waiting(), get(liveRuns).get('388/42').leftOut)).toBe(8);
    await transcribeLivePage();
    expect(lines()).toEqual(['one', 'two']);
    await save();
    expect(savedText()).toEqual(['one', 'two']);
    expect(saved().strokes.filter((s) => !s.lineId)).toHaveLength(1); // the underline
    expect(waiting()).toBeUndefined();
  });

  it('includes ink of an Editor run that is older than the sitting', async () => {
    const old = row('from disk', 5, { live: false });
    row('new', 10);
    pageTranscriptions.set(new Map([[KEY, { pageInfo: INFO, lines: [], transcribedStrokeIds: old }]]));
    await transcribeLivePage();
    expect(lines()).toEqual(['from disk', 'new']);
  });

  it('after Save sends only the new ink, and its lines are added', async () => {
    row('one', 5);
    await transcribeLivePage();
    await save();
    expect(get(strokes).every((s) => s.blockUuid)).toBe(true);
    await transcribeLivePage();
    expect(note()).toBe('Nothing new to transcribe');
    const fresh = row('two', 10);
    await transcribeLivePage();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual(fresh);
    await save();
    expect(savedText()).toEqual(['one', 'two']);
    expect(saved().strokes.every((s) => s.lineId)).toBe(true);
  });

  it('a word added to the row after the run is not taken for transcribed by the save', async () => {
    row('Call', 5);
    await transcribeLivePage();
    const word = Array.from({ length: 4 }, (_, i) => ink([[30 + i * 2, 5.2], [31 + i * 2, 6.6]], { label: 'Troy' }));
    await save();
    expect(saved().strokes.filter((s) => !s.lineId).map((s) => s.id)).toEqual(word.map((t) => `s${t}`));
    await transcribeLivePage();
    expect(requests.at(-1)).toEqual(word);
    await save();
    expect(savedText()).toEqual(['Call', 'Troy']);
  });

  it('a stroke retimed between the run and the save is still linked', async () => {
    row('one', 5);
    await transcribeLivePage();
    strokes.update((all) => all.map((s, i) => (i ? s : { ...s, startTime: s.startTime - 60_000, retimedFrom: { id: `s${s.startTime}` } })));
    await save();
    expect(saved().strokes.every((s) => s.lineId)).toBe(true);
  });

  it('with nothing new sends nothing', async () => {
    row('one', 5);
    await transcribeLivePage();
    await transcribeLivePage();
    expect(requests).toHaveLength(1);
    expect(note()).toBe('Nothing new to transcribe');
    expect(lines()).toEqual(['one']);
  });

  it('leaves out ink of the waiting run deleted since', async () => {
    row('one', 5);
    row('two', 10);
    await transcribeLivePage();
    markStrokesDeleted([0, 1, 2, 3, 4, 5, 6, 7]);
    await transcribeLivePage();
    expect(lines()).toEqual(['two']);
  });
});

describe('when it asks or refuses', () => {
  const edit = () => updatePageTranscriptionLines(KEY, [{ text: 'fixed', yBounds: { minY: 1, maxY: 4 } }], { editorBaseIds: [] });

  it('asks before replacing lines edited by hand', async () => {
    row('one', 5);
    await transcribeLivePage();
    edit();
    row('two', 10);
    const no = answer(false);
    await transcribeLivePage();
    no.un();
    expect(no.asked).toHaveLength(1);
    expect(no.asked[0].message).toMatch(/save first/);
    expect(lines()).toEqual(['fixed']);
    expect(requests).toHaveLength(1);
    const yes = answer(true);
    await transcribeLivePage();
    yes.un();
    expect(lines()).toEqual(['one', 'two']);
  });

  it('refuses a page waiting to be re-transcribed', async () => {
    row('one', 5);
    resetPages.set(new Map([['B388/P42', {}]]));
    await transcribeLivePage();
    expect(note()).toMatch(/in the Editor/);
    resetPages.set(new Map());
    pageTranscriptions.set(new Map([[KEY, { pageInfo: INFO, lines: [], replace: true, transcribedStrokeIds: [] }]]));
    await transcribeLivePage();
    expect(requests).toHaveLength(0);
  });

  it('does nothing while another transcription runs', async () => {
    row('one', 5);
    setIsTranscribing(true);
    await transcribeLivePage();
    expect(requests).toHaveLength(0);
  });

  it('says what went wrong, and keeps the ink and the earlier result', async () => {
    row('one', 5);
    await transcribeLivePage();
    row('two', 10);
    reply = () => ({ status: 500, body: '{"raw":"body"}' });
    await transcribeLivePage();
    expect(get(liveRuns).get('388/42')).toMatchObject({ failed: true });
    expect(note()).not.toMatch(/raw/);
    expect(lines()).toEqual(['one']);
    expect(get(liveRunning)).toBe(null);
    expect(get(strokes)).toHaveLength(16);
  });

  it('leaves the Timeline and the left tab as they were', async () => {
    row('one', 5);
    await transcribeLivePage();
    expect(get(activeTab)).toBe('dates');
    expect(get(destination)).toBe('timeline');
    expect(get(toast)).toBe(null);
  });
});

describe('during the request', () => {
  /** Hold MyScript's answer until the test lets it go. */
  function held() {
    let release;
    const gate = new Promise((r) => { release = r; });
    reply = async (body) => { await gate; return recognise(body); };
    return release;
  }

  it('new ink, and another page, don\'t change what was sent or where it lands', async () => {
    const sent = row('one', 5);
    const release = held();
    const run = transcribeLivePage();
    expect(get(liveRunning)).toBe('388/42');
    row('two', 10);
    row('next page', 5, { page: 43 });
    release();
    await run;
    expect(requests).toEqual([sent]);
    expect(lines()).toEqual(['one']);
    expect(waiting('S3/O1012/B388/P43')).toBeUndefined();
    const page = get(liveWindow).sitting.pages[0];
    expect(liveNotSent(page.strokes, waiting(), get(liveRuns).get('388/42').leftOut)).toBe(8);
  });

  it('the pen dropping lets it finish, and the dialog opens on the result', async () => {
    row('one', 5);
    const { n } = get(reviewRequest);
    const release = held();
    const run = transcribeLivePage();
    penConnected.set(false);
    liveView.set('away'); // the window unmounts
    release();
    await run;
    expect(lines()).toEqual(['one']);
    expect(get(reviewRequest)).toEqual({ pageKey: KEY, n: n + 1 });
    expect(get(toast)).toBe(null);
  });

  it('with the window gone and another dialog open, a toast offers Review', async () => {
    row('one', 5);
    const { n } = get(reviewRequest);
    const release = held();
    const run = transcribeLivePage();
    penConnected.set(false);
    liveView.set('away');
    document.body.innerHTML = '<div aria-modal="true"></div>';
    release();
    await run;
    document.body.innerHTML = '';
    expect(get(reviewRequest).n).toBe(n);
    expect(get(toast).text).toMatch(/1 line transcribed, not saved/);
    expect(get(toast).actions.map((a) => a.label)).toEqual(['Review…', 'Save…']);
  });
});

describe('the dialog opens by itself', () => {
  const asked = async (run) => {
    const { n } = get(reviewRequest);
    await run();
    return get(reviewRequest).n - n;
  };

  it('when the result arrives, on that page', async () => {
    row('one', 5);
    expect(await asked(transcribeLivePage)).toBe(1);
    expect(get(reviewRequest).pageKey).toBe(KEY);
  });

  it('not when nothing was sent, or MyScript failed', async () => {
    row('one', 5);
    await transcribeLivePage();
    expect(await asked(transcribeLivePage)).toBe(0);
    row('two', 10);
    reply = () => ({ status: 500, body: '' });
    expect(await asked(transcribeLivePage)).toBe(0);
  });

  it('not over another dialog, nor while typing', async () => {
    document.body.innerHTML = '<div aria-modal="true"></div>';
    row('one', 5);
    expect(await asked(transcribeLivePage)).toBe(0);
    document.body.innerHTML = '<input>';
    document.querySelector('input').focus();
    row('two', 10);
    expect(await asked(transcribeLivePage)).toBe(0);
    document.body.innerHTML = '';
    expect(lines()).toEqual(['one', 'two']);
  });
});

describe('a line with the same words as a saved one, as far down its own batch', () => {
  // Each batch is measured from its own top, so both lines read as 1-3 mm down (2026-12-15).
  async function two() {
    row('Action items', 5);
    await transcribeLivePage();
    await save();
    row('Action items', 30);
    await transcribeLivePage();
  }

  it('is saved, and its ink linked', async () => {
    await two();
    await save();
    expect(savedText()).toEqual(['Action items', 'Action items']);
    expect(new Set(saved().strokes.map((s) => s.lineId)).size).toBe(2);
    expect(saved().strokes.every((s) => s.lineId)).toBe(true);
  });

  it('shows in the dialog, and is saved from it', async () => {
    await two();
    await reviewed((ls) => {
      expect(ls.map((l) => l.syncStatus)).toEqual(['synced', 'new']);
      return ls;
    });
    await save();
    expect(savedText()).toEqual(['Action items', 'Action items']);
  });

  it('counts as a change in the save dialog', async () => {
    await two();
    const changes = await computePageChangesFolder('388', 42, get(strokes), waiting(), new Set());
    expect(changes.transcriptionChanged).toBe(true);
  });

  it('on a turned page too', async () => {
    pageOrientations.set({ '388/42': 180 });
    await two();
    await reviewed((ls) => { expect(ls).toHaveLength(2); return ls; });
    await save();
    expect(savedText()).toEqual(['Action items', 'Action items']);
  });

  it('but the same run saved twice adds nothing', async () => {
    row('Action items', 5);
    await transcribeLivePage();
    const run = waiting();
    await save();
    pageTranscriptions.set(new Map([[KEY, run]]));
    await save();
    expect(savedText()).toEqual(['Action items']);
  });
});

// What ReviewEditorHost.svelte does with the dialog's result (tests here can't mount components).
async function reviewed(edit) {
  const doc = disk.get('388/42');
  const merged = editorLinesForRun(doc, waiting());
  updatePageTranscriptionLines(KEY, edit(merged), { editorBaseIds: merged.map((l) => l.blockUuid).filter(Boolean) });
}

describe('Review…', () => {
  it('edits wait for Save, then are the page\'s lines, with the saved ones not doubled', async () => {
    row('saved line', 5);
    await transcribeLivePage();
    await save();
    row('nw line', 10);
    await transcribeLivePage();
    await reviewed((ls) => {
      expect(ls.map((l) => l.text)).toEqual(['saved line', 'nw line']);
      return ls.map((l) => (l.text === 'nw line' ? { ...l, text: 'new line' } : l));
    });
    expect(savedText()).toEqual(['saved line']);
    await save();
    expect(savedText()).toEqual(['saved line', 'new line']);
    expect(saved().strokes.every((s) => s.lineId)).toBe(true);
    const fresh = row('three', 15);
    await transcribeLivePage();
    expect(requests.at(-1)).toEqual(fresh);
  });

  it('edits outlast the pen', async () => {
    row('one', 5);
    await transcribeLivePage();
    penConnected.set(false);
    await reviewed((ls) => ls.map((l) => ({ ...l, text: 'won' })));
    await save();
    expect(savedText()).toEqual(['won']);
  });

  it('is asked for by page, outside the window', () => {
    const { n } = get(reviewRequest);
    requestReview(KEY);
    expect(get(reviewRequest)).toEqual({ pageKey: KEY, n: n + 1 });
  });
});

it('liveTranscribePlan: nothing on the page is nothing to send', () => {
  expect(liveTranscribePlan({ strokes: [], pageKey: '388/42' })).toMatchObject({ send: [], refusal: 'nothing' });
});

it('firstSight: once per sitting, so the day\'s first save (the window mounts again) doesn\'t scroll the feed', () => {
  expect(firstSight(T)).toBe(true);
  expect(firstSight(T)).toBe(false);
  expect(firstSight(T + 1)).toBe(true);
});
