# TASK-050: Apply the same password policy on sign-up and in the settings page

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task INC-001 in `docs/audit/AUDIT_TASKS.md`. Batch 10. Start it with `/handoff Implement docs/audit/specs/TASK-050.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/shared-password-policy`
- Base: `master`

## Context

Audit task INC-001 (P2, Inconsistencies). Sign-up demands upper, lower, digit and special character; changing the password in settings accepts any 8 characters.
Why it matters: A user can replace a strong password with a weak one, and the policy is not enforced by the server either.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section INC-001.

## Files you may touch

- `teno-web/src/lib/password.js`
- `teno-web/src/pages/LoginPage.jsx`
- `teno-web/src/pages/SettingsPage.jsx`
- `teno-extension/src/pages/LoginPage.jsx`
- `teno-extension/src/pages/SettingsPage.jsx`

## Steps

1. Create teno-web/src/lib/password.js exporting isStrongPassword(pass) (the existing logic) and PASSWORD_POLICY_MESSAGE with the existing sign-up error text.
2. In teno-web LoginPage.jsx delete the local function and import both names.
3. In teno-web SettingsPage.jsx replace the length < 8 check with !isStrongPassword(newPassword) and use PASSWORD_POLICY_MESSAGE lowercased as the error.
4. In the two extension pages replace their local length or strength checks with the same import from ../lib/password.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): share one password policy".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/password.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/password.test.js`:
  - abcdefgh is rejected
  - Abcdef1! is accepted
  - a 7 character strong string is rejected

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

Write `.agents/handoff/TASK-050.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
