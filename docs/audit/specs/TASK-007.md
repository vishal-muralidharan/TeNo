# TASK-007: Make the new_db_schema flag reachable and read it from the same place in web and extension

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-001 in `docs/audit/AUDIT_TASKS.md`. Batch 1. Start it with `/handoff Implement docs/audit/specs/TASK-007.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/new-db-schema-flag`
- Base: `master`

## Context

Audit task BUG-001 (P1, Correctness and Bugs). FeatureFlagContext copies only keys that exist in DEFAULT_FEATURE_FLAGS, and new_db_schema is not one of them.
Why it matters: The documented switch does not work on the web.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-001.

## Files you may touch

- `teno-web/src/utils/featureFlags.js`
- `teno-extension/src/App.jsx`

## Steps

1. In teno-web/src/utils/featureFlags.js add a line new_db_schema: false to DEFAULT_FEATURE_FLAGS under a comment "Data layer".
2. In teno-extension/src/App.jsx remove the flagsRef onSnapshot listener on users/{uid}/settings/flags (and its unsubscribe).
3. In teno-extension/src/App.jsx add a useEffect that subscribes to doc(db, "system_config", "feature_flags"), and on each snapshot sets flags to { new_db_schema: snapshot.data()?.new_db_schema === true }. Return the unsubscribe function. Keep the settings/ui listener.
4. Keep isNewSchema computed as flags.new_db_schema === true.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(context): make the new_db_schema flag effective and shared".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/context/FeatureFlagContext.newschema.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

## Test cases

Test cases for `teno-web/tests/context/FeatureFlagContext.newschema.test.jsx`:
  - a remote new_db_schema true is merged into flags
  - with no remote document flags.new_db_schema is false
  - a non-boolean remote new_db_schema is ignored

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

Write `.agents/handoff/TASK-007.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
