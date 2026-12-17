# TASK-052: Pin the Node version (.nvmrc and engines) to what the dependencies require

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task CI-002 in `docs/audit/AUDIT_TASKS.md`. Batch 10. Start it with `/handoff Implement docs/audit/specs/TASK-052.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/pin-node-version`
- Base: `master`

## Context

Audit task CI-002 (P3, Inconsistencies). The README says Node 18+, CI uses the latest LTS, and the dependencies need Node 22 or at least 20.19.
Why it matters: A contributor on Node 18 gets install and build errors, and the deployed runtime of the API functions is not tied to what CI tests.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section CI-002.

## Files you may touch

- `.nvmrc`
- `teno-web/package.json`
- `teno-extension/package.json`
- `.github/workflows/ci.yml`
- `README.md`

## Steps

1. Create .nvmrc containing 22.
2. Add "engines": { "node": ">=22" } to teno-web/package.json and teno-extension/package.json after the "license" line.
3. In ci.yml replace node-version: lts/* with node-version-file: .nvmrc.
4. In README.md change "Node.js 18 or higher" to "Node.js 22 or higher".
5. Run the acceptance checks.
6. Commit to the task branch with the message "chore(agents): pin Node 22".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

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

Write `.agents/handoff/TASK-052.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
