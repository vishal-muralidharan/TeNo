# TASK-033: Share one Firebase Admin initialiser across the API functions and fail clearly when it is misconfigured

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task ARCH-003 in `docs/audit/AUDIT_TASKS.md`. Batch 6. Start it with `/handoff Implement docs/audit/specs/TASK-033.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/api-shared-admin-init`
- Base: `master`

## Context

Audit task ARCH-003 (P2, Configuration). Three functions repeat the same init block.
Why it matters: A misconfigured deploy gives no clear signal.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section ARCH-003.

## Files you may touch

- `teno-web/api/_lib/admin.js`
- `teno-web/api/joinLabel.js`
- `teno-web/api/removeMember.js`
- `teno-web/api/delete-account.js`
- `teno-web/package.json`

## Steps

1. Create teno-web/api/_lib/admin.js. Export getAdminApp(): read process.env.FIREBASE_SERVICE_ACCOUNT, throw new Error("FIREBASE_SERVICE_ACCOUNT is missing") when empty, JSON.parse it inside a try that rethrows new Error("FIREBASE_SERVICE_ACCOUNT is not valid JSON"), initializeApp({ credential: cert(parsed) }) only when getApps() is empty. Also export getAdminAuth, getAdminDb, FieldValue and CHUNK_SIZE = 450.
2. In joinLabel.js and removeMember.js delete the dotenv and init code and import from ./_lib/admin.js. Wrap the first call of getAdminAuth in try; on an init error log the message and return res.status(500).json({ error: "Server misconfigured" }).
3. In delete-account.js replace the default firebase-admin import with the helper and make the same change.
4. In package.json remove dotenv from devDependencies (do not touch the lockfile in this task; list it in the report).
5. Run the acceptance checks.
6. Commit to the task branch with the message "chore(web): share the Firebase Admin initialiser".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/admin-init.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/admin-init.test.js`:
  - a missing variable makes the handlers return 500 Server misconfigured
  - invalid JSON makes the handlers return 500 and the logged message does not contain the variable value
  - a valid variable initialises once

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

Write `.agents/handoff/TASK-033.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
