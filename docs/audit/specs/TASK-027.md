# TASK-027: Add an error boundary so a render error does not blank the whole app

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task ERR-001 in `docs/audit/AUDIT_TASKS.md`. Batch 5. Start it with `/handoff Implement docs/audit/specs/TASK-027.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `feat/error-boundary`
- Base: `master`

## Context

Audit task ERR-001 (P2, Error Handling and Resilience). There is no error boundary.
Why it matters: One bad document (for example a null where a string is expected) shows a blank page to the user, in the popup as well.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section ERR-001.

## Files you may touch

- `teno-web/src/components/ErrorBoundary.jsx`
- `teno-web/src/main.jsx`
- `teno-extension/src/main.jsx`

## Steps

1. Create ErrorBoundary.jsx as a class component with state hasError, getDerivedStateFromError, and componentDidCatch that calls console.error("render error", error). The fallback is a div with role alert, the text "something went wrong." and a button "reload" that calls window.location.reload(). Do not use icons.
2. In teno-web/src/main.jsx wrap <App /> in <ErrorBoundary> inside FeatureFlagProvider.
3. In teno-extension/src/main.jsx import ErrorBoundary from "../../teno-web/src/components/ErrorBoundary.jsx" and wrap <App />.
4. Run the acceptance checks.
5. Commit to the task branch with the message "feat(web): add an error boundary".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/ErrorBoundary.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

## Test cases

Test cases for `teno-web/tests/components/ErrorBoundary.test.jsx`:
  - renders children when nothing throws
  - renders the fallback with a reload button when a child throws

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

Write `.agents/handoff/TASK-027.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
