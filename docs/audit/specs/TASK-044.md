# TASK-044: Require a fresh sign-in and a non-revoked token for account deletion

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-010 in `docs/audit/AUDIT_TASKS.md`. Batch 9. Start it with `/handoff Implement docs/audit/specs/TASK-044.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/delete-account-reauth`
- Base: `master`

## Context

Audit task SEC-010 (P2, Security). delete-account only checks that the bearer token is valid.
Why it matters: A stolen or long-lived session in a browser left open can delete the account and all data irreversibly.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-010.

## Files you may touch

- `teno-web/api/delete-account.js`
- `teno-web/src/api/user.js`
- `teno-web/src/pages/SettingsPage.jsx`

## Steps

1. In delete-account.js call verifyIdToken(idToken, true). After decoding, if Math.floor(Date.now() / 1000) - decoded.auth_time > 300 return res.status(401).json({ error: "recent-login-required" }). Map a revoked-token error (code auth/id-token-revoked) to 401 { error: "Unauthorized" } before the generic 500.
2. In user.js change deleteUserAccount(password) to import EmailAuthProvider and reauthenticateWithCredential from firebase/auth, call reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password)) first, then getIdToken(true) and the fetch.
3. In SettingsPage.jsx add state deletePassword and a password input (type password, autoComplete current-password, with a label) in the danger zone. Disable the delete button until deletePassword is non-empty. Pass it to deleteUserAccount.
4. Show errors with auth/wrong-password or auth/invalid-credential as "current password is incorrect." in the danger zone instead of alert.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): require recent sign-in to delete an account".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/delete-account.reauth.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/delete-account.reauth.test.js`:
  - auth_time 10 minutes old returns 401 recent-login-required and deletes nothing
  - revoked token returns 401
  - auth_time 1 minute old proceeds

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

Write `.agents/handoff/TASK-044.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
