# Feature plan

Approved on 2026-12-25: F1 to F9. Status is one of Not started, In progress, Done or Blocked.
An item is ticked only when a test or an observed result proves it. The proof is in the feature's pull request.

## Build order

| Step | ID | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| 1 | F2 | Timer that alerts and survives a reload | Must | M | none | Done |
| 2 | F1 | Search on every list | Must | M | none | Done |
| 3 | F3 | Reminder due dates and alerts | Must | L | F2 | Done |
| 4 | F4 | Completed reminders | Should | M | none | Done |
| 5 | F7 | Undo delete | Should | M | none | Done |
| 6 | F9 | Edit your name | Should | S | none | Done |
| 7 | F5 | Prompt variables | Should | M | none | Done |
| 8 | F6 | Import and duplicate check | Should | L | none | Done |
| 9 | F8 | Terminal: open, find and prompts | Could | M | F1 | Done |

## Rules for every feature

- Works in both themes. Inputs are at least 16px on phones.
- Link features work with `new_db_schema` on and off.
- No Firestore rules deploy, new dependency, paid service or secret.
- Data changes only add optional fields. To roll back, revert the pull request: older code ignores the fields, except as noted under a feature.

## F1. Search on every list

A search box on Links, Cart and Reminders that filters as you type, in both apps.

- [x] Links and Cart match nickname, URL, label and description, ignoring case.
- [x] Reminders match text and label.
- [x] `/` focuses search, but not while typing in a field or with a dialog open.
- [x] Esc clears the search.
- [x] Keys 1 to 9 open the filtered results in the order shown.
- [x] Reordering is off while filtering, so hidden items keep their place.
- [x] "No matches", "nothing saved yet", "loading" and "could not load" are four different messages.

Out of scope: one search across all tabs, fuzzy matching.

## F2. Timer that alerts and survives a reload

A finished countdown plays a sound, shows a message and can send a browser notification. A running timer continues after a reload.

- [x] Zero triggers one sound and one on-screen message.
- [x] A notification appears if allowed. If it is blocked or unsupported, the on-screen message still works.
- [x] Permission is requested only after a click.
- [x] Running, paused and stopwatch states survive a reload.
- [x] A countdown that ended while closed says when it finished, once.
- [x] Two open tabs do not both alert.
- [x] Damaged saved data is ignored, and signing out clears the timer.

Out of scope: syncing the timer between devices, Pomodoro cycles.

## F3. Reminder due dates and alerts

An optional date and time on each reminder, with overdue marking and an alert when due. Adds an optional `dueAt` field.

- [x] A due date can be added, changed and removed. Existing reminders still work without one.
- [x] Invalid dates show an error and are not saved. Past dates save as overdue.
- [x] Overdue and due-today items are marked in words, not only colour.
- [x] Each due time alerts once per device. Changing the date arms it again.
- [x] Opening the app with several overdue items shows one summary.
- [x] Times follow the device's time zone.
- [x] A failed save keeps the form open with an error.
- [x] The screen says that alerts need TeNo to be open.

Out of scope: push, email, repeating reminders, a calendar grid.

## F4. Completed reminders

Completing a reminder moves it to a collapsed "completed" list, where it can be restored or deleted. Adds an optional `completedAt` field.
Rollback note: code from before this feature shows completed items as active.

- [x] Completing takes one click and records the time.
- [x] Restoring returns the item with its label and due date.
- [x] Deleting one item, or clearing the list, asks first.
- [x] Completed items do not appear in active lists, counts, alerts or `rm ls`, in either app.
- [x] Terminal `rm done` completes instead of deleting.
- [x] The empty list has its own message, and a failure shows an error.
- [x] The data export includes completed items.

Out of scope: automatic clean-up, statistics.

## F5. Prompt variables

Write `{{topic}}` in a prompt, and TeNo asks for the value when you copy it.

- [x] Prompts without variables still copy in one click.
- [x] Each variable is asked for once, even if repeated.
- [x] Values are inserted exactly as typed, including symbols and line breaks.
- [x] A blank value leaves the placeholder in place and says so.
- [x] "Copy as is" is available.
- [x] The editor lists the variables it finds. Malformed braces stay plain text.
- [x] Viewers of shared prompts can use it, and the saved prompt never changes.
- [x] A clipboard failure shows an error. It works in both apps.

Out of scope: remembered values, dropdowns, sending prompts to an AI.

## F6. Import and duplicate check

Import a browser bookmarks file or a TeNo export. TeNo also warns when you add a link you already have.

- [x] Bookmark files import as links, and the nearest folder becomes the label.
- [x] A TeNo export restores links, cart, reminders and your own prompts with versions.
- [x] The preview shows new, duplicate and skipped counts before anything is saved.
- [x] Only http and https links are accepted. Overlong text is shortened to the limits.
- [x] Empty, wrong, damaged or over 5 MB files show a clear error and save nothing.
- [x] A failure partway reports what was saved, and importing again adds no duplicates.
- [x] The add form warns about a duplicate and still allows saving.

Out of scope: restoring shared labels or members, CSV, import in the extension.

## F7. Undo delete

An "undo" message for 8 seconds after deleting a link, cart item, label, reminder or prompt.

- [x] Undo restores every field, the order, and all prompt versions.
- [x] Undoing a label delete restores the label on all its items, or the items themselves.
- [x] A second delete replaces the first undo.
- [x] A failed delete or undo shows an error.
- [x] Undo is not offered for a prompt someone else owns.
- [x] If a shared label is gone, the prompt returns as private.
- [x] The message is announced to screen readers and works by keyboard.

Out of scope: a trash folder, undoing edits.

## F8. Terminal: open, find and prompts

New commands `ln open`, `ct open`, `pr ls`, `pr copy` and `find`, plus fixes to the reminder commands.

- [x] Open and copy accept a full name or an unambiguous start of one.
- [x] Several matches are listed instead of guessing. No match gives a clear message.
- [x] Only http and https links open, and each open is counted.
- [x] `pr copy` copies the current version and names any variables left in it.
- [x] `rm add` keeps your capital letters.
- [x] `rm nuke` needs `rm nuke yes`.
- [x] `rm ls` numbering matches the order in the tab.
- [x] `help` lists the new commands and hides those for disabled tabs.

Out of scope: aliases, scripts, autocomplete.

## F9. Edit your name

Change your display name in Settings.

- [x] Accepts 1 to 100 characters after trimming. Empty names are refused.
- [x] Updates the account, the profile and labels you own.
- [x] The new name shows at once and after a reload.
- [x] A failure keeps the old name on screen with an error. Saving again is safe.
- [x] The data rights page text is updated.

Known limit: labels owned by other people keep the old name, because the rules block that change.
Out of scope: changing email, profile pictures.

## X1 to X7. Smaller fixes

Approved on 2026-12-25, together with U1 to U4. Status: Done.

- [x] X1: a favourite, label rename or reorder that fails shows an error, in both apps. A failed rename keeps the typed name.
- [x] X2: Cmd, Ctrl and Alt with a number key do nothing, and neither do they with `s` in the extension.
- [x] X3: the add form has an alternate URL field, in both apps.
- [x] X4: Settings offers "system" as a theme and marks the one in use.
- [x] X5: the terms are asked again when the accepted version is not the current one. An edited name is kept.
- [x] X6: the `new_db_schema` switch has a label and asks before it changes.
- [x] X7: the stale lines in `docs/features` and `CLAUDE.md` are corrected.

## U1. Loadable extension, and save the current tab

Status: Done.

- [x] The built `dist` folder loads in Chromium as an unpacked extension, and the popup opens, signs in and survives a reload.
- [x] A button fills the form with the current tab's address and title.
- [x] A menu item and a shortcut do the same for a page, and the menu item also for a link.
- [x] The Cart tab leaves such a page to Links.
- [x] Pages without a web address give a message, and typed text stays.
- [x] The outer popup never scrolls.
- [x] The extension asks for no access to all sites.

Known limits: not tried with the production Firebase key, which may refuse the extension's address. The menu item and the shortcut were run from the background script, not clicked by hand.
Out of scope: a Chrome Web Store listing.

## U3. Cart price and bought state

Status: Done.

- [x] A cart item can have a price, added or changed in both apps. Links have no price.
- [x] One click marks an item as bought. It moves to a closed list at the end of the tab, and can go back.
- [x] Bought items are left out of the terminal, the counts and the number keys, and the same page can go in the cart again.
- [x] Renaming, deleting or moving a label also covers its bought items.
- [x] Deleting bought items asks first and can be undone.
- [x] Export and import keep the price and the bought date.
- [x] A failed save gives a message.
- [x] Works at phone and desktop size in both themes, and in the extension.

Also fixed: in the modern theme, cards stayed out of place after a delete or a reorder.
Data: two optional fields, `price` and `boughtAt`. Nothing is migrated and the rules stay the same. To roll back, revert the pull request: older code ignores both fields and shows bought items in the cart again.
Out of scope: a total, currencies, price tracking.

## U2. Sharing for links, cart and reminders

Status: Done.

- [x] A label in links, cart or reminders can be shared from the web app, and older items filed under it are included.
- [x] Someone who opens the invite link sees the items next to their own.
- [x] An editor adds, changes and deletes items, and everyone sees it.
- [x] A viewer sees the items, and gets no controls or accepted writes.
- [x] Moving an item into or out of a shared label keeps its fields. Private items stay private.
- [x] Someone who is removed loses access. A stranger never has it.
- [x] Undo puts an own item back in the label, or makes it private when the label is gone.
- [x] Renaming works for the owner. A label that others use cannot be deleted from the list.
- [x] The extension shows shared items and follows the roles.
- [x] Works with `new_db_schema` on and off, at phone and desktop size, in both themes.

Also fixed: the share dialog was unreadable in the modern light theme, its switch and the share button were white on white in light themes, and the invite link was shown in lowercase in the minimal theme although its code is case-sensitive.
Data: no new fields, rules or indexes. Items in a shared label move to the root collections, where shared prompts already are. To roll back, set `SHARING_SECTIONS` to `['prompts']`: the share buttons go away and shared items keep working. A full revert loses nothing, but the older code does not show items that were moved.
Known limits: an editor cannot undo deleting someone else's item. A removed member loses the items they added. Extension builds from before this change do not show shared items.
Out of scope: sharing from the extension, a personal star or order inside a shared label.

## U4. Legal contact details

Status: Blocked. `LEGAL_CONTACTS` in `teno-web/src/lib/legal.js` needs six real values from the owner: the grievance officer's name, designation and email, a privacy email, a support email and the jurisdiction. Until then the pages show a visible placeholder in each place.

## Later

- X8: on phones, the tab bar of the modern theme was wider than the screen. Fixed as part of F7, because it pushed the undo message off the screen.
- X9: done. A due date opens the number keypad of a phone, and the dashes and the colon fill themselves in. The date and time pickers of the phone are not used, because the project rule `ui-no-native-pickers` rules them out.
- X10: done. "Forgot password?", "register" and "back to log in" on the login page are real buttons, so the keyboard and screen readers reach them.
- X11: done. The search fields show no "/" shortcut hint on touch screens. The key itself still works.
