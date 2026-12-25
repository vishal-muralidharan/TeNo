import { useEffect, useMemo, useState } from 'react'
import { canWriteItem, isOwnItem, isSharedItem, isViewOnly, labelFor, moveTarget, unattachedItems } from './itemLabels'

const keyOf = (name) => (name || '').trim().toLowerCase()

/**
 * The label documents behind the sections of a list, and what the user may do in them. Shared with the extension.
 *
 * @param {'links' | 'cart' | 'reminders'} type
 * @param {string} collectionName - where the items are saved, for a move
 * @param {object[]} items - every item of the list
 * @param {(id: string, data: object) => Promise} update - saves fields that do not move the item
 */
export function useSectionLabels({ type, collectionName, items, user, dbApi, update }) {
  const uid = user?.uid
  const [labels, setLabels] = useState([])
  const [shareTarget, setShareTarget] = useState(null)
  const [opening, setOpening] = useState(null) // the label whose document is being created

  useEffect(() => {
    if (!uid || !dbApi) return undefined
    return dbApi.subscribeLabelsForSection(type, (snapshot) => {
      setLabels(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
    })
  }, [type, uid, dbApi])

  // One label per name. The user's own wins over another owner's with the same name.
  const byName = useMemo(() => {
    const map = {}
    labels.forEach((label) => {
      const key = keyOf(label.name)
      if (!map[key] || label.ownerId === uid) map[key] = label
    })
    return map
  }, [labels, uid])

  const labelOf = (name) => byName[keyOf(name)]

  /** True when more people than the user are in this label, or can join it. */
  const isCommon = (label) => Boolean(label)
    && (label.ownerId !== uid || label.isShared === true || (label.memberUids || []).length > 1)

  /** Fields that put a new item into the label with this name. Empty for a private one. */
  const fieldsFor = (name) => {
    const label = labelFor(labels, name, uid)
    return label ? { labelId: label.id, memberUids: label.memberUids || [uid] } : {}
  }

  /** Saves an item. A changed label can move it into or out of a shared label. Resolves to its id afterwards. */
  const saveItem = async (item, data) => {
    const target = 'label' in data ? moveTarget({ item, name: data.label, labels, uid }) : null
    if (target) return dbApi.moveItem(collectionName, item.id, target, data)
    await update(item.id, data)
    return item.id
  }

  /** Renames a section. The members of a shared label see the new name too. */
  const renameLabel = async (name, newName, sectionItems) => {
    const label = labelOf(name)
    if (!label) return Promise.all(sectionItems.map((item) => saveItem(item, { label: newName })))
    await dbApi.updateLabel(label.id, { name: newName })
    // The section can also hold items from another owner's label with the same name
    const inLabel = sectionItems.filter((item) => !isSharedItem(item) || item.labelId === label.id)
    return Promise.all(inLabel.map((item) => update(item.id, { label: newName })))
  }

  // Before sharing is turned on, the label's items are brought in line with what the owner
  // sees: older ones filed under it are attached, and ones renamed away are taken out.
  const alignItems = async (label) => {
    const target = { labelId: label.id, memberUids: label.memberUids || [uid] }
    const unattached = unattachedItems(items, label, uid)
    for (const item of items) {
      const to = unattached.includes(item)
        ? target
        : item.labelId === label.id && moveTarget({ item, name: item.label, labels, uid })
      if (to) await dbApi.moveItem(collectionName, item.id, to, {})
    }
  }

  /** Opens the share dialog. The first time, this creates the label document. */
  const openShare = async (name) => {
    if (labelOf(name)) {
      setShareTarget(labelOf(name))
      return
    }
    setOpening(name)
    try {
      const labelId = await dbApi.createOrGetLabel(name, type, { displayName: user.displayName, email: user.email })
      setShareTarget(await dbApi.getLabel(labelId))
    } finally {
      setOpening(null)
    }
  }

  return {
    labelOf,
    fieldsFor,
    saveItem,
    renameLabel,
    alignItems,
    openShare,
    opening,
    // The live label, so the dialog follows changes to its members
    shareTarget: shareTarget && (labels.find((label) => label.id === shareTarget.id) || shareTarget),
    closeShare: () => setShareTarget(null),
    canWrite: (item) => canWriteItem(item, labels, uid),
    /** Deleting a label that others use would change their lists as well. */
    canDeleteLabel: (name, sectionItems) => !isCommon(labelOf(name))
      && !sectionItems.some((item) => isCommon(labels.find((label) => label.id === item.labelId))),
    canRename: (name) => !labelOf(name) || labelOf(name).ownerId === uid,
    isLabelLocked: (item) => !isOwnItem(item, uid),
    isReadOnly: (name) => isViewOnly(labels, name, uid),
  }
}
