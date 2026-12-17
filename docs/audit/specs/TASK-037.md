# TASK-037: Fail early with a clear message when the Firebase client config is missing

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task CFG-001 in `docs/audit/AUDIT_TASKS.md`. Batch 7. Start it with `/handoff Implement docs/audit/specs/TASK-037.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/firebase-config-check`
- Base: `master`

## Context

Audit task CFG-001 (P2, Configuration). firebase.js initialises the app from import.meta.env values with no check.
Why it matters: A new contributor or a misconfigured preview deploy gets an obscure error.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section CFG-001.

## Files you may touch

- `teno-web/src/lib/firebaseConfig.js`
- `teno-web/src/firebase.js`
- `teno-extension/src/firebase.js`

## Steps

1. Create teno-web/src/lib/firebaseConfig.js exporting requireFirebaseConfig(env) which returns the config object from the env keys and throws Error("Missing Firebase config: " + names.join(", ")) when any of VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID or VITE_FIREBASE_APP_ID is empty.
2. In teno-web/src/firebase.js build firebaseConfig with requireFirebaseConfig(import.meta.env).
3. Make the same change in teno-extension/src/firebase.js importing from ./lib/firebaseConfig.
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(web): check the Firebase config at start up".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/firebaseConfig.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/firebaseConfig.test.js`:
  - missing api key names VITE_FIREBASE_API_KEY in the error
  - all four required values present returns the config
  - the error never contains a value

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

Write `.agents/handoff/TASK-037.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
