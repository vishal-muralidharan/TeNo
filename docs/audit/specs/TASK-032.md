# TASK-032: Add tests for the settings page: password change and account deletion

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task TEST-002 in `docs/audit/AUDIT_TASKS.md`. Batch 6. Start it with `/handoff Implement docs/audit/specs/TASK-032.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `test/settings-page`
- Base: `master`

## Context

Audit task TEST-002 (P2, Testing). The page that changes passwords, deletes accounts and gates the admin panel has no test.
Why it matters: Regressions in the destructive flow (SEC-010, DATA-001) would ship unnoticed.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section TEST-002.

## Files you may touch

- `teno-web/tests/pages/SettingsPage.test.jsx`

## Steps

1. Create teno-web/tests/pages/SettingsPage.test.jsx. Mock ../../src/firebase, firebase/auth (EmailAuthProvider, reauthenticateWithCredential, updatePassword) and ../../src/api/user (deleteUserAccount). Render SettingsPage inside MemoryRouter with ThemeProvider and FeatureFlagProvider mocks like tests/components/PromptsTab.test.jsx does.
2. Write one test per case listed under the cases of this task; use user-event. Do not edit source files.
3. Run the acceptance checks.
4. Commit to the task branch with the message "test(web): cover the settings page flows".

## Tests already written

None are committed first. The executor writes the test file listed under "Files you may touch". The cases are listed below the checks.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/pages/SettingsPage.test.jsx`:
  - empty password fields show an error
  - mismatched new passwords show an error
  - new password under 8 characters shows an error
  - valid input reauthenticates and updates the password
  - the delete button stays disabled until DELETE is typed
  - a failed delete shows an error and re-enables the button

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

Write `.agents/handoff/TASK-032.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
