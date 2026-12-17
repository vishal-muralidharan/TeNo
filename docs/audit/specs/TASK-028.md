# TASK-028: Handle failures when adding links and reminders and when the share modal saves

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task ERR-002 in `docs/audit/AUDIT_TASKS.md`. Batch 5. Start it with `/handoff Implement docs/audit/specs/TASK-028.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/surface-write-errors`
- Base: `master`

## Context

Audit task ERR-002 (P2, Error Handling and Resilience). handleSubmit in LinkStorer and Reminders awaits the write with no try/catch, so a permission or network error is an unhandled rejection, isSubmitting stays true, and the form stays disabled.
Why it matters: Users see a stuck form or no reaction, with no message.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section ERR-002.

## Files you may touch

- `teno-web/src/components/LinkStorer.jsx`
- `teno-web/src/components/Reminders.jsx`
- `teno-web/src/components/ShareModal.jsx`
- `teno-web/src/components/PromptsTab.jsx`

## Steps

1. In LinkStorer.jsx handleSubmit wrap the dbApi.addEntry call in try/catch/finally: on error set formError to "could not save, try again." and return without clearing the inputs; setIsSubmitting(false) in finally. Render formError as a p with role alert under the form. Do the same for the edit save handler that calls dbApi.updateEntry.
2. In Reminders.jsx do the same around dbApi.addReminder with a reminderError state.
3. In ShareModal.jsx add state actionError; set it in the catch of handleToggleSharing and handleRoleChange (message "could not update sharing, try again.") and render it in the modal body with role alert.
4. In PromptsTab.jsx call showToast with the failure text in the catch of confirmDeletePrompt, following the pattern of handleSavePrompt.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): show errors when writes fail".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/writeErrors.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/components/writeErrors.test.jsx`:
  - LinkStorer add form shows an error and re-enables the button when addEntry rejects
  - Reminders add form does the same for addReminder
  - ShareModal shows an error when updateLabel rejects
  - PromptsTab shows a toast when deletePrompt rejects

## Stop conditions

Stop at once, set Status to blocked, and write the report if any of these happens:

- A step needs a file that is not in the allowlist.
- A test already written cannot pass without editing it.
- A check fails after 1 fix attempt.
- A step is unclear or the code does not match the spec.

## Do not

- Do not redesign, refactor, rename or improve anything beyond the steps.
- Do not edit the tests, the spec, or any file outside the allowlist.
- Do not push, open a pull request, or merge.
- Do not read, print or commit a `.env` file, a key or a token.

## Report

Write `.agents/handoff/TASK-028.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
