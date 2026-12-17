# TASK-040: Label the login and sign-up fields and add autocomplete attributes

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task UX-001 in `docs/audit/AUDIT_TASKS.md`. Batch 8. Start it with `/handoff Implement docs/audit/specs/TASK-040.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/login-form-a11y`
- Base: `master`

## Context

Audit task UX-001 (P2, Frontend, UX, and Accessibility). The five inputs on the login page have only placeholders: no label, aria-label or autocomplete attribute.
Why it matters: Screen readers announce unnamed fields, and password managers do not fill or offer to save reliably.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section UX-001.

## Files you may touch

- `teno-web/src/pages/LoginPage.jsx`

## Steps

1. For each input in LoginPage.jsx add aria-label equal to its placeholder text (lowercase to match the theme copy).
2. Add autoComplete: name for the name input, email for the email input, current-password for the sign-in password, new-password for the register password and confirm password.
3. Change the status text after a reset email to "check your spam folder for the password reset link." without a time claim.
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(web): label the login form fields".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/pages/LoginPage.a11y.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/pages/LoginPage.a11y.test.jsx`:
  - every textbox is found by getByRole with a name
  - password inputs carry the right autocomplete values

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

Write `.agents/handoff/TASK-040.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
