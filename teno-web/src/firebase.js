import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { requireFirebaseConfig } from './lib/firebaseConfig';
import { connectLocalEmulators } from './lib/emulators';

const firebaseConfig = requireFirebaseConfig(import.meta.env);

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
connectLocalEmulators(import.meta.env, auth, db);
