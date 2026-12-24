import { CHUNK_SIZE, FieldValue, getAdminAuth, getAdminDb } from './_lib/admin.js';
import { isDocId, isNonEmptyString } from './_lib/validate.js';
import { getRequestId, logEvent } from './_lib/log.js';
import { getBearerToken } from './_lib/auth.js';

const ITEM_COLLECTIONS = ['links', 'cart_items', 'reminders', 'prompts'];

/**
 * POST /api/removeMember
 *
 * Body: { labelId, targetUid }. Authorization: Bearer <idToken>.
 * The body idToken is still accepted for tabs opened before the header change.
 *
 * Removes a member from a label (or lets a member leave it) by removing
 * targetUid from memberUids on all associated items and on the label doc,
 * and deleting members[targetUid]. Writes are chunked with the label update
 * committed last so a failed call can be retried.
 */
export default async function handler(req, res) {
  const requestId = getRequestId(req);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed', requestId });
  }

  const { labelId, targetUid } = req.body || {};
  const idToken = getBearerToken(req);
  if (!isDocId(labelId) || !isDocId(targetUid) || !isNonEmptyString(idToken, 4096)) {
    return res.status(400).json({ error: 'Invalid request', requestId });
  }

  if (String(labelId).startsWith('default_')) {
    return res.status(404).json({ error: 'Label not found', requestId });
  }

  let uid;
  let auth;
  let db;
  try {
    auth = getAdminAuth();
    db = getAdminDb();
  } catch (error) {
    logEvent('error', 'removeMember.failed', { requestId, uid, message: error.message });
    return res.status(500).json({ error: 'Server misconfigured', requestId });
  }

  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return res.status(401).json({ error: 'Invalid auth token', requestId });
  }

  try {
    const labelSnap = await db.collection('labels').doc(labelId).get();
    if (!labelSnap.exists) {
      return res.status(404).json({ error: 'Label not found', requestId });
    }

    const label = labelSnap.data();

    if (targetUid === label.ownerId) {
      return res.status(400).json({ error: 'The owner cannot be removed', requestId });
    }

    if (uid !== label.ownerId && uid !== targetUid) {
      return res.status(403).json({ error: 'Not allowed', requestId });
    }

    const isMember =
      (label.memberUids || []).includes(targetUid) ||
      Boolean((label.members || {})[targetUid]);
    if (!isMember) {
      return res.status(404).json({ error: 'Not a member of this label', requestId });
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
    logEvent('error', 'removeMember.failed', { requestId, uid, message: error.message });
    return res.status(500).json({ error: 'Internal Server Error', requestId });
  }
}
