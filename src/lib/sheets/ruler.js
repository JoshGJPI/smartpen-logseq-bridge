/** The rulers beside the sheet (pure): inches from the paper's corner, ticks as fine as the zoom leaves room for. */

/** Room between two ticks, and between two numbers, px. */
const TICK_PX = 5;
const LABEL_PX = 34;

const FINE = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1];
const COARSE = [1, 2, 3, 6, 12];

const fits = (steps, z, px) => steps.find((s) => s * z >= px) ?? steps[steps.length - 1];

/**
 * @param {{ z: number, start: number, length: number, inches: number }} o  px an inch, where 0 is (px), the ruler's
 *   length (px) and the paper's (inches)
 * @returns {{ d: string, labels: Array<{ at: number, text: string }> }} the ticks as one path, `at` px; a tick's height
 *   is 4 to 10 px up from y = 0
 */
export function rulerTicks({ z, start, length, inches }) {
  const every = fits(COARSE, z, LABEL_PX);
  const step = Math.min(every, fits(FINE, z, TICK_PX));
  const first = Math.max(0, Math.ceil(-start / z / step));
  const last = Math.min(Math.floor(inches / step + 1e-6), Math.floor((length - start) / z / step));
  let d = '';
  const labels = [];
  for (let n = first; n <= last; n++) {
    const inch = n * step;
    const px = Math.round((start + inch * z) * 10) / 10;
    const named = inch % every === 0;
    d += `M${px} 0v${named ? -10 : inch % 1 === 0 ? -7 : inch % 0.5 === 0 ? -5.5 : -4}`;
    if (named) labels.push({ at: px, text: String(inch) });
  }
  return { d, labels };
}
