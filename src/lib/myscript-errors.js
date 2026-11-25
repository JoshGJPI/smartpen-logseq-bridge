/**
 * myscript-errors.js: MyScript failures in plain words, and when a batch stops (v3.31.0, V4-10).
 *
 * Before 3.31 every failure was logged as `MyScript API error (429): {raw JSON}`, and a multi-page
 * Transcribe or the bulk Relink kept sending one request per page with bad keys or the monthly quota
 * spent. Now a failure carries its HTTP status, reads as a sentence, and a batch stops on the ones that
 * would fail for every page: rejected keys (401 / 403), the request limit (429) and no connection.
 * A server error (5xx) or a page-specific refusal lets the batch go on.
 *
 * The local request counter counts this app's requests per calendar month, so "2,000 a month" has a
 * number beside it. It lives in localStorage (in <userData>), never the data folder, and counts only
 * what this machine sent.
 */

export const FREE_REQUESTS_PER_MONTH = 2000;

/** An error from a MyScript request, with its HTTP status (0 = no answer) and the raw body for the log. */
export class MyScriptError extends Error {
  constructor(status, body = '') {
    super(myscriptMessage(status));
    this.name = 'MyScriptError';
    this.status = Number(status) || 0;
    this.body = String(body || '');
  }
}

const OFFLINE_RE = /failed to fetch|network|enotfound|econnrefused|econnreset|etimedout|eai_again|getaddrinfo|socket hang up|offline/i;

/**
 * What kind of failure this is.
 * @param {unknown} err  an Error, MyScriptError or anything thrown
 * @returns {'auth'|'quota'|'offline'|'server'|'other'}
 */
export function myscriptFailureKind(err) {
  const status = Number(err && err.status);
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'quota';
  if (status >= 500) return 'server';
  const msg = `${(err && err.message) || ''} ${(err && err.body) || ''}`;
  if (status === 0 && err instanceof MyScriptError) return 'offline';
  if (!status && OFFLINE_RE.test(msg)) return 'offline';
  // An older message shape: "MyScript API error (429): …"
  const m = msg.match(/\((\d{3})\)/);
  if (m) return myscriptFailureKind({ status: Number(m[1]) });
  return 'other';
}

/** A batch stops on these: every later page would fail the same way. */
export function stopsBatch(kind) {
  return kind === 'auth' || kind === 'quota' || kind === 'offline';
}

/** The sentence for a status (0 = MyScript not reached). */
export function myscriptMessage(status) {
  const s = Number(status) || 0;
  if (s === 401 || s === 403) return 'MyScript rejected the keys. Check them in Settings → Handwriting recognition.';
  if (s === 429) return `MyScript's request limit is reached (the free plan allows ${FREE_REQUESTS_PER_MONTH.toLocaleString('en-US')} a month). Try again later.`;
  if (s === 0) return 'Offline: MyScript could not be reached. Check the connection and try again.';
  if (s >= 500) return `MyScript had a server error (${s}). Try again in a few minutes.`;
  return `MyScript refused the request (${s}).`;
}

/** The plain message for anything thrown by a MyScript call. */
export function describeMyScriptFailure(err) {
  const kind = myscriptFailureKind(err);
  if (err instanceof MyScriptError) return err.message;
  if (kind === 'offline') return myscriptMessage(0);
  if (kind === 'auth') return myscriptMessage(401);
  if (kind === 'quota') return myscriptMessage(429);
  return (err && err.message) || String(err);
}

/**
 * The banner's second sentence for a stopped batch.
 * @param {number} done  pages read before it stopped
 * @param {number} left  pages not sent
 */
export function batchStopText(done, left) {
  const pages = (n) => `${n} ${n === 1 ? 'page' : 'pages'}`;
  if (!left) return done ? `Stopped after ${pages(done)}.` : 'Nothing was read.';
  return `${done ? `Stopped after ${pages(done)}` : 'Stopped at the first page'}; ${pages(left)} not sent.`;
}

/** "YYYY-MM" in local time. */
export function monthKey(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Count one request. A new month starts again at 1.
 * @param {{month?: string, n?: number}|null} state
 * @returns {{month: string, n: number}}
 */
export function countRequest(state, ms = Date.now()) {
  const month = monthKey(ms);
  const n = state && state.month === month && Number.isFinite(state.n) ? state.n : 0;
  return { month, n: n + 1 };
}

/** This month's count from a stored state (0 for another month or none). */
export function requestsThisMonth(state, ms = Date.now()) {
  return state && state.month === monthKey(ms) && Number.isFinite(state.n) ? state.n : 0;
}
