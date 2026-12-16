/**
 * A separate profile for a test build: SMARTPEN_PROFILE=<name> keeps its settings, single-instance lock, MCP
 * endpoint file and caches in a sibling of the normal userData folder (`<userData>-<name>`), so it can run beside
 * the installed app. Unset (or empty) changes nothing. Pure string work, no Electron, so Vitest can run it.
 */
'use strict';

/** Letters, digits and `-` only: the name becomes part of a folder name. */
const PROFILE_RE = /^[A-Za-z0-9-]{1,40}$/;

/**
 * The profile named by the environment, or null for the normal one.
 * A bad name throws: falling back to the normal profile would open the real settings by accident.
 * @param {Record<string, string|undefined>} env
 * @returns {string|null}
 */
function profileName(env) {
  const raw = env && env.SMARTPEN_PROFILE;
  if (raw == null || raw === '') return null;
  if (!PROFILE_RE.test(raw)) {
    throw new Error(`SMARTPEN_PROFILE may hold only letters, digits and "-" (at most 40), not "${raw}"`);
  }
  return raw;
}

/** The profile's userData folder, beside the normal one. */
function profileUserDataDir(defaultUserData, name) {
  return name ? `${String(defaultUserData).replace(/[\\/]+$/, '')}-${name}` : defaultUserData;
}

/** A window title that ends with the profile's name. */
function profileTitle(title, name) {
  return name ? `${title} (${name})` : title;
}

module.exports = { PROFILE_RE, profileName, profileUserDataDir, profileTitle };
