# TASK-011: Fix the high-severity npm audit findings in both apps

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DEP-001 in `docs/audit/AUDIT_TASKS.md`. Batch 2. Start it with `/handoff Implement docs/audit/specs/TASK-011.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/audit-fix-deps`
- Base: `master`

## Context

Audit task DEP-001 (P1, Dependencies and Supply Chain). npm audit fails in both apps with high-severity advisories that npm says are fixed by updating firebase (and firebase-admin for the server functions).
Why it matters: The serverless API runs firebase-admin on Node, which pulls the vulnerable grpc and google-gax chain.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DEP-001.

## Files you may touch

- `teno-web/package.json`
- `teno-web/package-lock.json`
- `teno-extension/package.json`
- `teno-extension/package-lock.json`

## Steps

1. In teno-web run npm install firebase@13.5.1 firebase-admin@14.7.0.
2. In teno-extension run npm install firebase@13.5.1.
3. In both folders run npm audit fix (without --force) and then npm audit. Record the remaining findings in the report.
4. Run the acceptance checks.
5. Commit to the task branch with the message "chore(web): update firebase packages to clear npm audit".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`
- `cd teno-web && npm audit --audit-level=high`
- `cd teno-extension && npm audit --audit-level=high`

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

Write `.agents/handoff/TASK-011.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
