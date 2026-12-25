/**
 * themeTranslations.js
 *
 * Single source of truth for all UI text strings, mapped by styleMode.
 * Think of "minimal" and "modern" as two separate UI "languages".
 *
 * Usage:
 *   import { t } from '../utils/themeTranslations'
 *   const label = t('logo_text', styleMode)  // => "teno" or "TeNo"
 *
 * No React/JSX in this file — pure JS so it can be consumed anywhere.
 * For icon components alongside text, use uiConfig.jsx which imports from here.
 */

export const themeTranslations = {
  // ── Logo ─────────────────────────────────────────────────────────────────
  logo_text: {
    minimal: 'teno',
    modern: 'TeNo',
  },

  // ── Navigation / Header actions ───────────────────────────────────────────
  nav_settings: {
    minimal: 'settings',
    modern: 'Settings',
  },
  nav_logout: {
    minimal: 'logout',
    modern: 'Log out',
  },
  nav_back: {
    minimal: 'back',
    modern: 'Back',
  },

  // ── Tab labels ────────────────────────────────────────────────────────────
  tab_links: {
    minimal: 'links',
    modern: 'Links',
  },
  tab_cart: {
    minimal: 'cart',
    modern: 'Cart',
  },
  tab_reminders: {
    minimal: 'reminders',
    modern: 'Reminders',
  },
  tab_timer: {
    minimal: 'timer',
    modern: 'Timer',
  },
  tab_prompts: {
    minimal: 'prompts',
    modern: 'Prompts',
  },

  // ── Add / action buttons ──────────────────────────────────────────────────
  add_link: {
    minimal: '[+ add_new]',
    modern: 'Add New Link',
  },
  add_item: {
    minimal: '[+ add_new]',
    modern: 'Add New Item',
  },
  add_reminder: {
    minimal: '[+ add_new]',
    modern: 'Add New Reminder',
  },
  add_prompt: {
    minimal: '[+ add_prompt]',
    modern: 'Add Prompt',
  },
  prompt_copy: {
    minimal: '[ copy ]',
    modern: 'Copy',
  },
  prompt_copy_success: {
    minimal: '[ copied ]',
    modern: 'Copied',
  },
  prompt_copied: {
    minimal: 'prompt copied!',
    modern: 'Prompt copied!',
  },
  prompt_edit: {
    minimal: '[ edit ]',
    modern: 'Edit',
  },
  prompt_view: {
    minimal: '[ view ]',
    modern: 'View',
  },
  prompt_delete: {
    minimal: '[ del ]',
    modern: 'Delete',
  },
  prompt_title_placeholder: {
    minimal: 'prompt_title...',
    modern: 'Prompt title...',
  },
  prompt_content_placeholder: {
    minimal: 'type_prompt_content_here...',
    modern: 'Type prompt content here...',
  },
  prompt_label_placeholder: {
    minimal: 'label...',
    modern: 'Label (optional)...',
  },
  prompt_editor_title_new: {
    minimal: '> ./new_prompt',
    modern: 'New Prompt',
  },
  prompt_editor_title_edit: {
    minimal: '> ./edit_prompt',
    modern: 'Edit Prompt',
  },
  prompt_editor_title_view: {
    minimal: '> ./view_prompt',
    modern: 'View Prompt',
  },
  prompt_save: {
    minimal: '[ save ]',
    modern: 'Save Prompt',
  },
  prompt_cancel: {
    minimal: '[ cancel ]',
    modern: 'Cancel',
  },
  version_current_label: {
    minimal: '[current]',
    modern: 'Current',
  },
  action_save_new: {
    minimal: '[ > ./save_new ]',
    modern: 'Save as New Version',
  },
  action_restore: {
    minimal: '[ > ./restore ]',
    modern: 'Restore Version',
  },
  action_update_current: {
    minimal: '[ > ./update ]',
    modern: 'Update Current',
  },
  version_history_title: {
    minimal: 'version_history',
    modern: 'Version History',
  },
  version_badge_prefix: {
    minimal: 'v',
    modern: 'Version ',
  },
  toggle_form_open: {
    minimal: '> [ + add_new ]',
    modern: 'Add New',
  },
  toggle_form_close: {
    minimal: '> [ - close ]',
    modern: 'Close',
  },

  // ── Section heading prefixes ──────────────────────────────────────────────
  // Minimalist uses terminal-style "> ./" prefix; Modern removes it entirely.
  prefix_section: {
    minimal: '> ./',
    modern: '',
  },
  prefix_command: {
    minimal: '> ',
    modern: '',
  },

  // ── Terminal bar ──────────────────────────────────────────────────────────
  terminal_reopen: {
    minimal: '$_ terminal hidden. type to reopen.',
    modern: 'Terminal hidden — click to reopen',
  },

  // ── Confirm modals ────────────────────────────────────────────────────────
  confirm_logout_message: {
    minimal: 'confirm log out?',
    modern: 'Are you sure you want to log out?',
  },
  confirm_logout_yes: {
    minimal: '[ yes ]',
    modern: 'Log out',
  },
  confirm_logout_no: {
    minimal: '[ no ]',
    modern: 'Cancel',
  },
  confirm_delete_message: {
    minimal: 'confirm delete?',
    modern: 'Delete this item permanently?',
  },
  confirm_delete_yes: {
    minimal: '[ yes ]',
    modern: 'Delete',
  },
  confirm_delete_no: {
    minimal: '[ no ]',
    modern: 'Cancel',
  },

  // ── Settings page labels ──────────────────────────────────────────────────
  settings_heading_appearance: {
    minimal: 'appearance',
    modern: 'Appearance',
  },
  settings_heading_account: {
    minimal: 'account',
    modern: 'Account',
  },
  settings_heading_summary: {
    minimal: 'summary',
    modern: 'Summary',
  },
  settings_heading_click_stats: {
    minimal: 'click stats',
    modern: 'Click stats',
  },
  settings_change_password: {
    minimal: 'change password',
    modern: 'Change password',
  },
  settings_theme_label: {
    minimal: 'theme',
    modern: 'Theme',
  },
  settings_theme_dark: {
    minimal: 'dark',
    modern: 'Dark',
  },
  settings_theme_light: {
    minimal: 'light',
    modern: 'Light',
  },
  settings_theme_system: {
    minimal: 'system',
    modern: 'System',
  },
  flag_schema_label: {
    minimal: 'new database layout',
    modern: 'New Database Layout',
  },
  flag_schema_message: {
    minimal: 'switch the database layout for all users? links saved in one layout do not show in the other.',
    modern: 'Switch the database layout for all users? Links saved in one layout do not show in the other.',
  },
  flag_schema_confirm: {
    minimal: '[ switch ]',
    modern: 'Switch',
  },
  flag_schema_cancel: {
    minimal: '[ cancel ]',
    modern: 'Cancel',
  },
  settings_style_mode_label: {
    minimal: 'style mode',
    modern: 'Style mode',
  },
  settings_style_minimal: {
    minimal: 'minimalist',
    modern: 'Minimalist',
  },
  settings_style_modern: {
    minimal: 'modern',
    modern: 'Modern',
  },
  settings_danger_zone: {
    minimal: 'danger zone',
    modern: 'Danger Zone',
  },
  settings_legal_privacy: {
    minimal: 'legal & privacy',
    modern: 'Legal & Privacy',
  },
  settings_contact: {
    minimal: 'contact',
    modern: 'Contact',
  },
  settings_dpdp_title: {
    minimal: 'manage my data (dpdp act)',
    modern: 'Manage My Data (DPDP Act)',
  },
  settings_sign_out_btn: {
    minimal: 'sign out',
    modern: 'Sign Out',
  },

  // ── Alerts ────────────────────────────────────────────────────────────────
  alert_dismiss: {
    minimal: '[ dismiss ]',
    modern: 'Dismiss',
  },
  alert_allow: {
    minimal: '[ allow notifications ]',
    modern: 'Allow notifications',
  },
  alert_allowed: {
    minimal: 'notifications are on.',
    modern: 'Notifications are on.',
  },
  alert_blocked: {
    minimal: 'notifications are blocked in the browser. alerts still show here.',
    modern: 'Notifications are blocked in the browser. Alerts still show here.',
  },
  alert_unsupported: {
    minimal: 'this browser has no notifications. alerts still show here.',
    modern: 'This browser has no notifications. Alerts still show here.',
  },
  timer_finished: {
    minimal: '> countdown finished at {time}.',
    modern: 'Countdown finished at {time}.',
  },
  timer_finished_closed: {
    minimal: '> countdown finished at {time}, while teno was closed.',
    modern: 'Countdown finished at {time}, while TeNo was closed.',
  },

  // ── Lists ─────────────────────────────────────────────────────────────────
  list_search: {
    minimal: 'search... ( / )',
    modern: 'Search... ( / )',
  },
  list_clear: {
    minimal: '[ clear ]',
    modern: 'Clear',
  },
  list_loading: {
    minimal: '$_ loading...',
    modern: 'Loading...',
  },
  list_error: {
    minimal: '$_ could not load. check your connection and reload the page.',
    modern: 'Could not load. Check your connection and reload the page.',
  },
  list_empty: {
    minimal: '$_ nothing saved yet.',
    modern: 'Nothing saved yet.',
  },
  list_all_done: {
    minimal: '$_ all done.',
    modern: 'All done.',
  },
  list_no_matches: {
    minimal: '$_ no matches.',
    modern: 'No matches.',
  },
  list_add_first: {
    minimal: '[ + add_first ]',
    modern: 'Add your first one',
  },

  // ── Import ────────────────────────────────────────────────────────────────
  import_title: {
    minimal: 'import',
    modern: 'Import',
  },
  import_hint: {
    minimal: 'a browser bookmarks file or a teno export, up to 5 MB.',
    modern: 'A browser bookmarks file or a TeNo export, up to 5 MB.',
  },
  import_choose: {
    minimal: '[ choose_file ]',
    modern: 'Choose file',
  },
  import_reading: {
    minimal: '[ reading... ]',
    modern: 'Reading...',
  },
  import_retry: {
    minimal: '[ check_again ]',
    modern: 'Check again',
  },
  import_preview: {
    minimal: 'import preview',
    modern: 'Import preview',
  },
  import_cancel: {
    minimal: '[ cancel ]',
    modern: 'Cancel',
  },
  import_save: {
    minimal: '[ import {n} ]',
    modern: 'Import {n}',
  },
  import_saving: {
    minimal: '[ importing... ]',
    modern: 'Importing...',
  },
  import_counts: {
    minimal: '{new} new, {duplicate} duplicate, {skipped} skipped',
    modern: '{new} new, {duplicate} duplicate, {skipped} skipped',
  },
  import_shortened: {
    minimal: '{n} long texts will be shortened.',
    modern: '{n} long texts will be shortened.',
  },
  import_nothing_new: {
    minimal: 'nothing new to import.',
    modern: 'Nothing new to import.',
  },
  import_done: {
    minimal: '{n} items imported.',
    modern: '{n} items imported.',
  },
  import_partial: {
    minimal: 'the import stopped. {n} of {total} items were saved. check again to import the rest.',
    modern: 'The import stopped. {n} of {total} items were saved. Check again to import the rest.',
  },
  import_links: {
    minimal: 'links',
    modern: 'Links',
  },
  import_cart: {
    minimal: 'cart',
    modern: 'Cart',
  },
  import_reminders: {
    minimal: 'reminders',
    modern: 'Reminders',
  },
  import_prompts: {
    minimal: 'prompts',
    modern: 'Prompts',
  },
  import_error_empty: {
    minimal: 'this file is empty.',
    modern: 'This file is empty.',
  },
  import_error_too_big: {
    minimal: 'this file is over 5 MB.',
    modern: 'This file is over 5 MB.',
  },
  import_error_damaged: {
    minimal: 'this file is damaged and cannot be read.',
    modern: 'This file is damaged and cannot be read.',
  },
  import_error_unknown: {
    minimal: 'this is not a bookmarks file or a teno export.',
    modern: 'This is not a bookmarks file or a TeNo export.',
  },
  import_error_nothing: {
    minimal: 'no links or other items in this file.',
    modern: 'No links or other items in this file.',
  },
  import_error_offline: {
    minimal: 'could not compare the file with your data. check your connection and try again.',
    modern: 'Could not compare the file with your data. Check your connection and try again.',
  },
  duplicate_link: {
    minimal: 'you already have this link: {name}',
    modern: 'You already have this link: {name}',
  },

  // ── Prompt variables ──────────────────────────────────────────────────────
  variables_title: {
    minimal: 'fill in the prompt',
    modern: 'Fill in the prompt',
  },
  variables_copy: {
    minimal: '[ copy ]',
    modern: 'Copy',
  },
  variables_as_is: {
    minimal: '[ copy as is ]',
    modern: 'Copy as is',
  },
  variables_cancel: {
    minimal: '[ cancel ]',
    modern: 'Cancel',
  },
  variables_blank: {
    minimal: 'blank, stays in the text: {names}',
    modern: 'Blank, stays in the text: {names}',
  },
  variables_found: {
    minimal: 'variables: {names}',
    modern: 'Variables: {names}',
  },
  variables_hint: {
    minimal: 'tip: write {{topic}} to fill it in when you copy.',
    modern: 'Tip: write {{topic}} to fill it in when you copy.',
  },
  copy_failed: {
    minimal: 'could not copy, try again.',
    modern: 'Could not copy. Please try again.',
  },

  // ── Your name ─────────────────────────────────────────────────────────────
  name_edit: {
    minimal: '[ edit_name ]',
    modern: 'Edit name',
  },
  name_save: {
    minimal: '[ save ]',
    modern: 'Save',
  },
  name_saving: {
    minimal: '[ saving... ]',
    modern: 'Saving...',
  },
  name_cancel: {
    minimal: '[ cancel ]',
    modern: 'Cancel',
  },
  name_saved: {
    minimal: 'name updated.',
    modern: 'Name updated.',
  },
  name_invalid: {
    minimal: 'enter a name of 1 to 100 characters.',
    modern: 'Enter a name of 1 to 100 characters.',
  },
  name_failed: {
    minimal: 'could not save your name, try again.',
    modern: 'Could not save your name. Please try again.',
  },

  // ── Undo delete ───────────────────────────────────────────────────────────
  undo_button: {
    minimal: '[ undo ]',
    modern: 'Undo',
  },
  undo_deleted: {
    minimal: 'deleted: {name}',
    modern: 'Deleted: {name}',
  },
  undo_deleted_many: {
    minimal: '{n} items deleted.',
    modern: '{n} items deleted.',
  },
  undo_restoring: {
    minimal: 'restoring...',
    modern: 'Restoring...',
  },
  undo_restored: {
    minimal: 'restored.',
    modern: 'Restored.',
  },
  undo_delete_failed: {
    minimal: 'could not delete, try again.',
    modern: 'Could not delete. Please try again.',
  },
  undo_failed: {
    minimal: 'could not undo, try again.',
    modern: 'Could not undo. Please try again.',
  },

  // ── Completed reminders ───────────────────────────────────────────────────
  completed_show: {
    minimal: '[ + completed: {n} ]',
    modern: 'Show completed ({n})',
  },
  completed_hide: {
    minimal: '[ - completed: {n} ]',
    modern: 'Hide completed ({n})',
  },
  completed_empty: {
    minimal: '$_ no completed reminders.',
    modern: 'No completed reminders.',
  },
  completed_when: {
    minimal: 'completed: {when}',
    modern: 'Completed: {when}',
  },
  completed_restore: {
    minimal: '[ restore ]',
    modern: 'Restore',
  },
  completed_remove: {
    minimal: '[ delete ]',
    modern: 'Delete',
  },
  completed_clear: {
    minimal: '[ delete all completed ]',
    modern: 'Delete all completed',
  },
  completed_confirm_one: {
    minimal: 'delete this reminder for good?',
    modern: 'Delete this reminder for good?',
  },
  completed_confirm_all: {
    minimal: 'delete {n} completed reminders for good?',
    modern: 'Delete {n} completed reminders for good?',
  },
  completed_confirm: {
    minimal: 'delete for good',
    modern: 'Delete for good',
  },
  completed_cancel: {
    minimal: 'cancel',
    modern: 'Cancel',
  },

  // ── Shared labels in lists ────────────────────────────────────────────────
  share_view_only: {
    minimal: 'you can only view that label. choose another one.',
    modern: 'You can only view that label. Choose another one.',
  },
  share_label_exists: {
    minimal: 'you already have a label with that name.',
    modern: 'You already have a label with that name.',
  },
  share_open_failed: {
    minimal: 'could not open sharing, try again.',
    modern: 'Could not open sharing, try again.',
  },
  share_label_locked: {
    minimal: 'only the owner of this item can change its label.',
    modern: 'Only the owner of this item can change its label.',
  },

  // ── Cart: price and bought items ──────────────────────────────────────────
  bought_show: {
    minimal: '[ + bought: {n} ]',
    modern: 'Show bought ({n})',
  },
  bought_hide: {
    minimal: '[ - bought: {n} ]',
    modern: 'Hide bought ({n})',
  },
  bought_empty: {
    minimal: '$_ nothing bought yet.',
    modern: 'Nothing bought yet.',
  },
  bought_when: {
    minimal: 'bought: {when}',
    modern: 'Bought: {when}',
  },
  bought_restore: {
    minimal: '[ to_cart ]',
    modern: 'Back to cart',
  },
  bought_remove: {
    minimal: '[ delete ]',
    modern: 'Delete',
  },
  bought_clear: {
    minimal: '[ delete all bought ]',
    modern: 'Delete all bought',
  },
  bought_confirm_one: {
    minimal: 'delete this item for good?',
    modern: 'Delete this item for good?',
  },
  bought_confirm_all: {
    minimal: 'delete {n} bought items for good?',
    modern: 'Delete {n} bought items for good?',
  },
  bought_confirm: {
    minimal: 'delete for good',
    modern: 'Delete for good',
  },
  bought_cancel: {
    minimal: 'cancel',
    modern: 'Cancel',
  },
  bought_mark: {
    minimal: 'mark as bought',
    modern: 'Mark as bought',
  },
  bought_price: {
    minimal: 'Price (optional)',
    modern: 'Price (optional)',
  },

  // ── Due dates ─────────────────────────────────────────────────────────────
  due_add: {
    minimal: '[ + due_date ]',
    modern: 'Add a due date',
  },
  due_close: {
    minimal: '[ - due_date ]',
    modern: 'Hide due date',
  },
  due_today: {
    minimal: '[ today ]',
    modern: 'Today',
  },
  due_tomorrow: {
    minimal: '[ tomorrow ]',
    modern: 'Tomorrow',
  },
  due_next_week: {
    minimal: '[ next week ]',
    modern: 'Next week',
  },
  due_remove: {
    minimal: '[ remove ]',
    modern: 'Remove',
  },
  due_invalid: {
    minimal: 'not a valid date or time. example: 2027-03-05 and 14:30.',
    modern: 'Not a valid date or time. Example: 2027-03-05 and 14:30.',
  },
  due_note: {
    minimal: 'alerts only work while teno is open.',
    modern: 'Alerts only work while TeNo is open.',
  },
  due_status_overdue: {
    minimal: 'overdue: {when}',
    modern: 'Overdue: {when}',
  },
  due_status_today: {
    minimal: 'due today: {when}',
    modern: 'Due today: {when}',
  },
  due_status_later: {
    minimal: 'due: {when}',
    modern: 'Due: {when}',
  },
  due_alert_one: {
    minimal: '> reminder due: {text}',
    modern: 'Reminder due: {text}',
  },
  due_alert_many: {
    minimal: '> {n} reminders are due. see the reminders tab.',
    modern: '{n} reminders are due. See the Reminders tab.',
  },

  // ── Form placeholders ─────────────────────────────────────────────────────
  placeholder_search: {
    minimal: 'search...',
    modern: 'Search...',
  },

  // ── Share / Collaboration ─────────────────────────────────────────────────
  share_btn_label: {
    minimal: '[ ↗ share ]',
    modern: 'Share',
  },
  share_badge: {
    minimal: '[shared]',
    modern: '● Shared',
  },
  share_badge_count: {
    minimal: '[shared: {n}]',
    modern: '● {n} members',
  },
  share_modal_title: {
    minimal: 'share label',
    modern: 'Share Label',
  },
  share_toggle_label: {
    minimal: 'sharing enabled',
    modern: 'Enable Sharing',
  },
  share_invite_link_label: {
    minimal: 'invite link',
    modern: 'Invite Link',
  },
  share_copy_link: {
    minimal: '[ copy ]',
    modern: 'Copy Link',
  },
  share_copied: {
    minimal: '[ copied! ]',
    modern: 'Copied!',
  },
  share_members_label: {
    minimal: 'members',
    modern: 'Members',
  },
  share_no_members: {
    minimal: 'no other members yet.',
    modern: 'No other members yet.',
  },
  share_close_btn: {
    minimal: '[ close ]',
    modern: 'Close',
  },
  role_owner: {
    minimal: 'owner',
    modern: 'Owner',
  },
  role_editor: {
    minimal: 'editor',
    modern: 'Editor',
  },
  role_viewer: {
    minimal: 'viewer',
    modern: 'Viewer',
  },
  share_kick_member: {
    minimal: '[ remove ]',
    modern: 'Remove',
  },
  share_leave_label: {
    minimal: '[ leave ]',
    modern: 'Leave',
  },
  share_enable: {
    minimal: 'enable sharing',
    modern: 'Enable sharing',
  },
  share_disable: {
    minimal: 'disable sharing',
    modern: 'Disable sharing',
  },
}

/**
 * t(key, styleMode) — translate a UI string.
 *
 * @param {string} key       - A key from themeTranslations
 * @param {string} styleMode - 'minimal' | 'modern'
 * @returns {string}
 *
 * Example:
 *   t('logo_text', 'modern')  // => "TeNo"
 *   t('logo_text', 'minimal') // => "teno"
 */
export const t = (key, styleMode) => {
  const entry = themeTranslations[key]
  if (!entry) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[themeTranslations] Missing key: "${key}"`)
    }
    return key
  }
  return entry[styleMode] ?? entry.minimal ?? ''
}
