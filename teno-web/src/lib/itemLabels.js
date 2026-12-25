// Which label document an item belongs to. A link, cart item, reminder or prompt is shared through
// its labelId and memberUids, so those have to follow the label text the user sees.

const normalize = (name) => (name || '').trim().toLowerCase()

const roleIn = (label, uid) => {
  const entry = label.members?.[uid]
  return typeof entry === 'string' ? entry : entry?.role
}

const canFile = (label, uid) => label.ownerId === uid || ['owner', 'editor'].includes(roleIn(label, uid))

/** Private items have no label document. `default_` ids are reserved for them. */
export const isSharedItem = (item) => Boolean(item.labelId) && !item.labelId.startsWith('default_')

/** Private cart items, reminders and older links have no owner field: they are in the user's own collection. */
export const isOwnItem = (item, uid) => !item.ownerId || item.ownerId === uid

/** The label with this name that the user may file items in: their own first. */
export function labelFor(labels, name, uid) {
  const wanted = normalize(name)
  if (!wanted) return null
  const named = labels.filter((label) => normalize(label.name) === wanted)
  return named.find((label) => label.ownerId === uid || roleIn(label, uid) === 'owner')
    || named.find((label) => roleIn(label, uid) === 'editor')
    || null
}

/**
 * Where a saved item has to move, as { labelId, memberUids }, or null when it stays.
 * Only the owner can move an item: a move creates a new document and removes the old one.
 * A private item is attached only when its label text changes, never on an ordinary save.
 */
export function moveTarget({ item, name, labels, uid }) {
  if (!isOwnItem(item, uid)) return null

  const privateId = `default_${uid}`
  const attached = Boolean(item.labelId) && item.labelId !== privateId
  const renamed = normalize(name) !== normalize(item.label)

  if (attached) {
    const current = labels.find((label) => label.id === item.labelId)
    if (current ? normalize(current.name) === normalize(name) : !renamed) return null
  } else if (!renamed) {
    return null
  }

  const label = labelFor(labels, name, uid)
  if (label) {
    return label.id === item.labelId ? null : { labelId: label.id, memberUids: label.memberUids || [uid] }
  }
  return attached ? { labelId: privateId, memberUids: [uid] } : null
}

/**
 * Mirrors canWriteItem in firestore.rules: whether the user may edit or delete the item.
 * A label that is not loaded is left to the rules.
 */
export function canWriteItem(item, labels, uid) {
  if (!isSharedItem(item)) return true
  const label = labels.find((l) => l.id === item.labelId)
  return !label || canFile(label, uid)
}

/** A label name the user can see but cannot file items in. */
export function isViewOnly(labels, name, uid) {
  return !labelFor(labels, name, uid) && labels.some((label) => normalize(label.name) === normalize(name))
}

/** The user's own private items filed under this label, which its members cannot see yet. */
export function unattachedItems(items, label, uid) {
  return items.filter((item) => isOwnItem(item, uid)
    && normalize(item.label) === normalize(label.name)
    && (!item.labelId || item.labelId === `default_${uid}`))
}
