# TASK-019: Show and write the invite link in the owner-only document (UI half of SEC-006)

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-012 in `docs/audit/AUDIT_TASKS.md`. Batch 4. Start it with `/handoff Implement docs/audit/specs/TASK-019.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/invite-link-owner-only`
- Base: `master`

## Context

Audit task SEC-012 (P1, Security). After SEC-006 the private document exists, but ShareModal still writes inviteToken on the label and shows the invite link to every member, viewers included.
Why it matters: The token stays readable by all members until the UI stops writing it to the label.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-012.

## Files you may touch

- `teno-web/src/components/ShareModal.jsx`

## Steps

1. In ShareModal.jsx load the token with dbApi.getInviteToken(label.id) in an effect that runs only when the viewer is the owner and the label is shared. Keep it in the existing inviteToken state.
2. In the enable and rotate handlers write the new token with dbApi.setInviteToken(label.id, token) and remove inviteToken from the dbApi.updateLabel payloads.
3. In the disable handler call dbApi.setInviteToken(label.id, null) and remove inviteToken from the updateLabel payload.
4. Render the invite link section only when isOwner is true.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): show the invite link to the owner only".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/ShareModal.invite.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/components/ShareModal.invite.test.jsx`:
  - a viewer or editor member does not see the invite link
  - the owner sees the link after getInviteToken resolves
  - enable calls setInviteToken and updateLabel without an inviteToken key
  - disable calls setInviteToken with null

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

Write `.agents/handoff/TASK-019.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
