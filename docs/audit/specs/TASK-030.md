# TASK-030: Delete the unmounted shared-label components and the dead status branches

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task ARCH-001 in `docs/audit/AUDIT_TASKS.md`. Batch 6. Start it with `/handoff Implement docs/audit/specs/TASK-030.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/remove-dead-shared-components`
- Base: `master`

## Context

Audit task ARCH-001 (P2, Architecture and Maintainability). SharedLabelsTab, SharedLabelGroup, MembersModal and GenerateInvite (about 940 lines) are not reachable from any route.
Why it matters: Dead code with live-looking security flows (the same SEC-001 mistake exists in it) misleads maintainers and audits and keeps old invite generation code around.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section ARCH-001.

## Files you may touch

- `teno-web/src/components/SharedLabelsTab.jsx`
- `teno-web/src/components/SharedLabelGroup.jsx`
- `teno-web/src/components/MembersModal.jsx`
- `teno-web/src/components/GenerateInvite.jsx`
- `teno-web/src/pages/JoinSharedLabelPage.jsx`

## Steps

1. Delete teno-web/src/components/SharedLabelsTab.jsx, SharedLabelGroup.jsx, MembersModal.jsx and GenerateInvite.jsx with git rm.
2. In JoinSharedLabelPage.jsx delete the block that renders the "Return to Dashboard" button when status equals "Access requested. Waiting for owner approval." and the status.includes("requested") test in the paragraph colour expression.
3. Run git grep for the four component names in teno-web/src and teno-web/tests; the result must be empty.
4. Run the acceptance checks.
5. Commit to the task branch with the message "chore(web): remove unmounted shared label components".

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

Write `.agents/handoff/TASK-030.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
