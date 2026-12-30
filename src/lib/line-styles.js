/**
 * The styles a Pressure ink line can be drawn in on paper: sheets (lib/sheets/ink.js) and the Print dialog share them (pure).
 * A profile is a set of lib/sketch-width.js settings.
 */
import { normalizeProfile } from './sketch-width.js';

/** The app's default is made for handwriting and fills a drawing's hatching solid. */
export const LINE_STYLES = Object.freeze([
  { id: 'fine', label: 'Fine', profile: { minWidth: 0.05, maxWidth: 0.45, gamma: 1.2, pressureFloor: 20, pressureCeil: 550, smoothing: 3, slewLimit: 0.12, flatWidth: 0.17 } },
  { id: 'medium', label: 'Medium', profile: { minWidth: 0.08, maxWidth: 0.8, gamma: 1.5, pressureFloor: 40, pressureCeil: 650, smoothing: 5, slewLimit: 0.15, flatWidth: 0.17 } },
  { id: 'brush', label: 'Brush', profile: { minWidth: 0.06, maxWidth: 1.3, gamma: 1.6, pressureFloor: 60, pressureCeil: 600, smoothing: 5, slewLimit: 0.25, flatWidth: 0.17 } }
]);

/** A copy of a style's profile; `own` is the app's Pressure ink settings (style id 'own'). */
export function profileForStyle(id, own = null) {
  if (id === 'own') return normalizeProfile(own);
  const s = LINE_STYLES.find((x) => x.id === id) || LINE_STYLES[0];
  return { ...s.profile };
}
