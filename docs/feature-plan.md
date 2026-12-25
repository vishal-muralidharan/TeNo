# Feature plan

Approved on 2026-12-25: F1 to F9. Status is one of Not started, In progress, Done or Blocked.
An item is ticked only when a test or an observed result proves it. The proof is in the feature's pull request.

## Build order

| Step | ID | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| 1 | F2 | Timer that alerts and survives a reload | Must | M | none | Done |
| 2 | F1 | Search on every list | Must | M | none | Done |
| 3 | F3 | Reminder due dates and alerts | Must | L | F2 | Done |
| 4 | F4 | Completed reminders | Should | M | none | Not started |
| 5 | F7 | Undo delete | Should | M | none | Not started |
| 6 | F9 | Edit your name | Should | S | none | Not started |
| 7 | F5 | Prompt variables | Should | M | none | Not started |
| 8 | F6 | Import and duplicate check | Should | L | none | Not started |
| 9 | F8 | Terminal: open, find and prompts | Could | M | F1 | Not started |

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

- [ ] Completing takes one click and records the time.
- [ ] Restoring returns the item with its label and due date.
- [ ] Deleting one item, or clearing the list, asks first.
- [ ] Completed items do not appear in active lists, counts, alerts or `rm ls`, in either app.
- [ ] Terminal `rm done` completes instead of deleting.
- [ ] The empty list has its own message, and a failure shows an error.
- [ ] The data export includes completed items.

Out of scope: automatic clean-up, statistics.

## F5. Prompt variables

Write `{{topic}}` in a prompt, and TeNo asks for the value when you copy it.

- [ ] Prompts without variables still copy in one click.
- [ ] Each variable is asked for once, even if repeated.
- [ ] Values are inserted exactly as typed, including symbols and line breaks.
- [ ] A blank value leaves the placeholder in place and says so.
- [ ] "Copy as is" is available.
- [ ] The editor lists the variables it finds. Malformed braces stay plain text.
- [ ] Viewers of shared prompts can use it, and the saved prompt never changes.
- [ ] A clipboard failure shows an error. It works in both apps.

Out of scope: remembered values, dropdowns, sending prompts to an AI.

## F6. Import and duplicate check

Import a browser bookmarks file or a TeNo export. TeNo also warns when you add a link you already have.

- [ ] Bookmark files import as links, and the nearest folder becomes the label.
- [ ] A TeNo export restores links, cart, reminders and your own prompts with versions.
- [ ] The preview shows new, duplicate and skipped counts before anything is saved.
- [ ] Only http and https links are accepted. Overlong text is shortened to the limits.
- [ ] Empty, wrong, damaged or over 5 MB files show a clear error and save nothing.
- [ ] A failure partway reports what was saved, and importing again adds no duplicates.
- [ ] The add form warns about a duplicate and still allows saving.

Out of scope: restoring shared labels or members, CSV, import in the extension.

## F7. Undo delete

An "undo" message for 8 seconds after deleting a link, cart item, label, reminder or prompt.

- [ ] Undo restores every field, the order, and all prompt versions.
- [ ] Undoing a label delete restores the label on all its items, or the items themselves.
- [ ] A second delete replaces the first undo.
- [ ] A failed delete or undo shows an error.
- [ ] Undo is not offered for a prompt someone else owns.
- [ ] If a shared label is gone, the prompt returns as private.
- [ ] The message is announced to screen readers and works by keyboard.

Out of scope: a trash folder, undoing edits.

## F8. Terminal: open, find and prompts

New commands `ln open`, `ct open`, `pr ls`, `pr copy` and `find`, plus fixes to the reminder commands.

- [ ] Open and copy accept a full name or an unambiguous start of one.
- [ ] Several matches are listed instead of guessing. No match gives a clear message.
- [ ] Only http and https links open, and each open is counted.
- [ ] `pr copy` copies the current version and names any variables left in it.
- [ ] `rm add` keeps your capital letters.
- [ ] `rm nuke` needs `rm nuke yes`.
- [ ] `rm ls` numbering matches the order in the tab.
- [ ] `help` lists the new commands and hides those for disabled tabs.

Out of scope: aliases, scripts, autocomplete.

## F9. Edit your name

Change your display name in Settings.

- [ ] Accepts 1 to 100 characters after trimming. Empty names are refused.
- [ ] Updates the account, the profile and labels you own.
- [ ] The new name shows at once and after a reload.
- [ ] A failure keeps the old name on screen with an error. Saving again is safe.
- [ ] The data rights page text is updated.

Known limit: labels owned by other people keep the old name, because the rules block that change.
Out of scope: changing email, profile pictures.

## Later

Not approved. Ask before building any of these.

- U1: make the extension loadable (manifest, background script) and save the current tab.
- U2: sharing for links, cart and reminders.
- U3: cart price and bought state.
- U4: legal contact details.
- X1: show an error when a favourite, label rename or reorder fails.
- X2: ignore Cmd or Ctrl with the number keys, and with `s` in the extension.
- X3: an alternate URL field in the add form.
- X4: a "system" choice in the theme setting.
- X5: ask again when the terms version changes.
- X6: a label and a confirmation on the `new_db_schema` switch.
- X7: correct the remaining stale docs.
- X8: on phones, the tab bar of the modern theme is wider than the screen, so the Timer tab is cut off. Found while testing F3; it was there before.
