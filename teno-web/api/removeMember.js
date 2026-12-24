import { config } from 'dotenv';
import { resolve } from 'path';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

config({ path: resolve(process.cwd(), '.env.local') });

if (!getApps().length) {
  try {
    initializeApp({
      credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
    });
  } catch (error) {
    console.error('Firebase Admin initialization error:', error.stack);
  }
}

const ITEM_COLLECTIONS = ['links', 'cart_items', 'reminders', 'prompts'];
const CHUNK_SIZE = 450;

/**
 * POST /api/removeMember
 *
 * Body: { labelId, targetUid, idToken }
 *
 * Removes a member from a label (or lets a member leave it) by removing
 * targetUid from memberUids on all associated items and on the label doc,
 * and deleting members[targetUid]. Writes are chunked with the label update
 * committed last so a failed call can be retried.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { labelId, targetUid, idToken } = req.body || {};
  if (!labelId || !targetUid || !idToken) {
    return res.status(400).json({ error: 'Missing labelId, targetUid or idToken' });
  }

  if (String(labelId).startsWith('default_')) {
    return res.status(404).json({ error: 'Label not found' });
  }

  let uid;
  try {
    uid = (await getAuth().verifyIdToken(idToken)).uid;
  } catch {
    return res.status(401).json({ error: 'Invalid auth token' });
  }

  try {
    const db = getFirestore();
    const labelSnap = await db.collection('labels').doc(labelId).get();
    if (!labelSnap.exists) {
      return res.status(404).json({ error: 'Label not found' });
    }

    const label = labelSnap.data();

    if (targetUid === label.ownerId) {
      return res.status(400).json({ error: 'The owner cannot be removed' });
    }

    if (uid !== label.ownerId && uid !== targetUid) {
      return res.status(403).json({ error: 'Not allowed' });
    }

    const isMember =
      (label.memberUids || []).includes(targetUid) ||
      Boolean((label.members || {})[targetUid]);
    if (!isMember) {
      return res.status(404).json({ error: 'Not a member of this label' });
    }

    const ops = [];
    for (const name of ITEM_COLLECTIONS) {
      const itemsSnap = await db.collection(name).where('labelId', '==', labelId).get();
      for (const doc of itemsSnap.docs) {
        ops.push({
          ref: doc.ref,
          data: { memberUids: FieldValue.arrayRemove(targetUid) },
        });
      }
    }

    ops.push({
      ref: labelSnap.ref,
      data: {
        memberUids: FieldValue.arrayRemove(targetUid),
        [`members.${targetUid}`]: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      },
    });

    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = db.batch();
      ops.slice(i, i + CHUNK_SIZE).forEach((op) => batch.update(op.ref, op.data));
      await batch.commit();
    }

    return res.status(200).json({
      success: true,
      status: uid === targetUid ? 'left' : 'removed',
      labelId,
    });
  } catch (error) {
    console.error('Error removing member:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
