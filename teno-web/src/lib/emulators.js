import { connectAuthEmulator } from 'firebase/auth';
import { connectFirestoreEmulator } from 'firebase/firestore';

/**
 * Points a Firebase app at the local emulators when `npm run dev` runs with VITE_USE_EMULATORS=true.
 * A production build never does this. Use it to try feature flags without changing them for real people.
 * The ports are those of firebase.json, unless VITE_AUTH_EMULATOR_PORT or VITE_FIRESTORE_EMULATOR_PORT says otherwise.
 */
export function connectLocalEmulators(env, auth, db) {
  if (!env.DEV || env.VITE_USE_EMULATORS !== 'true') return;
  connectAuthEmulator(auth, `http://127.0.0.1:${env.VITE_AUTH_EMULATOR_PORT || 9099}`, { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', Number(env.VITE_FIRESTORE_EMULATOR_PORT || 8080));
}
