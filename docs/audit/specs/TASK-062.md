# TASK-062: Respect reduced motion and make the single-key tab shortcut safe

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task UX-003 in `docs/audit/AUDIT_TASKS.md`. Batch 12. Start it with `/handoff Implement docs/audit/specs/TASK-062.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/shortcut-and-reduced-motion`
- Base: `master`

## Context

Audit task UX-003 (P3, Frontend, UX, and Accessibility). Pressing s anywhere outside INPUT and TEXTAREA switches the tab, including in selects, contenteditable areas and with Ctrl or Cmd held (Cmd+S).
Why it matters: Keyboard users and people with motion sensitivity cannot use or control the app comfortably.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section UX-003.

## Files you may touch

- `teno-web/src/pages/DashboardPage.jsx`
- `teno-web/src/index.css`

## Steps

1. In DashboardPage.jsx handleGlobalKeyDown return early when event.ctrlKey || event.metaKey || event.altKey, or when event.target.tagName is SELECT, or event.target.isContentEditable is true.
2. Append to index.css: @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; } }.
3. Run the acceptance checks.
4. Commit to the task branch with the message "fix(styles): respect reduced motion and ignore modified shortcuts".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/pages/DashboardPage.shortcut.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/pages/DashboardPage.shortcut.test.jsx`:
  - pressing s switches the tab
  - pressing Cmd+S does not
  - pressing s inside a select does not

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

Write `.agents/handoff/TASK-062.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
