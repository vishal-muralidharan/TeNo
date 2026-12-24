import { doc, getDoc, collection, getDocs, query, where, setDoc, serverTimestamp } from 'firebase/firestore';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth, db } from '../firebase';
import { termsConsentFields } from '../lib/legal';

export async function deleteUserAccount(password) {
  const user = auth.currentUser;
  if (!user) throw new Error('No user is currently signed in.');

  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  const idToken = await user.getIdToken(true); // force refresh, after the fresh sign-in

  const response = await fetch('/api/delete-account', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    }
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to delete account');
  }

  return await response.json();
}

export async function exportUserData() {
  const user = auth.currentUser;
  if (!user) throw new Error('No user is currently signed in.');
  const uid = user.uid;

  const exportData = {
    profile: null,
    cart_items: [],
    reminders: [],
    saved_links: [],
    settings: [],
    prompts: [],
    shared_cart_items: [],
    shared_reminders: [],
    labels: [],
    links: [],
    errors: []
  };

  try {
    // 1. Profile (a failure here fails the whole export)
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (profileSnap.exists()) {
      exportData.profile = profileSnap.data();
    }

    // 2. Private subcollections
    try {
      const cartSnap = await getDocs(collection(db, 'users', uid, 'cart_items'));
      cartSnap.forEach(item => exportData.cart_items.push({ id: item.id, ...item.data() }));
    } catch (error) {
      exportData.errors.push({ source: 'cart_items', message: error.message });
    }

    try {
      const remindersSnap = await getDocs(collection(db, 'users', uid, 'reminders'));
      remindersSnap.forEach(item => exportData.reminders.push({ id: item.id, ...item.data() }));
    } catch (error) {
      exportData.errors.push({ source: 'reminders', message: error.message });
    }

    try {
      const savedLinksSnap = await getDocs(collection(db, 'users', uid, 'saved_links'));
      savedLinksSnap.forEach(item => exportData.saved_links.push({ id: item.id, ...item.data() }));
    } catch (error) {
      exportData.errors.push({ source: 'saved_links', message: error.message });
    }

    try {
      const settingsSnap = await getDocs(collection(db, 'users', uid, 'settings'));
      settingsSnap.forEach(item => exportData.settings.push({ id: item.id, ...item.data() }));
    } catch (error) {
      exportData.errors.push({ source: 'settings', message: error.message });
    }

    // 3. Shared/global collections
    try {
      const promptsQuery = query(collection(db, 'prompts'), where('memberUids', 'array-contains', uid));
      const promptsSnap = await getDocs(promptsQuery);
      promptsSnap.forEach(item => {
        if (item.data().ownerId === uid) {
          exportData.prompts.push({ id: item.id, ...item.data() });
        }
      });
    } catch (error) {
      exportData.errors.push({ source: 'prompts', message: error.message });
    }

    try {
      const sharedCartQuery = query(collection(db, 'cart_items'), where('memberUids', 'array-contains', uid));
      const sharedCartSnap = await getDocs(sharedCartQuery);
      sharedCartSnap.forEach(item => exportData.shared_cart_items.push({ id: item.id, ...item.data() }));
    } catch (error) {
      exportData.errors.push({ source: 'shared_cart_items', message: error.message });
    }

    try {
      const sharedRemindersQuery = query(collection(db, 'reminders'), where('memberUids', 'array-contains', uid));
      const sharedRemindersSnap = await getDocs(sharedRemindersQuery);
      sharedRemindersSnap.forEach(item => exportData.shared_reminders.push({ id: item.id, ...item.data() }));
    } catch (error) {
      exportData.errors.push({ source: 'shared_reminders', message: error.message });
    }

    try {
      const labelsQuery = query(collection(db, 'labels'), where('memberUids', 'array-contains', uid));
      const labelsSnap = await getDocs(labelsQuery);
      labelsSnap.forEach(item => {
        const data = item.data();
        exportData.labels.push({
          id: item.id,
          ...data,
          exportRole: data.ownerId === uid ? 'owner' : 'member'
        });
      });
    } catch (error) {
      exportData.errors.push({ source: 'labels', message: error.message });
    }

    try {
      const linksQuery = query(collection(db, 'links'), where('memberUids', 'array-contains', uid));
      const linksSnap = await getDocs(linksQuery);
      linksSnap.forEach(item => {
        if (item.data().ownerId === uid) {
          exportData.links.push({ id: item.id, ...item.data() });
        }
      });
    } catch (error) {
      exportData.errors.push({ source: 'links', message: error.message });
    }

    return exportData;
  } catch (error) {
    console.error("Error exporting user data:", error);
    throw new Error("Failed to export user data.");
  }
}

export async function acceptTermsAndConditions() {
  const user = auth.currentUser;
  if (!user) throw new Error('No user is currently signed in.');

  const userRef = doc(db, 'users', user.uid);
  await setDoc(userRef, {
    uid: user.uid,
    email: user.email || "",
    name: user.displayName || "",
    ...termsConsentFields(),
    updatedAt: serverTimestamp()
  }, { merge: true });
}
