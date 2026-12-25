import { CHUNK_SIZE, FieldValue, getAdminAuth, getAdminDb } from './_lib/admin.js';
import { isNonEmptyString } from './_lib/validate.js';
import { isLimited, recordFailure } from './_lib/rateLimit.js';
import { getRequestId, logEvent } from './_lib/log.js';
import { getBearerToken } from './_lib/auth.js';
import { isFlagOn } from './_lib/flags.js';

/**
 * POST /api/joinLabel
 *
 * Body: { inviteToken }. Authorization: Bearer <idToken>.
 * The body idToken is still accepted for tabs opened before the header change.
 *
 * 1. Verifies the idToken and extracts uid.
 * 2. Finds the label doc by inviteToken (searches root `labels` collection).
 * 3. Writes are chunked, with the label update committed last:
 *    a. Adds uid to label.memberUids + label.members map.
 *    b. Adds uid to memberUids on ALL items associated with that labelId,
 *       across `links`, `cart_items`, and `reminders` root collections.
 * 4. Returns { success, status, labelId, labelName, type } so the frontend
 *    can redirect the user to the correct tab (links | cart | reminders).
 * 403 while the `shared` feature flag is off.
 * 429 after 10 failed invite lookups in 15 minutes (counted in rate_limits/{uid}).
 */
export default async function handler(req, res) {
  const requestId = getRequestId(req);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed', requestId });
  }

  const { inviteToken } = req.body || {};
  const idToken = getBearerToken(req);

  if (!isNonEmptyString(inviteToken, 128) || !isNonEmptyString(idToken, 4096)) {
    return res.status(400).json({ error: 'Invalid request', requestId });
  }

  let uid;
  let auth;
  let db;
  try {
    auth = getAdminAuth();
    db = getAdminDb();
  } catch (error) {
    logEvent('error', 'joinLabel.failed', { requestId, uid, message: error.message });
    return res.status(500).json({ error: 'Server misconfigured', requestId });
  }

  // 1. Verify auth token
  let decodedToken;
  try {
    decodedToken = await auth.verifyIdToken(idToken);
  } catch {
    return res.status(401).json({ error: 'Invalid auth token', requestId });
  }

  try {
    uid = decodedToken.uid;
    if (!(await isFlagOn(db, 'shared'))) {
      return res.status(403).json({ error: 'Sharing is off for now', requestId });
    }
    if (await isLimited(db, uid, { limit: 10, windowMs: 900000 })) {
      res.setHeader('Retry-After', 900);
      return res.status(429).json({ error: 'Too many attempts', requestId });
    }
    let name = decodedToken.name || '';
    let email = decodedToken.email || '';
    if (!name || !email) {
      const account = await auth.getUser(uid);
      name = name || account.displayName || '';
      email = email || account.email || '';
    }
    name = name || 'Unknown User';

    // 2. Find label by inviteToken: owner-only label_invites first, then the token on the label (older labels)
    let labelDoc;
    const inviteSnapshot = await db
      .collection('label_invites')
      .where('token', '==', inviteToken)
      .get();

    if (!inviteSnapshot.empty) {
      const labelSnapshot = await db.collection('labels').doc(inviteSnapshot.docs[0].id).get();
      if (!labelSnapshot.exists) {
        await recordFailure(db, uid, { windowMs: 900000 });
        return res.status(404).json({ error: 'Invalid or expired invite link', requestId });
      }
      labelDoc = labelSnapshot;
    } else {
      const labelsRef = db.collection('labels');
      const snapshot = await labelsRef
        .where('inviteToken', '==', inviteToken)
        .limit(1)
        .get();

      if (snapshot.empty) {
        await recordFailure(db, uid, { windowMs: 900000 });
        return res.status(404).json({ error: 'Invalid or expired invite link', requestId });
      }

      labelDoc = snapshot.docs[0];
    }

    const labelId = labelDoc.id;
    if (labelId.startsWith('default_')) {
      return res.status(404).json({ error: 'Invalid or expired invite link', requestId });
    }
    const labelData = labelDoc.data();
    const labelType = labelData.type || 'links'; // fallback for legacy docs
    const labelName = labelData.name || '';

    // Already a member — return success immediately with redirect info
    if (labelData.memberUids && labelData.memberUids.includes(uid)) {
      return res.status(200).json({
        success: true,
        status: 'already_member',
        message: 'Already a member',
        labelId,
        labelName,
        type: labelType,
      });
    }

    // Check if sharing is still enabled
    if (labelData.isShared === false) {
      return res.status(403).json({ error: 'Sharing has been disabled for this label', requestId });
    }

    // 3. Write in chunks. A batch holds at most 500 writes. The label update goes last, so a failed join can be retried.
    const ops = [];

    const itemCollections = ['links', 'cart_items', 'reminders', 'prompts'];

    for (const colName of itemCollections) {
      const itemsSnap = await db
        .collection(colName)
        .where('labelId', '==', labelId)
        .get();

      itemsSnap.docs.forEach((itemDoc) => {
        ops.push({
          ref: itemDoc.ref,
          data: {
            memberUids: FieldValue.arrayUnion(uid),
          },
        });
      });
    }

    ops.push({
      ref: labelDoc.ref,
      data: {
        memberUids: FieldValue.arrayUnion(uid),
        [`members.${uid}`]: {
          role: 'editor', // new joiners default to editor
          name,
          email,
          joinedAt: FieldValue.serverTimestamp(),
        },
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
      status: 'joined',
      message: 'Successfully joined label',
      labelId,
      labelName,
      type: labelType,
    });
  } catch (error) {
    logEvent('error', 'joinLabel.failed', { requestId, uid, message: error.message });
    return res.status(500).json({ error: 'Internal Server Error', requestId });
  }
}
