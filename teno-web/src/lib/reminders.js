import { toMs } from './linkOrder'

/** Reminders still to do. Every list, count, alert and command shows these. */
export const activeReminders = (reminders) => reminders.filter((reminder) => !reminder.completedAt)

/** Completed reminders, the latest first. */
export const completedReminders = (reminders) => reminders
  .filter((reminder) => reminder.completedAt)
  .sort((a, b) => toMs(b.completedAt) - toMs(a.completedAt))

/** Reminders as the tab shows them: sections by label, without a label last, the oldest first in each. */
export function reminderSections(reminders) {
  const sections = new Map()
  for (const reminder of reminders) {
    const label = (reminder.label || '').trim().toLowerCase()
    const key = label || 'ungrouped'
    if (!sections.has(key)) sections.set(key, { key, label, title: key, items: [] })
    sections.get(key).items.push(reminder)
  }
  return [...sections.values()]
    .map((section) => ({ ...section, items: section.items.sort((a, b) => toMs(a.createdAt) - toMs(b.createdAt)) }))
    .sort((a, b) => {
      if (a.key === 'ungrouped') return 1
      if (b.key === 'ungrouped') return -1
      return a.label.localeCompare(b.label)
    })
}

/** The same order as one list. The terminal numbers reminders by it. */
export const inTabOrder = (reminders) => reminderSections(reminders).flatMap((section) => section.items)
