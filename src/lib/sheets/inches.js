/**
 * Inches as they are typed and shown on a sheet (pure): `4 1/2"`, `4-1/2`, `4.5`, `1/2`.
 */
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

const GLYPHS = { '¼': '1/4', '½': '1/2', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };

/** What was typed, in inches, or null when it isn't a length. */
export function parseInches(text) {
  const s = String(text ?? '')
    .replace(/[¼½¾⅛⅜⅝⅞]/g, (c) => ` ${GLYPHS[c]}`)
    .replace(/−/g, '-')
    .replace(/(["”″]|\s*in\.?)\s*$/i, '')
    .trim();
  const m = s.match(/^(-?)\s*(?:(\d+)[\s-]+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+\.?\d*|\.\d+))$/);
  if (!m) return null;
  let v;
  if (m[7] !== undefined) v = Number(m[7]);
  else {
    const [whole, num, den] = m[2] !== undefined ? [m[2], m[3], m[4]] : [0, m[5], m[6]];
    if (Number(den) === 0) return null;
    v = Number(whole) + Number(num) / Number(den);
  }
  if (!Number.isFinite(v)) return null;
  return m[1] && v !== 0 ? -v : v;
}

/** `4 1/2"`: a sixteenth when the length is one, else its decimals (`4.53"`), so the box never says a size it isn't. */
export function formatInches(v) {
  if (!Number.isFinite(v)) return '';
  const sixteenths = Math.round(Math.abs(v) * 16);
  if (Math.abs(Math.abs(v) * 16 - sixteenths) > 0.03) return `${Number(v.toFixed(2))}"`;
  const whole = Math.floor(sixteenths / 16);
  const rest = sixteenths % 16;
  const g = gcd(rest, 16);
  const frac = rest ? `${rest / g}/${16 / g}` : '';
  return `${v < 0 && sixteenths ? '-' : ''}${[whole || !frac ? whole : '', frac].filter((x) => x !== '').join(' ')}"`;
}

/** "150%" or "150" → 1.5; null when it isn't a percentage above 0. */
export function parsePercent(text) {
  const m = String(text ?? '').trim().match(/^(\d+\.?\d*|\.\d+)\s*%?$/);
  const v = m ? Number(m[1]) / 100 : NaN;
  return v > 0 && Number.isFinite(v) ? v : null;
}

export const formatPercent = (v) => `${Number((v * 100).toFixed(1))}%`;
