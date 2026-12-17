Read AGENTS.md first and follow it. If AGENTS.md does not exist yet, run the project-bootstrap skill at .agents/skills/project-bootstrap/SKILL.md.

# TeNo

Dual-theme productivity workspace (links, cart, reminders, timer, versioned AI-prompt vault) as a web dashboard and a Chrome extension popup.
Both apps share one Firebase project (Auth + Firestore). Web hosts on Vercel.

## Stack

- React 19, React Router 7, Vite 8, plain CSS (no CSS framework), ESLint 10
- Vitest 5 + React Testing Library + jsdom (web only; the extension has no tests)
- Firebase 13 client SDK; `firebase-admin` in Vercel functions only
- npm, Node: CI uses the latest LTS, so use that (the README says 18+)

## Directory map

- `teno-web/src/` components, pages, `lib/db.js` (the `TeNoDatabase` data layer), `ThemeContext`, `FeatureFlagContext`, `utils/uiConfig.jsx` (per-theme labels)
- `teno-web/api/` Vercel functions: `joinLabel.js`, `delete-account.js`
- `teno-web/tests/` Vitest suites (`api`, `components`, `context`, `lib`, `utils`) and `setup.js`
- `teno-web/sm/`, `teno-extension/sm/` typing-caret module
- `teno-extension/src/` popup app. `src/lib` is a symlink to `teno-web/src/lib`.
- `firestore.rules`, `firestore.indexes.json`, `firebase.json` Firestore config at the root
- `migrations/` one-off data scripts and rollout docs
- `docs/features/` feature docs (some are stale, see Fragile areas)
- `.agents/` pipeline: project profile, skills, rules, handoff kit. `.claude/skills` links to `.agents/skills`.

## Commands

Run from the repo root. Both apps are separate npm projects with their own lockfile.

| Task | Command |
|---|---|
| Install | `cd teno-web && npm ci` and `cd teno-extension && npm ci` |
| Dev (web, port 5173) | `cd teno-web && npm run dev` |
| Dev (extension build, watch) | `cd teno-extension && npm run dev` |
| Test (web) | `cd teno-web && npm run test` |
| Lint (web) | `cd teno-web && npm run lint` |
| Lint (extension) | `cd teno-extension && npm run lint` |
| Build (web) | `cd teno-web && npm run build` |
| Build (extension) | `cd teno-extension && npm run build` |

CI (`.github/workflows/ci.yml`) runs lint and build for the extension, then lint, test and build for the web app. Run the same before you push.
Env vars: copy `.env.example` in each app folder. Never read, print or commit real `.env` files.

## Conventions

- Commit format: `<type>(<scope>): <subject>`. Scopes: agents, web, extension, firebase, prompts, styles, context.
- Git: use a PR and merge with a merge commit, never squash or rebase.
- Components are PascalCase `.jsx`. Two-space indent, LF line endings (`.editorconfig`).
- Never use `sed` to edit files.
- No `console.log` or `console.debug`, no `eval`, no `innerHTML` or `dangerouslySetInnerHTML`, no `target="_blank"` without `rel`. Tests enforce these.
- Shared code goes in `teno-web/src/lib` so the extension reuses it through the symlink.
- Minimalist theme: zero border radius, bracketed text buttons, lowercase text, no graphical icons. Modern theme gets the icons. Use `uiConfig` for per-theme text.
- Inputs stay at 16px or more below 600px width. The extension popup never scrolls its outer shell.
- Tests live in `teno-web/tests`, named `*.test.js` or `*.test.jsx`.
- Before touching an area, read its skill from the table in `AGENTS.md` (for example build-ui, review-db-structure).

## Fragile areas

- Shared labels depend on denormalized `memberUids` arrays on the label and on every item in it. `api/joinLabel.js` keeps them in sync with the Admin SDK. Break this and members lose access.
- `firestore.rules` guards all data. Change it only with a matching test and a rollout check.
- The `new_db_schema` feature flag switches `getDb` between the old per-user paths (`users/{uid}/...`) and the root `labels`, `links` and `prompts` collections. Both paths must keep working.
- Never write `undefined` to Firestore. Prompt versions are immutable once saved.
- `teno-extension` bundles the web `lib` through a symlink and sets `resolve.dedupe: ['firebase']`. Do not remove it, or Firebase loads twice.
- `api/delete-account.js` deletes user data and the Auth user. Test changes with care.
- Docs drift: `docs/features/*` names files that do not exist (`api/deleteAccount.js`, `base.css`, `LinkList`, `CartList`), and the README mentions an extension `manifest.json` that is not in the repo. Trust the code.
- Coverage thresholds are 100%, but only apply when you run `npm run test:coverage`.
