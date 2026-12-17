# TASK-035: Stop re-rendering the whole app 25 times a second while the timer runs

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task PERF-001 in `docs/audit/AUDIT_TASKS.md`. Batch 7. Start it with `/handoff Implement docs/audit/specs/TASK-035.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `perf/timer-tick-rate`
- Base: `master`

## Context

Audit task PERF-001 (P2, Performance). While a timer runs, App sets timerDisplayMs every 40 ms, which re-renders App and every child, and builds a new timerApi object each time.
Why it matters: Continuous CPU and battery use while a timer runs in the background tab or while the user works in other tabs.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section PERF-001.

## Files you may touch

- `teno-web/src/App.jsx`

## Steps

1. In App.jsx compute const tabIds = ["links","cart","reminders","prompts","timer"].filter((id) => isEnabled(id)); const timerTabIndex = tabIds.indexOf("timer"); const needsFastTick = terminalVisible || activeTab === timerTabIndex.
2. In the timer effect use const tickMs = needsFastTick ? 40 : 1000; and setInterval(updateTimer, tickMs); add needsFastTick to the dependency array.
3. Wrap the timerApi object literal passed to DashboardPage in React.useMemo with its own values as dependencies.
4. Run the acceptance checks.
5. Commit to the task branch with the message "perf(web): slow the timer tick when it is not visible".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/App.timerTick.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/App.timerTick.test.jsx`:
  - with a running timer on the links tab the interval delay is 1000
  - with the timer tab active the delay is 40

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

Write `.agents/handoff/TASK-035.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
