# TASK-018: Unsubscribe the user-profile listener when the user changes or signs out

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-004 in `docs/audit/AUDIT_TASKS.md`. Batch 3. Start it with `/handoff Implement docs/audit/specs/TASK-018.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/profile-listener-leak`
- Base: `master`

## Context

Audit task BUG-004 (P2, Correctness and Bugs). The onAuthStateChanged callback returns unsubProfile, but Firebase ignores the callback return value, so the users/{uid} snapshot listener is never removed.
Why it matters: After sign-out and sign-in as another user, a stale listener for the first user can still write that user's profile (name, email, preferences) into localStorage and into userProfile state.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-004.

## Files you may touch

- `teno-web/src/App.jsx`

## Steps

1. In the auth effect declare let unsubProfile = null before onAuthStateChanged.
2. At the top of the callback add if (unsubProfile) { unsubProfile(); unsubProfile = null }.
3. Assign the onSnapshot return value to unsubProfile and delete the return unsubProfile line inside the callback.
4. Change the effect cleanup to return () => { if (unsubProfile) unsubProfile(); unsubscribe() }.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): unsubscribe the profile listener on auth change".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/App.profileListener.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/App.profileListener.test.jsx`:
  - signing in twice unsubscribes the first profile listener
  - signing out unsubscribes the profile listener and clears teno_session
  - unmount unsubscribes both listeners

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

Write `.agents/handoff/TASK-018.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
