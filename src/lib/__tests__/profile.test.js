import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { profileName, profileUserDataDir, profileTitle } = require('../../../electron/profile.cjs');

describe('test profile (electron/profile.cjs)', () => {
  it('is off when SMARTPEN_PROFILE is unset or empty', () => {
    expect(profileName({})).toBeNull();
    expect(profileName({ SMARTPEN_PROFILE: '' })).toBeNull();
    expect(profileName(undefined)).toBeNull();
  });

  it('takes letters, digits and "-"', () => {
    expect(profileName({ SMARTPEN_PROFILE: 'fieldbook' })).toBe('fieldbook');
    expect(profileName({ SMARTPEN_PROFILE: 'Test-2' })).toBe('Test-2');
  });

  it('refuses anything that could leave the folder, rather than using the normal profile', () => {
    for (const bad of ['../x', 'a/b', 'a\\b', 'a b', '..', 'a.b', 'é', ' ', 'x'.repeat(41), 'ok\n']) {
      expect(() => profileName({ SMARTPEN_PROFILE: bad })).toThrow(/SMARTPEN_PROFILE/);
    }
  });

  it('gives a sibling of the normal folder', () => {
    expect(profileUserDataDir('C:\\Roaming\\app', 'fieldbook')).toBe('C:\\Roaming\\app-fieldbook');
    expect(profileUserDataDir('/home/x/app/', 'a')).toBe('/home/x/app-a');
    expect(profileUserDataDir('C:\\Roaming\\app', null)).toBe('C:\\Roaming\\app');
  });

  it('ends the window title with the name', () => {
    expect(profileTitle('smartpen-bridge', 'fieldbook')).toBe('smartpen-bridge (fieldbook)');
    expect(profileTitle('smartpen-bridge', null)).toBe('smartpen-bridge');
  });
});
