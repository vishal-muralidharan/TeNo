import { toMs } from './linkOrder'

/** Reminders still to do. Every list, count, alert and command shows these. */
export const activeReminders = (reminders) => reminders.filter((reminder) => !reminder.completedAt)

/** Completed reminders, the latest first. */
export const completedReminders = (reminders) => reminders
  .filter((reminder) => reminder.completedAt)
  .sort((a, b) => toMs(b.completedAt) - toMs(a.completedAt))
