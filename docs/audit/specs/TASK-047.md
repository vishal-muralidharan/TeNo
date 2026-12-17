# TASK-047: Make the privacy policy and DPDP page match what the app really collects and loads

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task LEGAL-003 in `docs/audit/AUDIT_TASKS.md`. Batch 9. Start it with `/handoff Implement docs/audit/specs/TASK-047.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `docs/privacy-policy-accuracy`
- Base: `master`

## Context

Audit task LEGAL-003 (P2, Legal and Licensing). The policy says nothing about browser storage of the profile (name, email, preferences are cached in localStorage), the Google Fonts requests, or the icon.horse request that sends every saved link domain to a third party.
Why it matters: Disclosures that do not match behaviour weaken the legal basis for processing and mislead users about who sees their data.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section LEGAL-003.

## Files you may touch

- `teno-web/src/pages/PrivacyPage.jsx`
- `teno-web/src/pages/DPDPPage.jsx`
- `teno-web/src/lib/legal.js`

## Steps

1. In lib/legal.js add export const POLICY_UPDATED = "2026-12-17".
2. In PrivacyPage.jsx use POLICY_UPDATED for the Last Updated line. Replace section 6 with text that says no cookies are set by TeNo, that the browser stores a copy of your profile and theme in localStorage, that Firebase Authentication keeps its own session in the browser, that fonts are loaded from Google Fonts, and that site icons are requested from icon.horse using the domain of each saved link.
3. In PrivacyPage.jsx section 1 add prompts, cart items, click counts and theme preferences, and a sentence that members of a shared label see your name and email.
4. In DPDPPage.jsx extend the Data We Process list with the same items and replace the Right to Correction line with: you can change your password in Settings; other profile fields can be corrected by contacting the grievance officer.
5. Run the acceptance checks.
6. Commit to the task branch with the message "docs(web): align the privacy policy and DPDP page with the app".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/pages/PrivacyPage.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/pages/PrivacyPage.test.jsx`:
  - the policy mentions localStorage, Google Fonts and icon.horse
  - the DPDP page lists prompts and cart items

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

Write `.agents/handoff/TASK-047.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
