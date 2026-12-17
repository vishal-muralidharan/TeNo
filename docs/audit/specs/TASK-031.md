# TASK-031: Make the coverage gate real: set achievable thresholds and run them in CI

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task TEST-001 in `docs/audit/AUDIT_TASKS.md`. Batch 6. Start it with `/handoff Implement docs/audit/specs/TASK-031.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/coverage-gate`
- Base: `master`

## Context

Audit task TEST-001 (P2, Testing). The config demands 100% coverage but the real number is about 41% and CI runs plain npm run test, so the gate is never evaluated.
Why it matters: Nothing stops coverage from falling, and the 100% figure tells contributors the code is covered.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section TEST-001.

## Files you may touch

- `teno-web/vite.config.js`
- `.github/workflows/ci.yml`
- `teno-web/.gitignore`

## Steps

1. In vite.config.js set thresholds to lines: 41, functions: 38, branches: 33, statements: 39.
2. In ci.yml change the "Test (teno-web)" step command to npm run test:coverage.
3. Append the line coverage to teno-web/.gitignore.
4. Run the acceptance checks.
5. Commit to the task branch with the message "chore(web): set realistic coverage thresholds and enforce them".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-web && npm run test:coverage`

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

Write `.agents/handoff/TASK-031.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
