# TASK-058: Add a smoke test for the extension so its build and shared lib are exercised

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task TEST-003 in `docs/audit/AUDIT_TASKS.md`. Batch 11. Start it with `/handoff Implement docs/audit/specs/TASK-058.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `test/extension-smoke`
- Base: `master`

## Context

Audit task TEST-003 (P3, Testing). The extension has its own App, LinkStorer, Reminders, Prompts, Terminal and settings code with 3200 lines and no test at all; it only passes lint and a build in CI.
Why it matters: Extension regressions (BUG-006, BUG-007, BUG-009) are found by hand.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section TEST-003.

## Files you may touch

- `teno-extension/package.json`
- `teno-extension/package-lock.json`
- `teno-extension/vitest.config.js`
- `teno-extension/tests/smoke.test.jsx`
- `.github/workflows/ci.yml`

## Steps

1. In teno-extension run npm install --save-dev vitest jsdom @testing-library/react @testing-library/jest-dom.
2. Add "test": "vitest run" to the scripts in teno-extension/package.json.
3. Create teno-extension/vitest.config.js with test.environment jsdom and test.include tests/**/*.test.jsx, merged with the dedupe firebase setting from vite.config.js.
4. Create teno-extension/tests/smoke.test.jsx that mocks ../src/firebase and firebase/auth (onAuthStateChanged calls back with null), renders App and expects the login form to be present.
5. In ci.yml add a step "Test (teno-extension)" running npm run test after the extension lint.
6. Run the acceptance checks.
7. Commit to the task branch with the message "test(extension): add a smoke test".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`
- `cd teno-extension && npm run test`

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

Write `.agents/handoff/TASK-058.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
