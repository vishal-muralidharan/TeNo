# TASK-023: Do not send labelId and memberUids when updating an existing prompt

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-010 in `docs/audit/AUDIT_TASKS.md`. Batch 4. Start it with `/handoff Implement docs/audit/specs/TASK-023.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/prompt-update-payload`
- Base: `master`

## Context

Audit task BUG-010 (P2, Correctness and Bugs). handleSavePrompt builds one payload for create and update.
Why it matters: Saving fails with a generic "Failed to save prompt" toast for prompts that were moved to or edited under another label.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-010.

## Files you may touch

- `teno-web/src/components/PromptsTab.jsx`

## Steps

1. In handleSavePrompt remove the spread line that adds labelId and memberUids from the payload object literal.
2. In the else branch (no data.id) call dbApi.addPrompt({ ...payload, ...(parentLabel ? { labelId: parentLabel.id, memberUids: parentLabel.memberUids || [user.uid] } : {}) }).
3. Run the acceptance checks.
4. Commit to the task branch with the message "fix(prompts): do not resend label membership on prompt updates".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/PromptsTab.payload.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/components/PromptsTab.payload.test.jsx`:
  - editing a prompt calls updatePrompt without labelId or memberUids
  - creating under a shared label calls addPrompt with labelId and memberUids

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

Write `.agents/handoff/TASK-023.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
