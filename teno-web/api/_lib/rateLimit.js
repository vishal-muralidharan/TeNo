/**
 * Counts failed invite-token lookups per user. The count lives in rate_limits/{uid}, which
 * clients cannot read or write (firestore.rules denies it). A window older than windowMs counts as empty.
 */

const limitRef = (db, uid) => db.collection('rate_limits').doc(uid);

const isCurrent = (data, windowMs) =>
  Boolean(data && data.windowStart && Date.now() - data.windowStart.toMillis() < windowMs);

export async function isLimited(db, uid, { limit, windowMs }) {
  const snapshot = await limitRef(db, uid).get();
  if (!snapshot.exists) return false;
  const data = snapshot.data();
  return isCurrent(data, windowMs) && data.count >= limit;
}

export async function recordFailure(db, uid, { windowMs }) {
  const ref = limitRef(db, uid);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const data = snapshot.exists ? snapshot.data() : undefined;
    if (isCurrent(data, windowMs)) {
      transaction.update(ref, { count: data.count + 1 });
    } else {
      transaction.set(ref, { count: 1, windowStart: new Date() });
    }
  });
}
