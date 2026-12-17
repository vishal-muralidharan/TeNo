# TASK-059: Remove the fixed 2 second minimum loading screen

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task PERF-002 in `docs/audit/AUDIT_TASKS.md`. Batch 12. Start it with `/handoff Implement docs/audit/specs/TASK-059.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `perf/shorter-loading-screen`
- Base: `master`

## Context

Audit task PERF-002 (P3, Performance). App keeps the loading screen for at least 2000 ms on every load, and switching the style mode shows it again for 1800 ms, whether or not the data is ready.
Why it matters: About two seconds are added to every cold start for people who open the dashboard many times a day.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section PERF-002.

## Files you may touch

- `teno-web/src/lib/timing.js`
- `teno-web/src/App.jsx`
- `teno-web/src/ThemeContext.jsx`

## Steps

1. Create teno-web/src/lib/timing.js exporting MIN_LOAD_MS = 300 and STYLE_CHANGE_MS = 400.
2. In App.jsx replace 2000 with MIN_LOAD_MS and update the comment.
3. In ThemeContext.jsx replace 1800 with STYLE_CHANGE_MS.
4. Run the acceptance checks. If a test asserts the old durations, stop (it is a protected test).
5. Commit to the task branch with the message "perf(web): shorten the minimum loading time".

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

Write `.agents/handoff/TASK-059.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
