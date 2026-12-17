# TASK-043: Fix the data migration script: reuse of a committed batch, no idempotency, exit code 0 on failure

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DB-003 in `docs/audit/AUDIT_TASKS.md`. Batch 8. Start it with `/handoff Implement docs/audit/specs/TASK-043.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/migration-001-batches`
- Base: `master`

## Context

Audit task DB-003 (P2, Database). After batch.commit() at 499 documents the loop keeps adding to the same batch object, which Firestore rejects.
Why it matters: Rerunning the documented procedure duplicates data or stops half way while reporting success.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DB-003.

## Files you may touch

- `migrations/data/001_migrate_to_unified_schema.js`

## Steps

1. Change const batch to let batch. After each await batch.commit() set batch = db.batch() and, for the first batch of a user, re-add the label set operation only when it was not committed yet.
2. Before creating a label for a user, query db.collection("labels").where("ownerId", "==", uid).where("isDefaultMigrationLabel", "==", true).limit(1); when found, log and continue to the next user.
3. Add type: "links" to labelData.
4. Read const DRY_RUN = process.argv.includes("--dry-run"); when true replace each batch.commit() with a log line and skip it.
5. In the catch of migrateData set process.exitCode = 1. Replace migrateData().then(() => process.exit(0)) with migrateData().finally(() => process.exit(process.exitCode || 0)).
6. Do not execute the script. Run only the acceptance checks.
7. Commit to the task branch with the message "fix(firebase): make the 001 migration safe to rerun".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `node --check migrations/data/001_migrate_to_unified_schema.js`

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

Write `.agents/handoff/TASK-043.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
