import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

// A batch holds at most 500 writes. Stay under it.
export const CHUNK_SIZE = 450;

export { FieldValue };

/**
 * Returns the shared Firebase Admin app, initialising it on first use.
 * Errors name the problem but never quote the value of the variable.
 */
export function getAdminApp() {
  const existing = getApps()[0];
  if (existing) return existing;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is missing');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON');
  }

  try {
    return initializeApp({ credential: cert(parsed) });
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not a service account');
  }
}

export function getAdminAuth() {
  getAdminApp();
  return getAuth();
}

export function getAdminDb() {
  getAdminApp();
  return getFirestore();
}
