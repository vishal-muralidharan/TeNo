/**
 * Grants the `admin` custom claim to one user. Feature flag writes need this claim.
 *
 * Usage: node scripts/set-admin-claim.js UID [--dry-run]
 */

import { pathToFileURL } from 'node:url';
import { getAdminAuth } from '../api/_lib/admin.js';

const USAGE = 'Usage: node scripts/set-admin-claim.js UID [--dry-run]';

/**
 * @param {string[]} argv arguments after the script name
 * @param {{ getAuth: () => object, write: (line: string) => void }} deps
 * @returns {Promise<number>} exit code
 */
export async function run(argv, { getAuth, write }) {
  const uid = argv.find((arg) => !arg.startsWith('--'));
  if (!uid) {
    write(USAGE);
    return 1;
  }

  if (argv.includes('--dry-run')) {
    write(`Dry run: would set the admin claim for uid ${uid}. Nothing changed.`);
    return 0;
  }

  try {
    const auth = getAuth();
    const { customClaims } = await auth.getUser(uid);
    await auth.setCustomUserClaims(uid, { ...customClaims, admin: true });
    write(`Granted the admin claim to ${uid}. The user must sign out and sign in again.`);
    return 0;
  } catch (error) {
    write(`Failed: ${error.message}`);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = await run(process.argv.slice(2), {
    getAuth: getAdminAuth,
    write: (line) => process.stdout.write(line + '\n'),
  });
  process.exitCode = code;
}
