/**
 * MyScript failures in plain words, and the batch stop rule (v3.31.0, V4-10): lib/myscript-errors.js.
 */
import { describe, it, expect } from 'vitest';
import {
  MyScriptError, myscriptFailureKind, stopsBatch, myscriptMessage, describeMyScriptFailure,
  batchStopText, monthKey, countRequest, requestsThisMonth
} from '$lib/myscript-errors.js';

describe('MyScriptError', () => {
  it('reads as a sentence and keeps the status and raw body', () => {
    const e = new MyScriptError(429, '{"code":"access.not.granted"}');
    expect(e.message).toMatch(/request limit is reached/);
    expect(e.message).not.toMatch(/code/);
    expect(e.status).toBe(429);
    expect(e.body).toBe('{"code":"access.not.granted"}');
  });
});

describe('myscriptFailureKind and stopsBatch', () => {
  it('classifies by status', () => {
    expect(myscriptFailureKind(new MyScriptError(401))).toBe('auth');
    expect(myscriptFailureKind(new MyScriptError(403))).toBe('auth');
    expect(myscriptFailureKind(new MyScriptError(429))).toBe('quota');
    expect(myscriptFailureKind(new MyScriptError(0, 'getaddrinfo ENOTFOUND'))).toBe('offline');
    expect(myscriptFailureKind(new MyScriptError(503))).toBe('server');
    expect(myscriptFailureKind(new MyScriptError(400))).toBe('other');
  });

  it('reads older and network messages', () => {
    expect(myscriptFailureKind(new Error('MyScript API error (429): {}'))).toBe('quota');
    expect(myscriptFailureKind(new TypeError('Failed to fetch'))).toBe('offline');
    expect(myscriptFailureKind(new Error('No strokes to transcribe'))).toBe('other');
    expect(myscriptFailureKind(null)).toBe('other');
  });

  it('stops a batch on keys, limit and no connection only', () => {
    expect(['auth', 'quota', 'offline'].every(stopsBatch)).toBe(true);
    expect(stopsBatch('server')).toBe(false);
    expect(stopsBatch('other')).toBe(false);
  });
});

describe('messages', () => {
  it('says what to do', () => {
    expect(myscriptMessage(401)).toMatch(/Settings → Handwriting recognition/);
    expect(myscriptMessage(0)).toMatch(/^Offline/);
    expect(myscriptMessage(502)).toMatch(/server error \(502\)/);
    expect(describeMyScriptFailure(new TypeError('Failed to fetch'))).toMatch(/^Offline/);
    expect(describeMyScriptFailure(new Error('No strokes to transcribe'))).toBe('No strokes to transcribe');
  });

  it('says how many pages are left', () => {
    expect(batchStopText(1, 3)).toBe('Stopped after 1 page; 3 pages not sent.');
    expect(batchStopText(0, 1)).toBe('Stopped at the first page; 1 page not sent.');
    expect(batchStopText(2, 0)).toBe('Stopped after 2 pages.');
  });
});

describe('the local request counter', () => {
  const nov = new Date(2026, 10, 25).getTime();
  const dec = new Date(2026, 11, 1).getTime();
  it('counts per local calendar month', () => {
    expect(monthKey(nov)).toBe('2026-11');
    let s = countRequest(null, nov);
    s = countRequest(s, nov);
    expect(s).toEqual({ month: '2026-11', n: 2 });
    expect(requestsThisMonth(s, nov)).toBe(2);
    expect(requestsThisMonth(s, dec)).toBe(0);
    expect(countRequest(s, dec)).toEqual({ month: '2026-12', n: 1 });
    expect(requestsThisMonth({ month: '2026-11', n: 'x' }, nov)).toBe(0);
  });
});
