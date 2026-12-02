/**
 * electron/line-days.cjs: `_timeline.json` entries' `lineDays` (DATE-REFS-SPEC 1.2), read off
 * the raw PageDoc text in the hybrid layout and, as a fallback, any other JSON layout.
 */
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import { serialize } from '../../../mcp/__fixtures__/app-side.js';
import { dayKey } from '$lib/timeline.js';

const require = createRequire(import.meta.url);
const { buildLineDays } = require('../../../electron/line-days.cjs');

const at = (day, h = 9) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).getTime();
const stroke = (t, lineId = null) => ({ id: `s${t}`, startTime: t, endTime: t + 10, lineId, points: [[1, 2, t, 100], [3, 4, t + 5, 90]] });
const daysOf = (strokes) => {
  const d = {};
  for (const s of strokes) d[dayKey(s.startTime)] = (d[dayKey(s.startTime)] || 0) + 1;
  return d;
};
const doc = (lines, strokes) => ({
  version: '2.0',
  pageInfo: { section: 3, owner: 1, book: 388, page: 1 },
  metadata: { lastUpdated: '2026-12-01T00:00:00Z', totalStrokes: strokes.length, bounds: {} },
  transcript: { lastTranscribed: '2026-12-01T00:00:00Z', lines },
  strokes
});

describe('buildLineDays', () => {
  const strokes = [
    stroke(at('2026-11-04', 10), 'a'),
    stroke(at('2026-11-04', 8), 'a'),
    stroke(at('2026-12-01'), 'c'),
    stroke(at('2026-11-20')),
    stroke(at('2026-12-01', 7), 'gone')
  ];
  const lines = [{ id: 'a', text: 'Trusses tomorrow' }, { id: 'b', text: 'no ink' }, { id: 'c', text: 'Friday' }];
  const days = daysOf(strokes); // sorted keys: 11-04, 11-20, 12-01

  it('each line: the index of its earliest linked stroke\'s day, else null (hybrid layout)', () => {
    expect(buildLineDays(serialize(doc(lines, strokes)), days, dayKey)).toEqual([0, null, 2]);
  });

  it('a fully pretty-printed file reads the same', () => {
    expect(buildLineDays(JSON.stringify(doc(lines, strokes), null, 2), days, dayKey)).toEqual([0, null, 2]);
  });

  it('null with no transcript lines or unreadable text', () => {
    expect(buildLineDays(serialize(doc([], strokes)), days, dayKey)).toBeNull();
    expect(buildLineDays('{nope', days, dayKey)).toBeNull();
  });

  it('a line id with an escaped quote still matches', () => {
    const odd = [{ id: 'x"y', text: 'Monday' }];
    expect(buildLineDays(serialize(doc(odd, [stroke(at('2026-11-20'), 'x"y')])), { '2026-11-20': 1 }, dayKey)).toEqual([0]);
  });
});
