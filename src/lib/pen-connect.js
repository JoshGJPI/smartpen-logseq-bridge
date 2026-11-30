/**
 * pen-connect.js: why a pen connection failed, in the pen chip's words (v4.0.0, V4-15).
 *
 * `pen-sdk.js` `connectPen()` rejects with the error that ended the attempt: our own timeout
 * ("Connection timeout - pen did not respond"), a disconnect mid-handshake ("Pen disconnected during
 * connection attempt"), or whatever Web Bluetooth / web_pen_sdk threw (the picker closed, no adapter,
 * "Already connected or connecting"). The chip shows a short reason and Try again; the Activity Log
 * keeps the full message.
 */

/**
 * @param {any} error  what connectPen() threw
 * @returns {{ kind: 'cancelled'|'timeout'|'dropped'|'bluetooth'|'busy'|'other', text: string, hint: string }|null}
 *   null when the user cancelled (no message), else the chip's text and a tooltip hint
 */
export function connectFailure(error) {
  const msg = String(error?.message ?? error ?? '');
  const low = msg.toLowerCase();
  const name = String(error?.name || '');
  if (name === 'NotFoundError' && /cancel|chosen|user/.test(low)) return null;
  if (/user cancel|cancelled|canceled|no device selected|chooser|chosen/.test(low)) return null;
  if (low.includes('timeout') || low.includes('timed out')) {
    return { kind: 'timeout', text: 'Couldn’t connect · pen asleep?',
      hint: 'The pen didn’t answer. Wake it (tap Ncode paper or press its button), then Try again.' };
  }
  if (low.includes('disconnected during')) {
    return { kind: 'dropped', text: 'Couldn’t connect · pen dropped the link',
      hint: 'The pen disconnected while connecting. Put the cap back on and off, then Try again.' };
  }
  if (/bluetooth|adapter|notsupported|not supported|globally disabled/.test(low) || name === 'NotSupportedError') {
    return { kind: 'bluetooth', text: 'Couldn’t connect · Bluetooth off?',
      hint: `Bluetooth isn’t available: ${msg}` };
  }
  if (low.includes('already connected or connecting')) {
    return { kind: 'busy', text: 'Couldn’t connect · still busy',
      hint: 'The last attempt hasn’t let go yet. Wait a moment, then Try again.' };
  }
  return { kind: 'other', text: 'Couldn’t connect', hint: msg || 'Connection failed. See the Activity Log.' };
}
