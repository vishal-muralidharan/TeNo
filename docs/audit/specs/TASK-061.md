# TASK-061: Remove the dynamic imports of firebase.js that Vite reports as ineffective

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task CI-004 in `docs/audit/AUDIT_TASKS.md`. Batch 12. Start it with `/handoff Implement docs/audit/specs/TASK-061.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/static-firebase-imports`
- Base: `master`

## Context

Audit task CI-004 (P3, Build, CI/CD, and Deploy). Three components import firebase.js and firebase/firestore dynamically although both are already in the main bundle, so the dynamic import does nothing and the build warns.
Why it matters: Build noise hides real warnings, and the code is harder to read.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section CI-004.

## Files you may touch

- `teno-web/src/components/LinkStorer.jsx`
- `teno-web/src/components/PromptsTab.jsx`
- `teno-web/src/components/Reminders.jsx`

## Steps

1. In each of the three files add static imports: import { doc, getDoc } from "firebase/firestore" (merge with an existing firebase/firestore import if there is one) and import { db } from "../firebase".
2. Delete the two dynamic import lines and use doc and getDoc and db directly in the label provisioning code.
3. Run the acceptance checks and confirm the build output has no INEFFECTIVE_DYNAMIC_IMPORT line.
4. Commit to the task branch with the message "chore(web): import firebase statically in the label share code".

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

Write `.agents/handoff/TASK-061.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
