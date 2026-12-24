import { CHUNK_SIZE, FieldValue } from './admin.js';

/**
 * Removes every trace of one user from the database.
 * Owned labels go with their items (shared labels are deleted, not transferred).
 * Shared labels and items where the user is only a member lose the user's uid.
 * Every step works in chunks, so a second call finishes what a failed first call left.
 */
export async function deleteUserData(db, uid) {
  // Runs the query in chunks; apply() must remove each doc from the query result.
  const drain = async (query, apply) => {
    for (;;) {
      const snapshot = await query.limit(CHUNK_SIZE).get();
      if (snapshot.empty) return;
      const batch = db.batch();
      for (const doc of snapshot.docs) apply(batch, doc);
      await batch.commit();
    }
  };

  const remove = (batch, doc) => batch.delete(doc.ref);

  const deleteOwnedLabels = async (labelsName, itemNames) => {
    for (;;) {
      const snapshot = await db
        .collection(labelsName)
        .where('ownerId', '==', uid)
        .limit(CHUNK_SIZE)
        .get();
      if (snapshot.empty) return;
      for (const label of snapshot.docs) {
        // A default_ id is reserved, not a real label. Its items may belong to another user, so keep them.
        if (!label.id.startsWith('default_')) {
          for (const itemName of itemNames) {
            await drain(db.collection(itemName).where('labelId', '==', label.id), remove);
          }
        }
        await db.collection('label_invites').doc(label.id).delete();
        await label.ref.delete();
      }
    }
  };

  // (a) Labels the user owns, with every item in them.
  await deleteOwnedLabels('labels', ['links', 'cart_items', 'reminders', 'prompts']);
  await deleteOwnedLabels('shared_labels', ['shared_links']);

  // (b) Items the user owns.
  for (const name of ['links', 'cart_items', 'reminders', 'prompts', 'shared_links']) {
    await drain(db.collection(name).where('ownerId', '==', uid), remove);
  }

  // (c) Labels the user only belongs to: leave the member list.
  const leaveLabel = {
    memberUids: FieldValue.arrayRemove(uid),
    [`members.${uid}`]: FieldValue.delete(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  for (const name of ['labels', 'shared_labels']) {
    await drain(
      db.collection(name).where('memberUids', 'array-contains', uid),
      (batch, doc) => batch.update(doc.ref, leaveLabel),
    );
  }

  // (d) Items the user only belongs to: drop the uid from memberUids.
  const leaveItem = { memberUids: FieldValue.arrayRemove(uid) };
  for (const name of ['links', 'cart_items', 'reminders', 'prompts', 'shared_links']) {
    await drain(
      db.collection(name).where('memberUids', 'array-contains', uid),
      (batch, doc) => batch.update(doc.ref, leaveItem),
    );
  }

  // (e) The user's own tree, and the invite-lookup counter.
  await db.collection('rate_limits').doc(uid).delete();
  await db.recursiveDelete(db.collection('users').doc(uid));
}
