# TASK-066: Fix the migration documents: paths, branch name and hosting

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DOC-002 in `docs/audit/AUDIT_TASKS.md`. Batch 13. Start it with `/handoff Implement docs/audit/specs/TASK-066.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `docs/migration-docs-accuracy`
- Base: `master`

## Context

Audit task DOC-002 (P3, Documentation). The collaboration guide names a script path that does not exist, the rollout plan says main and Firebase Hosting while the repo uses master and Vercel, and both describe the migration as safe to rerun (see DB-003).
Why it matters: An operator following the guide runs commands that fail or deploy to the wrong place.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DOC-002.

## Files you may touch

- `migrations/docs/COLLAB_MIGRATION.md`
- `migrations/docs/ROLLOUT_PLAN.md`

## Steps

1. In COLLAB_MIGRATION.md change the script path in the comment to migrations/data/002_add_label_type.js and add a sentence that the script is not yet in the repository and must be created from the shown snippet.
2. In ROLLOUT_PLAN.md replace "main" with "master" and the hosting deploy block with "Vercel deploys the teno-web folder on push to master".
3. Add a line to the migration step: run with --dry-run first.
4. Run the acceptance checks.
5. Commit to the task branch with the message "docs(firebase): correct the migration guides".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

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

Write `.agents/handoff/TASK-066.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
