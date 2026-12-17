# TASK-015: Run the Firestore rules tests in CI and declare firebase-tools as a dev dependency

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task CI-001 in `docs/audit/AUDIT_TASKS.md`. Batch 3. Start it with `/handoff Implement docs/audit/specs/TASK-015.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/ci-rules-tests`
- Base: `master`

## Context

Audit task CI-001 (P1, Build, CI/CD, and Deploy). The 83 rules tests are excluded from npm run test and need the firebase CLI and Java, which are neither declared nor installed in CI.
Why it matters: A rules change can break or open access and still pass CI.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section CI-001.

## Files you may touch

- `teno-web/package.json`
- `teno-web/package-lock.json`
- `.github/workflows/ci.yml`

## Steps

1. In teno-web run npm install --save-dev firebase-tools (this updates package.json and package-lock.json). Do not change any other dependency version.
2. In ci.yml add a second job rules next to check with runs-on ubuntu-latest, timeout-minutes 15, steps: actions/checkout@v7, actions/setup-node@v7 (node-version lts/*, cache npm with teno-web/package-lock.json), actions/setup-java@v5 (distribution temurin, java-version 21), npm ci in teno-web, then npm run test:rules in teno-web. Copy the permissions and concurrency blocks already in the file.
3. Run the acceptance checks.
4. Commit to the task branch with the message "chore(firebase): run the rules tests in CI".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run test:rules`
- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`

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

Write `.agents/handoff/TASK-015.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
