import { useSyncExternalStore } from 'react'

// One message for the whole app: the last delete, and how to undo it. A new delete replaces it.
// { kind: 'deleted' | 'restoring' | 'restored' | 'deleteFailed' | 'undoFailed', name?, count?, restore? }
let current = null
const listeners = new Set()

const show = (next) => {
  current = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useUndoMessage = () => useSyncExternalStore(subscribe, () => current)
export const clearUndo = () => show(null)

/** Rules let only the owner create an item again. Private items have no owner field. */
export const canRestore = (item, uid) => !item.ownerId || item.ownerId === uid

/** Says what was deleted: a `name`, or a `count` of items. `restore` puts it back; leave it out when that is not allowed. */
export const offerUndo = ({ name, count, restore }) => show({ kind: 'deleted', name, count, restore })

/** Runs `remove`, then offers to undo it. Returns false when the delete failed, which is shown too. */
export async function deleteWithUndo({ name, count, remove, restore }) {
  try {
    await remove()
  } catch (error) {
    console.error('Failed to delete:', error)
    // Some of several items can be gone already, so those can still be put back
    show({ kind: 'deleteFailed', restore: count > 1 ? restore : undefined })
    return false
  }
  offerUndo({ name, count, restore })
  return true
}

/** Undoes the delete on screen. After a failure the message stays, so it can be tried again. */
export async function undoDelete() {
  const { restore } = current || {}
  if (!restore) return
  const restoring = { kind: 'restoring' }
  show(restoring)
  try {
    await restore()
    if (current === restoring || current === null) show({ kind: 'restored' })
  } catch (error) {
    console.error('Failed to undo a delete:', error)
    show({ kind: 'undoFailed', restore })
  }
}
