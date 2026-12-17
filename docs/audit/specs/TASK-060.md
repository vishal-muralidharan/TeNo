# TASK-060: Apply the patch and minor updates reported by npm outdated

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DEP-002 in `docs/audit/AUDIT_TASKS.md`. Batch 12. Start it with `/handoff Implement docs/audit/specs/TASK-060.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/update-dependencies`
- Base: `master`

## Context

Audit task DEP-002 (P3, Dependencies and Supply Chain). Both apps are one to several minor versions behind.
Why it matters: Low risk now; it grows as updates pile up between monthly Dependabot runs.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DEP-002.

## Files you may touch

- `teno-web/package.json`
- `teno-web/package-lock.json`
- `teno-extension/package.json`
- `teno-extension/package-lock.json`

## Steps

1. In teno-web run npm update. In teno-extension run npm update.
2. Set the ranges of react, react-dom, lucide-react, vite, @vitejs/plugin-react, eslint and globals to the same value in both package.json files (the higher one) and run npm install in both folders.
3. Run the acceptance checks.
4. Commit to the task branch with the message "chore(web): update patch and minor dependencies".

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

Write `.agents/handoff/TASK-060.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
