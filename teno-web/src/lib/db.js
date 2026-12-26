import { collection, doc, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, setDoc, getDoc, getDocs, getDocsFromServer, arrayUnion, runTransaction, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { isOwnItem, isSharedItem } from './itemLabels';

export function createTimestamp() {
  if (typeof Timestamp !== 'undefined' && typeof Timestamp.now === 'function') {
    return Timestamp.now();
  }
  return {
    seconds: Math.floor(Date.now() / 1000),
    nanoseconds: 0,
    toDate: () => new Date(),
    toMillis: () => Date.now(),
  };
}

export function getNextVersionId(versions = []) {
  if (!Array.isArray(versions) || versions.length === 0) return 'v1';
  let maxNum = 0;
  versions.forEach((v) => {
    const match = String(v.id || '').match(/^v(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  });
  return `v${Math.max(maxNum + 1, versions.length + 1)}`;
}

export function getPromptVersions(prompt) {
  if (!prompt) return [];
  if (Array.isArray(prompt.versions) && prompt.versions.length > 0) {
    return prompt.versions;
  }
  if (prompt.content !== undefined && prompt.content !== null) {
    return [
      {
        id: prompt.currentVersionId || 'v1',
        content: prompt.content,
        createdAt: prompt.createdAt || null,
      },
    ];
  }
  return [];
}

export function getPromptCurrentContent(prompt) {
  if (!prompt) return '';
  const versions = getPromptVersions(prompt);
  if (versions.length > 0) {
    const activeId = prompt.currentVersionId || versions[versions.length - 1].id;
    const current = versions.find((v) => v.id === activeId);
    if (current && typeof current.content === 'string') {
      return current.content;
    }
    return versions[0].content || '';
  }
  return prompt.content || '';
}

export function getPromptCurrentVersion(prompt) {
  if (!prompt) return null;
  const versions = getPromptVersions(prompt);
  if (versions.length === 0) return null;
  const activeId = prompt.currentVersionId || versions[versions.length - 1].id;
  return versions.find((v) => v.id === activeId) || versions[versions.length - 1];
}

function chunk(list, size) {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) {
    chunks.push(list.slice(i, i + size));
  }
  return chunks;
}

// Items of shared labels are in the root collection. Private ones are in this collection of the user,
// except links in the new schema, which are always in the root collection.
const PRIVATE = { links: 'saved_links', cart_items: 'cart_items', reminders: 'reminders' };
const rootName = (collectionName) => (collectionName === 'saved_links' ? 'links' : collectionName);

/** An item without the fields that say who can see it. */
function withoutAccess({ labelId: _, ownerId: __, memberUids: ___, members: ____, ...data }) {
  return data;
}

/**
 * Listens to a list, and also reports when the server confirms what came from the cache. Firestore leaves that out by
 * default. Without it, a list that is empty after a lost connection looks as if it never loaded.
 */
function listenToList(listQuery, next, onError) {
  let wasFromCache;
  return onSnapshot(listQuery, { includeMetadataChanges: true }, (snapshot) => {
    const fromCache = snapshot.metadata.fromCache;
    if (snapshot.docChanges().length === 0 && fromCache === wasFromCache) return;
    wasFromCache = fromCache;
    next(snapshot);
  }, onError);
}

export class TeNoDatabase {
  constructor(uid, isNewSchema) {
    this.uid = uid;
    this.isNewSchema = isNewSchema;
    this.defaultLabelId = `default_${uid}`;
    // Ids of the shared items last seen, so a write by id reaches the right document
    this.sharedIds = { links: new Set(), cart_items: new Set(), reminders: new Set() };
  }

  keepsAllInRoot(name) {
    return name === 'prompts' || (name === 'links' && this.isNewSchema);
  }

  /** The document of a link, cart item or reminder, private or shared. */
  itemRef(name, id) {
    return this.keepsAllInRoot(name) || this.sharedIds[name].has(id)
      ? doc(db, name, id)
      : doc(db, 'users', this.uid, PRIVATE[name], id);
  }

  /** Private items and the ones in shared labels, as one list. Waits for both, so the list never shows half of them. */
  subscribeWithShared(name, callback, onError) {
    let own;
    let shared;
    const send = () => {
      if (!own || !shared) return;
      const sharedDocs = shared.docs.filter((item) => isSharedItem(item.data()));
      this.sharedIds[name] = new Set(sharedDocs.map((item) => item.id));
      callback({
        // While an item moves, both lists can hold it for a moment
        docs: [...own.docs.filter((item) => !this.sharedIds[name].has(item.id)), ...sharedDocs],
        metadata: { fromCache: own.metadata?.fromCache === true || shared.metadata?.fromCache === true },
      });
    };
    const stopOwn = listenToList(query(collection(db, 'users', this.uid, PRIVATE[name])), (snapshot) => { own = snapshot; send(); }, onError);
    const stopShared = listenToList(
      query(collection(db, name), where('memberUids', 'array-contains', this.uid)),
      (snapshot) => { shared = snapshot; send(); },
      (error) => {
        // Private items must still show
        console.error('Failed to load shared items:', error);
        shared = shared || { docs: [] };
        send();
      }
    );
    return () => { stopOwn?.(); stopShared?.(); };
  }

  /**
   * Moves the caller's own item into a shared label, to another one, or back to their private items,
   * saving `data` in the same step. Rules never let a labelId or a member list change, so the item is
   * written as a new document and the old one is removed, in one transaction.
   *
   * @param {string} collectionName - 'saved_links' | 'links' | 'cart_items' | 'reminders'
   * @param {{ labelId: string, memberUids: string[] }} target
   * @param {object} data - fields edited in the same save
   * @returns {Promise<string>} the id of the item, which can be a new one
   */
  async moveItem(collectionName, id, { labelId, memberUids }, data) {
    const name = rootName(collectionName);
    const from = this.itemRef(name, id);
    const wasInRoot = this.keepsAllInRoot(name) || this.sharedIds[name].has(id);
    const toRoot = this.keepsAllInRoot(name) || isSharedItem({ labelId });
    let to = doc(db, 'users', this.uid, PRIVATE[name], id);
    if (toRoot) to = wasInRoot ? doc(collection(db, name)) : doc(db, name, id);

    await runTransaction(db, async (tx) => {
      const snapshot = await tx.get(from);
      if (!snapshot.exists()) throw new Error('item is gone');
      if (!isOwnItem(snapshot.data(), this.uid)) throw new Error('only the owner can move an item');
      tx.set(to, {
        ...withoutAccess(snapshot.data()),
        ...data,
        ...(toRoot ? { ownerId: this.uid, labelId, memberUids } : {}),
      });
      tx.delete(from);
    });
    this.sharedIds[name].delete(id);
    if (isSharedItem({ labelId })) this.sharedIds[name].add(to.id);
    return to.id;
  }

  // --- Links ---
  // `onError` is called when a list cannot be loaded. Firestore then stops that subscription.
  subscribeLinks(callback, onError) {
    if (this.isNewSchema) {
      const q = query(
        collection(db, 'links'),
        where('memberUids', 'array-contains', this.uid)
      );
      return listenToList(q, callback, onError);
    } else {
      return this.subscribeWithShared('links', callback, onError);
    }
  }

  async addLink(linkData) {
    if (this.isNewSchema || isSharedItem(linkData)) {
      const labelId = linkData.labelId || this.defaultLabelId;
      const memberUids = linkData.memberUids || [this.uid];
      
      const { labelId: _, memberUids: __, ...rest } = linkData;
      
      return addDoc(collection(db, 'links'), {
        ...rest,
        ownerId: this.uid,
        labelId: labelId,
        memberUids: memberUids,
        createdAt: serverTimestamp()
      });
    } else {
      const { labelId, memberUids, ownerId, ...rest } = linkData;
      return addDoc(collection(db, 'users', this.uid, 'saved_links'), {
        ...rest,
        createdAt: serverTimestamp()
      });
    }
  }

  async updateLink(linkId, data) {
    return updateDoc(this.itemRef('links', linkId), data);
  }

  async deleteLink(linkId) {
    return deleteDoc(this.itemRef('links', linkId));
  }

  // --- Cart ---
  subscribeCart(callback, onError) {
    return this.subscribeWithShared('cart_items', callback, onError);
  }

  /**
   * Subscribe to root-level shared cart_items for labels this user belongs to.
   * Returns docs where memberUids array-contains uid.
   */
  subscribeSharedCartItems(callback) {
    const q = query(
      collection(db, 'cart_items'),
      where('memberUids', 'array-contains', this.uid)
    );
    return onSnapshot(q, callback);
  }

  async addCartItem(data) {
    if (isSharedItem(data)) {
      const { labelId, memberUids, ...item } = data;
      return this.addSharedCartItem(labelId, memberUids, item);
    }
    return addDoc(collection(db, 'users', this.uid, 'cart_items'), {
      ...data,
      createdAt: serverTimestamp()
    });
  }

  /**
   * Add a cart item to a shared label — goes to root cart_items collection.
   * @param {string} labelId
   * @param {string[]} memberUids - synced from parent label
   * @param {object} data - item fields
   */
  async addSharedCartItem(labelId, memberUids, data) {
    return addDoc(collection(db, 'cart_items'), {
      ...data,
      labelId,
      ownerId: this.uid,
      memberUids: memberUids || [this.uid],
      createdAt: serverTimestamp(),
    });
  }

  async updateCartItem(id, data) {
    return updateDoc(this.itemRef('cart_items', id), data);
  }

  /**
   * Update a shared cart item (root collection). Safe to call regardless of collection.
   */
  async updateSharedCartItem(id, data) {
    return updateDoc(doc(db, 'cart_items', id), data);
  }

  async deleteCartItem(id) {
    return deleteDoc(this.itemRef('cart_items', id));
  }

  /**
   * Delete a shared cart item from root collection.
   */
  async deleteSharedCartItem(id) {
    return deleteDoc(doc(db, 'cart_items', id));
  }

  // --- Reminders ---
  subscribeReminders(callback, onError) {
    return this.subscribeWithShared('reminders', callback, onError);
  }

  /**
   * Subscribe to root-level shared reminders for labels this user belongs to.
   */
  subscribeSharedReminders(callback) {
    const q = query(
      collection(db, 'reminders'),
      where('memberUids', 'array-contains', this.uid)
    );
    return onSnapshot(q, callback);
  }

  async addReminder(data) {
    if (isSharedItem(data)) {
      const { labelId, memberUids, ...item } = data;
      return this.addSharedReminder(labelId, memberUids, item);
    }
    return addDoc(collection(db, 'users', this.uid, 'reminders'), {
      ...data,
      createdAt: serverTimestamp()
    });
  }

  /**
   * Add a reminder to a shared label — goes to root reminders collection.
   * @param {string} labelId
   * @param {string[]} memberUids - synced from parent label
   * @param {object} data - { text, label }
   */
  async addSharedReminder(labelId, memberUids, data) {
    return addDoc(collection(db, 'reminders'), {
      ...data,
      labelId,
      ownerId: this.uid,
      memberUids: memberUids || [this.uid],
      createdAt: serverTimestamp(),
    });
  }

  async deleteReminder(id) {
    return deleteDoc(this.itemRef('reminders', id));
  }

  async updateReminder(id, data) {
    return updateDoc(this.itemRef('reminders', id), data);
  }

  /** Keeps the reminder and records when it was done. A client time, so lists never see it without one. */
  async completeReminder(id) {
    return this.updateReminder(id, { completedAt: createTimestamp() });
  }

  async restoreReminder(id) {
    return this.updateReminder(id, { completedAt: null });
  }

  async updateSharedReminder(id, data) {
    return updateDoc(doc(db, 'reminders', id), data);
  }

  async deleteSharedReminder(id) {
    return deleteDoc(doc(db, 'reminders', id));
  }
  
  async deleteAllReminders(ids) {
    // Shared ones go one by one: rules look up the label of each, and a batch allows few lookups
    const shared = ids.filter((id) => this.sharedIds.reminders.has(id));
    await Promise.all(shared.map((id) => this.deleteReminder(id)));
    for (const part of chunk(ids.filter((id) => !shared.includes(id)), 450)) {
      const batch = writeBatch(db);
      part.forEach(id => {
        batch.delete(doc(db, 'users', this.uid, 'reminders', id));
      });
      await batch.commit();
    }
  }

  // --- Prompts ---
  subscribePrompts(callback) {
    const q = query(
      collection(db, 'prompts'),
      where('memberUids', 'array-contains', this.uid)
    );
    return onSnapshot(q, callback);
  }

  async addPrompt(data) {
    const labelId = data.labelId || this.defaultLabelId;
    const memberUids = data.memberUids || [this.uid];
    const { labelId: _, memberUids: __, ...rest } = data;

    const initialVersionId = data.currentVersionId || 'v1';
    const initialVersions = data.versions && data.versions.length > 0
      ? data.versions
      : [
          {
            id: initialVersionId,
            content: data.content || '',
            createdAt: createTimestamp(),
          },
        ];

    const currentVersion = initialVersions.find((v) => v.id === initialVersionId) || initialVersions[0];
    const activeContent = currentVersion?.content || data.content || '';

    return addDoc(collection(db, 'prompts'), {
      ...rest,
      title: data.title || '',
      content: activeContent,
      currentVersionId: initialVersionId,
      versions: initialVersions,
      labelId,
      ownerId: this.uid,
      memberUids,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  async updatePrompt(id, data) {
    const payload = {
      ...data,
      updatedAt: serverTimestamp(),
    };
    if (data.versions && data.currentVersionId && data.content === undefined) {
      const active = data.versions.find((v) => v.id === data.currentVersionId);
      if (active) payload.content = active.content;
    }
    return updateDoc(doc(db, 'prompts', id), payload);
  }

  // existingVersions is accepted for caller compatibility but unused: the stored document is the source of truth.
  /**
   * Moves the caller's own prompt to another label, saving `data` in the same step.
   * Rules never let a labelId or a member list change, so the prompt is written as a new
   * document and the old one is removed, in one transaction.
   *
   * @param {string} id
   * @param {{ labelId: string, memberUids: string[] }} target
   * @param {object} data - fields edited in the same save
   */
  async movePrompt(id, { labelId, memberUids }, data) {
    const ref = doc(db, 'prompts', id);
    return runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ref);
      // An old `members` map would keep its accounts' read access, so it is left behind.
      const { members: _, ...current } = snapshot.data();
      // Creating a document skips the rule that keeps saved versions, so it is checked here.
      if (data.versions && (current.versions || []).some((v) => !data.versions.some((kept) => kept.id === v.id))) {
        throw new Error('prompt changed since it was opened');
      }
      const next = { ...current, ...data, labelId, memberUids, updatedAt: serverTimestamp() };
      if (data.versions && data.currentVersionId && data.content === undefined) {
        const active = data.versions.find((v) => v.id === data.currentVersionId);
        if (active) next.content = active.content;
      }
      tx.set(doc(collection(db, 'prompts')), next);
      tx.delete(ref);
    });
  }
  async addPromptVersion(id, { content, existingVersions = [] }) {
    const ref = doc(db, 'prompts', id);
    return runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ref);
      const versions = getPromptVersions(snapshot.data());
      if (versions.length >= 200) {
        throw new Error('Version limit reached');
      }
      const newVersionId = getNextVersionId(versions);
      const updatedVersions = [
        ...versions,
        {
          id: newVersionId,
          content: content || '',
          createdAt: createTimestamp(),
        },
      ];
      tx.update(ref, {
        versions: updatedVersions,
        currentVersionId: newVersionId,
        content: content || '',
        updatedAt: serverTimestamp(),
      });
    });
  }

  // existingVersions is accepted for caller compatibility but unused: the stored document is the source of truth.
  async restorePromptVersion(id, versionId, existingVersions = []) {
    const ref = doc(db, 'prompts', id);
    return runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ref);
      const versions = getPromptVersions(snapshot.data());
      const targetVersion = versions.find((v) => v.id === versionId);
      if (!targetVersion) {
        throw new Error(`Version "${versionId}" not found in prompt`);
      }
      tx.update(ref, {
        currentVersionId: versionId,
        content: targetVersion.content || '',
        updatedAt: serverTimestamp(),
      });
    });
  }

  async deletePrompt(id) {
    return deleteDoc(doc(db, 'prompts', id));
  }

  async batchDeleteSharedLabelAndPrompts(labelId, prompts = []) {
    const refs = [
      ...prompts.map(p => doc(db, 'prompts', p.id)),
      doc(db, 'labels', labelId),
    ];
    for (const part of chunk(refs, 450)) {
      const batch = writeBatch(db);
      part.forEach(ref => batch.delete(ref));
      await batch.commit();
    }
  }

  // --- Settings ---
  subscribeUiSettings(callback) {
    return onSnapshot(doc(db, 'users', this.uid, 'settings', 'ui'), callback);
  }

  async updateUiSettings(data) {
    return setDoc(doc(db, 'users', this.uid, 'settings', 'ui'), data, { merge: true });
  }
  
  subscribeLabelOrder(collectionName, callback) {
     return onSnapshot(doc(db, 'users', this.uid, 'settings', `labels_${collectionName}`), callback);
  }
  
  async updateLabelOrder(collectionName, order) {
     return setDoc(doc(db, 'users', this.uid, 'settings', `labels_${collectionName}`), { order }, { merge: true });
  }

  // --- Shared Labels ---
  subscribeSharedLabels(callback) {
    if (this.isNewSchema) {
      // In new schema, shared labels are just labels where you are a member
      const q = query(collection(db, 'labels'), where('memberUids', 'array-contains', this.uid));
      return onSnapshot(q, callback);
    } else {
      const q = query(collection(db, 'shared_labels'), where(`members.${this.uid}`, '!=', null));
      return onSnapshot(q, callback);
    }
  }

  async addSharedLabel(data) {
    const col = this.isNewSchema ? 'labels' : 'shared_labels';
    // memberUids is required for new schema labels
    const docData = { ...data, createdAt: serverTimestamp() };
    if (this.isNewSchema) {
      docData.memberUids = Object.keys(data.members || {});
    }
    return addDoc(collection(db, col), docData);
  }

  async updateSharedLabel(id, data) {
    const col = this.isNewSchema ? 'labels' : 'shared_labels';
    return updateDoc(doc(db, col, id), data);
  }

  async batchDeleteSharedLabelAndLinks(labelId, links) {
    const labelCol = this.isNewSchema ? 'labels' : 'shared_labels';
    const linkCol = this.isNewSchema ? 'links' : 'shared_links';
    const refs = [
      ...links.map(link => doc(db, linkCol, link.id)),
      doc(db, labelCol, labelId),
    ];
    for (const part of chunk(refs, 450)) {
      const batch = writeBatch(db);
      part.forEach(ref => batch.delete(ref));
      await batch.commit();
    }
  }

  subscribeSharedLinks(labelId, callback) {
    if (this.isNewSchema) {
      const q = query(collection(db, 'links'), where('labelId', '==', labelId), where('memberUids', 'array-contains', this.uid));
      return onSnapshot(q, callback);
    } else {
      const q = query(collection(db, 'shared_links'), where('labelId', '==', labelId), where('memberUids', 'array-contains', this.uid));
      return onSnapshot(q, callback);
    }
  }

  async addSharedLink(data) {
    const col = this.isNewSchema ? 'links' : 'shared_links';
    const docData = { ...data, createdAt: serverTimestamp() };
    if (this.isNewSchema) {
      // Shared links need memberUids of the label. The frontend passes this.
      // If not passed, we fallback to just the creator, but in practice frontend passes it or we do a lookup.
      // For safety, assume frontend passes memberUids.
    }
    return addDoc(collection(db, col), docData);
  }

  async updateSharedLink(id, data) {
    const col = this.isNewSchema ? 'links' : 'shared_links';
    return updateDoc(doc(db, col, id), data);
  }

  async deleteSharedLink(id) {
    const col = this.isNewSchema ? 'links' : 'shared_links';
    return deleteDoc(doc(db, col, id));
  }


  // ─── Unified Label Management ──────────────────────────────────────────────

  /**
   * Subscribe to all labels of a given type that this user is a member of.
   * Used by LinkStorer / Reminders / Prompts to render share badges on section headers.
   *
   * @param {string} type - 'links' | 'cart' | 'reminders' | 'prompts'
   * @param {function} callback - onSnapshot callback
   */
  subscribeLabelsForSection(type, callback) {
    const q = query(
      collection(db, 'labels'),
      where('type', '==', type),
      where('memberUids', 'array-contains', this.uid)
    );
    return onSnapshot(q, callback);
  }

  /**
   * Find the labels doc whose name matches `name` + type, or create it if absent.
   * Returns the labels doc id.
   * This is called when the user first clicks "Share" on a private label.
   *
   * @param {string} name  - label name (e.g. "a4p")
   * @param {string} type  - 'links' | 'cart' | 'reminders' | 'prompts'
   * @param {object} userInfo - { displayName, email }
   * @returns {Promise<string>} - the label doc id
   */
  async createOrGetLabel(name, type, userInfo = {}) {
    // Query for existing doc owned by this user with same name + type
    const q = query(
      collection(db, 'labels'),
      where('ownerId', '==', this.uid),
      where('name', '==', name),
      where('type', '==', type)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs[0].id;
    }

    // Create new label doc
    const docRef = await addDoc(collection(db, 'labels'), {
      name,
      type,
      ownerId: this.uid,
      isShared: false,
      inviteToken: null,
      visibility: 'private',
      memberUids: [this.uid],
      members: {
        [this.uid]: {
          role: 'owner',
          name: userInfo.displayName || 'Unknown User',
          email: userInfo.email || '',
          joinedAt: serverTimestamp(),
        },
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  }

  /**
   * Owner-only invite token of a label, kept in label_invites/{labelId}.
   *
   * @param {string} labelId
   * @returns {Promise<string|null>}
   */
  async getInviteToken(labelId) {
    const snap = await getDoc(doc(db, 'label_invites', labelId));
    return snap.exists() ? snap.data().token : null;
  }

  /**
   * Stores the invite token, or deletes the invite document when the token is falsy.
   *
   * @param {string} labelId
   * @param {string|null} token
   */
  async setInviteToken(labelId, token) {
    const ref = doc(db, 'label_invites', labelId);
    if (!token) return deleteDoc(ref);
    return setDoc(ref, { token });
  }

  /**
   * Generic update for a labels doc.
   * Used by ShareModal for isShared, inviteToken, members.*.role, etc.
   *
   * @param {string} labelId
   * @param {object} data  - Firestore update payload (supports dot-path keys)
   */
  async updateLabel(labelId, data) {
    return updateDoc(doc(db, 'labels', labelId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }

  /** @returns {Promise<object|null>} the label with its id */
  async getLabel(labelId) {
    const snap = await getDoc(doc(db, 'labels', labelId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  }

  // --- Generic Helpers for LinkStorer ---

  subscribeEntries(collectionName, callback, onError) {
    if (collectionName === 'saved_links' || collectionName === 'links') return this.subscribeLinks(callback, onError);
    if (collectionName === 'cart_items') return this.subscribeCart(callback, onError);
  }

  async addEntry(collectionName, data) {
    if (collectionName === 'saved_links' || collectionName === 'links') return this.addLink(data);
    if (collectionName === 'cart_items') return this.addCartItem(data);
  }

  async updateEntry(collectionName, id, data) {
    if (collectionName === 'saved_links' || collectionName === 'links') return this.updateLink(id, data);
    if (collectionName === 'cart_items') return this.updateCartItem(id, data);
  }

  // --- Import ---

  /** Everything an import is compared with. Read from the server: an old local copy could hide duplicates. */
  async loadForImport() {
    const read = async (source) => (await getDocsFromServer(source)).docs.map((item) => ({ id: item.id, ...item.data() }));
    const own = (name) => collection(db, 'users', this.uid, name);
    const member = (name) => query(collection(db, name), where('memberUids', 'array-contains', this.uid));
    const withShared = async (name) => (await Promise.all([read(own(PRIVATE[name])), read(member(name))]))
      .flatMap((items, inRoot) => (inRoot ? items.filter(isSharedItem) : items));
    const [links, cart, reminders, prompts] = await Promise.all([
      this.isNewSchema ? read(member('links')) : withShared('links'),
      withShared('cart_items'),
      withShared('reminders'),
      read(member('prompts')),
    ]);
    return { links, cart, reminders, prompts };
  }

  /**
   * Saves imported items as private ones, in batches that succeed or fail as a whole.
   * @param {{ links: object[], cart: object[], reminders: object[], prompts: object[] }} items
   * @param {(count: number) => void} onSaved - called after each saved batch
   */
  async importItems({ links, cart, reminders, prompts }, onSaved) {
    const own = (name) => collection(db, 'users', this.uid, name);
    const fields = { ownerId: this.uid, labelId: this.defaultLabelId, memberUids: [this.uid] };
    const writes = [
      ...links.map((item) => (this.isNewSchema ? [collection(db, 'links'), { ...item, ...fields }] : [own('saved_links'), item])),
      ...cart.map((item) => [own('cart_items'), item]),
      ...reminders.map((item) => [own('reminders'), item]),
      ...prompts.map((item) => [collection(db, 'prompts'), { ...item, ...fields, updatedAt: serverTimestamp() }]),
    ];
    for (const part of chunk(writes, 450)) {
      const batch = writeBatch(db);
      part.forEach(([target, data]) => batch.set(doc(target), data));
      await batch.commit();
      onSaved(part.length);
    }
  }

  // --- Undo of a delete ---
  // Items come back under their old id with every field, so repeating a restore is safe.

  /** @param {object[]} items - links or cart items as they were, with their id */
  async restoreEntries(collectionName, items) {
    const name = rootName(collectionName);
    const isInRoot = (item) => this.keepsAllInRoot(name) || isSharedItem(item);
    await this.restorePrivate(PRIVATE[name], items.filter((item) => !isInRoot(item)));
    await this.restoreShared(name, items.filter(isInRoot));
  }

  async restoreReminders(items) {
    return this.restoreEntries('reminders', items);
  }

  async restorePrompt(prompt) {
    return this.restoreShared('prompts', [prompt]);
  }

  async restorePrivate(subcollection, items) {
    for (const part of chunk(items, 450)) {
      const batch = writeBatch(db);
      part.forEach(({ id, ...data }) => batch.set(doc(db, 'users', this.uid, subcollection, id), data));
      await batch.commit();
    }
  }

  /**
   * For root collections. An item returns to its label with the members the label has now.
   * When the label is gone, or the user is no longer in it, the item returns as private.
   * Written one by one: rules look up the label of each item, and a batch allows few lookups.
   */
  async restoreShared(collectionName, items) {
    const labelIds = [...new Set(items.map((item) => item.labelId))];
    const members = new Map(await Promise.all(labelIds.map(async (labelId) => [labelId, await this.labelMembers(labelId)])));
    // An old `members` map would keep its accounts' read access, so it is left behind.
    await Promise.all(items.map(({ id, members: _, ...data }) => {
      const memberUids = members.get(data.labelId);
      if (!memberUids && !this.keepsAllInRoot(collectionName)) {
        return setDoc(doc(db, 'users', this.uid, PRIVATE[collectionName], id), withoutAccess(data));
      }
      return setDoc(doc(db, collectionName, id), {
        ...data,
        ownerId: this.uid,
        ...(memberUids ? { memberUids } : { labelId: this.defaultLabelId, memberUids: [this.uid] }),
      });
    }));
  }

  /** Who is in this label now, or null when there is no such label for this user. */
  async labelMembers(labelId) {
    if (!labelId || labelId.startsWith('default_')) return null;
    try {
      const snapshot = await getDoc(doc(db, 'labels', labelId));
      return snapshot.exists() ? snapshot.data().memberUids || [this.uid] : null;
    } catch (error) {
      // Rules refuse to read a label that does not exist
      if (error.code === 'permission-denied') return null;
      throw error;
    }
  }

  async deleteEntry(collectionName, id) {
    if (collectionName === 'saved_links' || collectionName === 'links') return this.deleteLink(id);
    if (collectionName === 'cart_items') return this.deleteCartItem(id);
  }
}

export function getDb(uid, isNewSchema) {
  if (!uid) return null;
  return new TeNoDatabase(uid, isNewSchema);
}
