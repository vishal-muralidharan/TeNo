/**
 * featureFlags.js
 *
 * The one list of feature flags. The admin page, the defaults and the checks all read it.
 *
 * To add a flag:
 *   1. Add 1 entry to FEATURE_FLAGS below. The admin page shows it by itself.
 *   2. Check it where the feature is shown: isEnabled('yourKey').
 * tests/utils/flagCoverage.test.js fails when a flag is listed but never checked, or checked but not listed.
 *
 * Defaults are used before Firestore answers, and when the document or a key is missing. A flag only hides a
 * feature. It never deletes data. Sign in, sign out, the legal pages, data export and account deletion have no
 * flag on purpose: people must always be able to reach them.
 *
 * Firestore location: system_config/feature_flags
 */

/**
 * @typedef {object} FeatureFlag
 * @property {string} key      the field name in Firestore. Never rename a key: its saved value would be lost.
 * @property {string} label    the name on the admin page
 * @property {string} group    the heading it is listed under
 * @property {string} description  what people lose when it is off
 * @property {boolean} default
 * @property {string} [confirm]  asked before the flag changes, for a flag that is risky to change
 */

/** @type {FeatureFlag[]} */
export const FEATURE_FLAGS = [
  { key: 'links', label: 'Saved links', group: 'Tabs', default: true, description: 'The links tab, in the web app and the extension.' },
  { key: 'cart', label: 'Cart', group: 'Tabs', default: true, description: 'The cart tab, in the web app and the extension.' },
  { key: 'reminders', label: 'Reminders', group: 'Tabs', default: true, description: 'The reminders tab and its alerts, in the web app and the extension.' },
  { key: 'prompts', label: 'Prompts', group: 'Tabs', default: true, description: 'The prompt vault tab, in the web app and the extension.' },
  { key: 'timer', label: 'Timer', group: 'Tabs', default: true, description: 'The timer tab, in the web app and the extension.' },

  { key: 'terminal', label: 'Terminal', group: 'Tools', default: true, description: 'The command terminal, in the web app and the extension.' },
  { key: 'reminderAlerts', label: 'Reminder alerts', group: 'Tools', default: true, description: 'Alerts when a reminder is due. The reminders tab stays.' },
  { key: 'importData', label: 'Import', group: 'Tools', default: true, description: 'Importing saved data in settings, web app only.' },

  { key: 'shared', label: 'Shared labels', group: 'Sharing', default: true, description: 'Sharing a label and joining one by invite. People keep the labels they already share.' },

  { key: 'signup', label: 'New accounts', group: 'Accounts', default: true, description: 'The register form. People who have an account can still sign in.' },
  { key: 'changePassword', label: 'Change password', group: 'Accounts', default: true, description: 'The change password button in settings, web app only.' },

  { key: 'settings', label: 'Settings page', group: 'Settings', default: true, description: 'The settings page, web app only. Sign out and the legal pages stay.' },
  { key: 'modernTheme', label: 'Modern style', group: 'Settings', default: true, description: 'The choice between the minimal and the modern style, web app only.' },
  { key: 'clickStats', label: 'Click statistics', group: 'Settings', default: true, description: 'The click statistics in settings, web app only.' },

  {
    key: 'new_db_schema',
    label: 'New database layout',
    group: 'Advanced',
    default: false,
    description: 'Reads and writes links and prompts in the new collections.',
    confirm: 'This changes where everyone reads and saves links and prompts. Items in the other layout disappear from view until you switch back.',
  },
]

export const DEFAULT_FEATURE_FLAGS = Object.fromEntries(FEATURE_FLAGS.map((flag) => [flag.key, flag.default]))

/**
 * The defaults with the saved values on top. Unknown keys and values that are not true or false are ignored.
 *
 * @param {Record<string, unknown> | null | undefined} saved
 * @returns {Record<string, boolean>}
 */
export const resolveFlags = (saved) => {
  const flags = { ...DEFAULT_FEATURE_FLAGS }
  for (const key of Object.keys(flags)) {
    if (typeof saved?.[key] === 'boolean') flags[key] = saved[key]
  }
  return flags
}

/**
 * Pure helper: checks whether a feature is enabled in a flags object.
 * A missing key is treated as enabled (fail-open).
 *
 * @param {Record<string, boolean>} flags
 * @param {string} key
 * @returns {boolean}
 */
export const isEnabled = (flags, key) => flags[key] !== false
