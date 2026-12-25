/**
 * uiConfig.jsx
 *
 * Builds the full UI config object for a given styleMode.
 * Text strings are sourced from themeTranslations.js (the single source of truth).
 * Icons (React elements) are defined here since they require JSX.
 *
 * Usage:
 *   const ui = getUiConfig(styleMode)
 *   ui.logo           // => "TeNo" or "teno"
 *   ui.icons.settings // => <Settings /> or null
 *   ui.tabs.links     // => "Links" or "links"
 */
import { Plus, Settings, LogOut, ArrowLeft, UserPlus, Users, Copy, Edit2 } from 'lucide-react'
import { t } from './themeTranslations'

export const getUiConfig = (styleMode) => {
  const isModern = styleMode === 'modern'

  return {
    // ── Logo ────────────────────────────────────────────────────────────────
    logo: t('logo_text', styleMode),

    // ── Header navigation ────────────────────────────────────────────────────
    nav: {
      settings: t('nav_settings', styleMode),
      logout:   t('nav_logout',   styleMode),
      back:     t('nav_back',     styleMode),
    },

    // ── Lucide icons (null in Minimal — no icons in terminal mode) ───────────
    icons: {
      settings: isModern ? <Settings  size={14} strokeWidth={2}   /> : null,
      logout:   isModern ? <LogOut    size={14} strokeWidth={2}   /> : null,
      back:     isModern ? <ArrowLeft size={14} strokeWidth={2}   /> : null,
      addNew:   isModern ? <Plus      size={14} strokeWidth={2.5} /> : null,
      copy:     isModern ? <Copy      size={14} strokeWidth={2}   /> : null,
      edit:     isModern ? <Edit2     size={14} strokeWidth={2}   /> : null,
    },

    // ── Add buttons ──────────────────────────────────────────────────────────
    addBtn: {
      links:    t('add_link',     styleMode),
      cart:     t('add_item',     styleMode),
      reminder: t('add_reminder', styleMode),
      prompt:   t('add_prompt',   styleMode),
    },

    // ── Tab label strings ─────────────────────────────────────────────────────
    tabs: {
      links:     t('tab_links',     styleMode),
      cart:      t('tab_cart',      styleMode),
      reminders: t('tab_reminders', styleMode),
      timer:     t('tab_timer',     styleMode),
      prompts:   t('tab_prompts',   styleMode),
    },

    // ── Prompts module copy ───────────────────────────────────────────────────
    prompts: {
      copy:               t('prompt_copy', styleMode),
      copySuccess:        t('prompt_copy_success', styleMode),
      copied:             t('prompt_copied', styleMode),
      edit:               t('prompt_edit', styleMode),
      view:               t('prompt_view', styleMode),
      delete:             t('prompt_delete', styleMode),
      titlePlaceholder:   t('prompt_title_placeholder', styleMode),
      contentPlaceholder: t('prompt_content_placeholder', styleMode),
      labelPlaceholder:   t('prompt_label_placeholder', styleMode),
      editorNew:          t('prompt_editor_title_new', styleMode),
      editorEdit:         t('prompt_editor_title_edit', styleMode),
      editorView:         t('prompt_editor_title_view', styleMode),
      save:               t('prompt_save', styleMode),
      cancel:             t('prompt_cancel', styleMode),
      versionCurrent:     t('version_current_label', styleMode),
      saveNewVersion:     t('action_save_new', styleMode),
      restoreVersion:     t('action_restore', styleMode),
      updateCurrent:      t('action_update_current', styleMode),
      versionHistoryTitle: t('version_history_title', styleMode),
      versionBadgePrefix: t('version_badge_prefix', styleMode),
    },

    // ── Toggle-form button labels ─────────────────────────────────────────────
    toggleForm: {
      open:  t('toggle_form_open',  styleMode),
      close: t('toggle_form_close', styleMode),
    },

    // ── Section heading prefix ────────────────────────────────────────────────
    prefix: {
      section: t('prefix_section', styleMode),
      command: t('prefix_command', styleMode),
    },

    // ── Terminal bar ──────────────────────────────────────────────────────────
    terminal: {
      reopenBar: t('terminal_reopen', styleMode),
    },

    // ── Confirm modal copy ────────────────────────────────────────────────────
    confirm: {
      logout: {
        message: t('confirm_logout_message', styleMode),
        confirm: t('confirm_logout_yes',     styleMode),
        cancel:  t('confirm_logout_no',      styleMode),
      },
      deleteItem: {
        message: t('confirm_delete_message', styleMode),
        confirm: t('confirm_delete_yes',     styleMode),
        cancel:  t('confirm_delete_no',      styleMode),
      },
    },

    // ── Settings headings ─────────────────────────────────────────────────────
    settings: {
      appearance:   t('settings_heading_appearance',   styleMode),
      account:      t('settings_heading_account',      styleMode),
      summary:      t('settings_heading_summary',      styleMode),
      clickStats:   t('settings_heading_click_stats',  styleMode),
      changePassword: t('settings_change_password',    styleMode),
      themeLabel:   t('settings_theme_label',          styleMode),
      themeDark:    t('settings_theme_dark',           styleMode),
      themeLight:   t('settings_theme_light',          styleMode),
      themeSystem:  t('settings_theme_system',         styleMode),
      styleModeLabel: t('settings_style_mode_label',   styleMode),
      styleMinimal: t('settings_style_minimal',        styleMode),
      styleModern:  t('settings_style_modern',         styleMode),
      dangerZone:   t('settings_danger_zone',          styleMode),
      legalPrivacy: t('settings_legal_privacy',        styleMode),
      contact:      t('settings_contact',              styleMode),
      dpdpTitle:    t('settings_dpdp_title',           styleMode),
      signOutBtn:   t('settings_sign_out_btn',         styleMode),
    },

    // ── Alerts and notifications ─────────────────────────────────────────────
    alerts: {
      dismiss:       t('alert_dismiss',         styleMode),
      allow:         t('alert_allow',           styleMode),
      allowed:       t('alert_allowed',         styleMode),
      blocked:       t('alert_blocked',         styleMode),
      unsupported:   t('alert_unsupported',     styleMode),
      timerFinished: t('timer_finished',        styleMode),
      timerFinishedClosed: t('timer_finished_closed', styleMode),
    },

    // ── Lists ────────────────────────────────────────────────────────────────
    list: {
      search:    t('list_search',     styleMode),
      clear:     t('list_clear',      styleMode),
      loading:   t('list_loading',    styleMode),
      error:     t('list_error',      styleMode),
      empty:     t('list_empty',      styleMode),
      allDone:   t('list_all_done',   styleMode),
      duplicate: t('duplicate_link',  styleMode),
      noMatches: t('list_no_matches', styleMode),
      addFirst:  t('list_add_first',  styleMode),
    },

    // ── Import ───────────────────────────────────────────────────────────────
    import: {
      title:       t('import_title', styleMode),
      hint:        t('import_hint', styleMode),
      choose:      t('import_choose', styleMode),
      reading:     t('import_reading', styleMode),
      retry:       t('import_retry', styleMode),
      preview:     t('import_preview', styleMode),
      cancel:      t('import_cancel', styleMode),
      save:        t('import_save', styleMode),
      saving:      t('import_saving', styleMode),
      counts:      t('import_counts', styleMode),
      shortened:   t('import_shortened', styleMode),
      nothingNew:  t('import_nothing_new', styleMode),
      done:        t('import_done', styleMode),
      partial:     t('import_partial', styleMode),
      kinds: {
        links:       t('import_links', styleMode),
        cart:        t('import_cart', styleMode),
        reminders:   t('import_reminders', styleMode),
        prompts:     t('import_prompts', styleMode),
      },
      errors: {
        empty:       t('import_error_empty', styleMode),
        tooBig:      t('import_error_too_big', styleMode),
        damaged:     t('import_error_damaged', styleMode),
        unknown:     t('import_error_unknown', styleMode),
        nothing:     t('import_error_nothing', styleMode),
        offline:     t('import_error_offline', styleMode),
      },
    },

    // ── Database layout switch (admin) ───────────────────────────────────────
    schemaSwitch: {
      label:   t('flag_schema_label',   styleMode),
      message: t('flag_schema_message', styleMode),
      confirm: t('flag_schema_confirm', styleMode),
      cancel:  t('flag_schema_cancel',  styleMode),
    },

    // ── Prompt variables ─────────────────────────────────────────────────────
    variables: {
      title:      t('variables_title',  styleMode),
      copy:       t('variables_copy',   styleMode),
      asIs:       t('variables_as_is',  styleMode),
      cancel:     t('variables_cancel', styleMode),
      blank:      t('variables_blank',  styleMode),
      found:      t('variables_found',  styleMode),
      hint:       t('variables_hint',   styleMode),
      copyFailed: t('copy_failed',      styleMode),
    },

    // ── Your name ────────────────────────────────────────────────────────────
    name: {
      edit:    t('name_edit',    styleMode),
      save:    t('name_save',    styleMode),
      saving:  t('name_saving',  styleMode),
      cancel:  t('name_cancel',  styleMode),
      saved:   t('name_saved',   styleMode),
      invalid: t('name_invalid', styleMode),
      failed:  t('name_failed',  styleMode),
    },

    // ── Undo delete ──────────────────────────────────────────────────────────
    undo: {
      button:       t('undo_button',        styleMode),
      deleted:      t('undo_deleted',       styleMode),
      deletedMany:  t('undo_deleted_many',  styleMode),
      restoring:    t('undo_restoring',     styleMode),
      restored:     t('undo_restored',      styleMode),
      deleteFailed: t('undo_delete_failed', styleMode),
      undoFailed:   t('undo_failed',        styleMode),
    },

    // ── Cart: price and bought items ────────────────────────────────────────
    bought: {
      show:       t('bought_show', styleMode),
      hide:       t('bought_hide', styleMode),
      empty:      t('bought_empty', styleMode),
      when:       t('bought_when', styleMode),
      restore:    t('bought_restore', styleMode),
      remove:     t('bought_remove', styleMode),
      clear:      t('bought_clear', styleMode),
      confirmOne: t('bought_confirm_one', styleMode),
      confirmAll: t('bought_confirm_all', styleMode),
      confirm:    t('bought_confirm', styleMode),
      cancel:     t('bought_cancel', styleMode),
      mark:       t('bought_mark', styleMode),
      price:      t('bought_price', styleMode),
    },

    // ── Completed reminders ──────────────────────────────────────────────────
    completed: {
      show:       t('completed_show',        styleMode),
      hide:       t('completed_hide',        styleMode),
      empty:      t('completed_empty',       styleMode),
      when:       t('completed_when',        styleMode),
      restore:    t('completed_restore',     styleMode),
      remove:     t('completed_remove',      styleMode),
      clear:      t('completed_clear',       styleMode),
      confirmOne: t('completed_confirm_one', styleMode),
      confirmAll: t('completed_confirm_all', styleMode),
      confirm:    t('completed_confirm',     styleMode),
      cancel:     t('completed_cancel',      styleMode),
    },

    // ── Due dates ────────────────────────────────────────────────────────────
    due: {
      add:       t('due_add',            styleMode),
      close:     t('due_close',          styleMode),
      today:     t('due_today',          styleMode),
      tomorrow:  t('due_tomorrow',       styleMode),
      nextWeek:  t('due_next_week',      styleMode),
      remove:    t('due_remove',         styleMode),
      invalid:   t('due_invalid',        styleMode),
      note:      t('due_note',           styleMode),
      status: {
        overdue: t('due_status_overdue', styleMode),
        today:   t('due_status_today',   styleMode),
        later:   t('due_status_later',   styleMode),
      },
      alert: {
        one:     t('due_alert_one',      styleMode),
        many:    t('due_alert_many',     styleMode),
      },
    },

    // ── Placeholders ──────────────────────────────────────────────────────────
    placeholders: {
      search: t('placeholder_search', styleMode),
    },

    // ── Share / Collaboration ─────────────────────────────────────────────────
    share: {
      // Trigger button beside section header
      btn:         t('share_btn_label',       styleMode),
      // Status badge shown when isShared === true
      badge:       t('share_badge',           styleMode),
      badgeCount:  t('share_badge_count',     styleMode),
      // Modal copy
      title:       t('share_modal_title',     styleMode),
      toggleLabel: t('share_toggle_label',    styleMode),
      inviteLabel: t('share_invite_link_label', styleMode),
      copyLink:    t('share_copy_link',       styleMode),
      copied:      t('share_copied',          styleMode),
      members:     t('share_members_label',   styleMode),
      noMembers:   t('share_no_members',      styleMode),
      closeBtn:    t('share_close_btn',       styleMode),
      kick:        t('share_kick_member',     styleMode),
      leave:       t('share_leave_label',     styleMode),
      enable:      t('share_enable',          styleMode),
      disable:     t('share_disable',         styleMode),
      viewOnly:    t('share_view_only',       styleMode),
      labelExists: t('share_label_exists',    styleMode),
      openFailed:  t('share_open_failed',     styleMode),
      labelLocked: t('share_label_locked',    styleMode),
      // Role labels
      roles: {
        owner:  t('role_owner',  styleMode),
        editor: t('role_editor', styleMode),
        viewer: t('role_viewer', styleMode),
      },
    },

    // ── Share icons (null in minimal) ─────────────────────────────────────────
    shareIcons: {
      shareBtn: isModern ? <UserPlus size={14} strokeWidth={2} /> : null,
      members:  isModern ? <Users    size={14} strokeWidth={2} /> : null,
    },
  }
}
