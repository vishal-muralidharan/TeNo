# TASK-024: Collect real terms consent at sign-up instead of writing agreed_to_terms true

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task LEGAL-001 in `docs/audit/AUDIT_TASKS.md`. Batch 5. Start it with `/handoff Implement docs/audit/specs/TASK-024.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/signup-terms-consent`
- Base: `master`

## Context

Audit task LEGAL-001 (P1, Legal and Licensing). Registration stores agreed_to_terms: true without showing the terms or asking the user.
Why it matters: Consent records for every account created through sign-up are invalid, which weakens the DPDP and GDPR position, and the user never sees the terms before the account exists.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section LEGAL-001.

## Files you may touch

- `teno-web/src/lib/legal.js`
- `teno-web/src/pages/LoginPage.jsx`
- `teno-web/src/api/user.js`
- `teno-web/src/components/TermsAgreementModal.jsx`

## Steps

1. Create teno-web/src/lib/legal.js exporting TERMS_VERSION = "2026-09-20" and termsConsentFields() that returns {agreed_to_terms: true, termsAcceptedAt: new Date().toISOString(), termsVersion: TERMS_VERSION}.
2. In LoginPage.jsx add state agreedToTerms (false). In the register view add a labeled checkbox with links to /terms, /terms-and-conditions and /privacy (anchors with rel noopener noreferrer). In handleEmailAuth, when isRegistering and not agreedToTerms, setAuthError("Please accept the terms to continue.") and return before any Firebase call.
3. In LoginPage.jsx replace agreed_to_terms: true in the setDoc call with ...termsConsentFields().
4. In user.js acceptTermsAndConditions and in TermsAgreementModal.handleAccept write ...termsConsentFields() instead of agreed_to_terms: true.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): require terms consent at sign-up".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/pages/LoginPage.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/pages/LoginPage.test.jsx`:
  - register is blocked and no Firebase call is made without the checkbox
  - register with the checkbox writes agreed_to_terms, termsAcceptedAt and termsVersion
  - the three legal links are present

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

Write `.agents/handoff/TASK-024.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
