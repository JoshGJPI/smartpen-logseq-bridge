/**
 * Start the dev build on its own profile and port, beside the installed app or another checkout's dev build:
 *
 *     node scripts/dev-profile.mjs <profile> <port>      (npm run dev:fieldbook)
 *
 * A script rather than `set X=Y&& vite` so it works the same in cmd, PowerShell and sh. The profile name is checked
 * by electron/profile.cjs. `--strictPort`: a taken port is an error, never another app's server.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { profileName } = require('../electron/profile.cjs');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const [name, port] = process.argv.slice(2);
if (!name || !/^\d{2,5}$/.test(port || '')) {
  console.error('Usage: node scripts/dev-profile.mjs <profile> <port>');
  process.exit(1);
}
profileName({ SMARTPEN_PROFILE: name }); // throws on a bad name

const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const child = spawn(process.execPath, [vite, '--port', port, '--strictPort'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, SMARTPEN_PROFILE: name },
});
child.on('exit', (code) => process.exit(code ?? 0));
