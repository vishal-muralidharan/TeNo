# TASK-048: Add a LICENSE file and make the license field consistent

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task LEGAL-004 in `docs/audit/AUDIT_TASKS.md`. Batch 9. Start it with `/handoff Implement docs/audit/specs/TASK-048.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/add-license`
- Base: `master`

## Context

Audit task LEGAL-004 (P2, Legal and Licensing). The README says MIT, both package.json files say ISC, and there is no LICENSE file.
Why it matters: Without a license text nobody can legally reuse the code, and the two statements conflict.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section LEGAL-004.

## Files you may touch

- `LICENSE`
- `teno-web/package.json`
- `teno-extension/package.json`

## Steps

1. Create LICENSE with the standard MIT license text, "Copyright (c) 2026 Vishal Muralidharan".
2. In teno-web/package.json and teno-extension/package.json change "license": "ISC" to "license": "MIT" and add "private": true after the version line.
3. Run the acceptance checks.
4. Commit to the task branch with the message "chore(agents): add the MIT license".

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

Write `.agents/handoff/TASK-048.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
