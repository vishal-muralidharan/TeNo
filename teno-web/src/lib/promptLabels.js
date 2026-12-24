// Which label document a prompt belongs to. A prompt is shared through its labelId
// and memberUids, so those have to follow the label text the user sees.

const normalize = (name) => (name || '').trim().toLowerCase()

const roleIn = (label, uid) => {
  const entry = label.members?.[uid]
  return typeof entry === 'string' ? entry : entry?.role
}

const canFile = (label, uid) => label.ownerId === uid || ['owner', 'editor'].includes(roleIn(label, uid))

/** The label with this name that the user may file prompts in: their own first. */
export function labelFor(labels, name, uid) {
  const wanted = normalize(name)
  if (!wanted) return null
  const named = labels.filter((label) => normalize(label.name) === wanted)
  return named.find((label) => label.ownerId === uid || roleIn(label, uid) === 'owner')
    || named.find((label) => roleIn(label, uid) === 'editor')
    || null
}

/**
 * Where a saved prompt has to move, as { labelId, memberUids }, or null when it stays.
 * Only the owner can move a prompt: a move creates a new document and removes the old one.
 * A private prompt is attached only when its label text changes, never on an ordinary save.
 */
export function moveTarget({ prompt, name, labels, uid }) {
  if (prompt.ownerId !== uid) return null

  const privateId = `default_${uid}`
  const attached = Boolean(prompt.labelId) && prompt.labelId !== privateId
  const renamed = normalize(name) !== normalize(prompt.label)

  if (attached) {
    const current = labels.find((label) => label.id === prompt.labelId)
    if (current ? normalize(current.name) === normalize(name) : !renamed) return null
  } else if (!renamed) {
    return null
  }

  const label = labelFor(labels, name, uid)
  if (label) {
    return label.id === prompt.labelId ? null : { labelId: label.id, memberUids: label.memberUids || [uid] }
  }
  return attached ? { labelId: privateId, memberUids: [uid] } : null
}

/**
 * Mirrors canWriteItem in firestore.rules: whether the user may edit or delete the prompt.
 * A label that is not loaded is left to the rules.
 */
export function canWritePrompt(prompt, labels, uid) {
  if (!prompt.labelId || prompt.labelId.startsWith('default_')) return true
  const label = labels.find((l) => l.id === prompt.labelId)
  return !label || canFile(label, uid)
}

/** A label name the user can see but cannot file prompts in. */
export function isViewOnly(labels, name, uid) {
  return !labelFor(labels, name, uid) && labels.some((label) => normalize(label.name) === normalize(name))
}

/** The user's own private prompts filed under this label, which its members cannot see yet. */
export function unattachedPrompts(prompts, label, uid) {
  return prompts.filter((prompt) => prompt.ownerId === uid
    && normalize(prompt.label) === normalize(label.name)
    && (!prompt.labelId || prompt.labelId === `default_${uid}`))
}
