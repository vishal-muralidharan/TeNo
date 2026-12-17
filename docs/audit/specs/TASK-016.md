# TASK-016: Ignore service account files and the migration credentials folder

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-009 in `docs/audit/AUDIT_TASKS.md`. Batch 3. Start it with `/handoff Implement docs/audit/specs/TASK-016.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/ignore-service-accounts`
- Base: `master`

## Context

Audit task SEC-009 (P2, Security). The migration script and the rollout plan tell the operator to place a Firebase service account key at scripts/migration/service-account.json, but .gitignore has no pattern for it (only .claude/settings.json denies reads of it).
Why it matters: One git add -A after running the migration would commit a key that grants full admin access to the production Firestore and Auth.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-009.

## Files you may touch

- `.gitignore`

## Steps

1. Append a "# Credentials" section to .gitignore with the lines: service-account*.json, *-adminsdk-*.json, serviceAccount*.json, scripts/migration/, *.pem.
2. Run the acceptance checks.
3. Commit to the task branch with the message "chore(agents): ignore service account key files".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/config/gitignore.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/config/gitignore.test.js`:
  - git check-ignore matches scripts/migration/service-account.json, a file named x-adminsdk-1.json and key.pem
  - .env.example is still not ignored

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

Write `.agents/handoff/TASK-016.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
