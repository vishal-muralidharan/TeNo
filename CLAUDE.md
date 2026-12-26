Read AGENTS.md first and follow it. If AGENTS.md does not exist yet, run the project-bootstrap skill at .agents/skills/project-bootstrap/SKILL.md.

# TeNo

Dual-theme productivity workspace (links, cart, reminders, timer, versioned AI-prompt vault) as a web dashboard and a Chrome extension popup.
Both apps share one Firebase project (Auth + Firestore). Web hosts on Vercel.

## Stack

- React 19, React Router 7, Vite 8, plain CSS (no CSS framework), ESLint 10
- Vitest 5 + React Testing Library + jsdom (the extension has two small suites in `teno-extension/tests`)
- Firebase 13 client SDK; `firebase-admin` in Vercel functions only
- npm, Node 24 (`.nvmrc`, which CI reads)

## Directory map

- `teno-web/src/` components, pages, `lib/db.js` (the `TeNoDatabase` data layer), `ThemeContext`, `FeatureFlagContext`, `utils/uiConfig.jsx` (per-theme labels)
- `teno-web/api/` Vercel functions: `joinLabel.js`, `removeMember.js`, `delete-account.js`, `health.js`; helpers in `_lib/`
- `teno-web/tests/` Vitest suites (`api`, `components`, `config`, `context`, `lib`, `pages`, `scripts`, `utils`), rules tests in `firebase/`, and `setup.js`
- `teno-web/sm/`, `teno-extension/sm/` typing-caret module
- `teno-extension/public/` the manifest, background script and icons
- `teno-extension/src/` popup app. `src/lib` is a symlink to `teno-web/src/lib`; `Timer`, `Terminal` and `ErrorBoundary` are imported from `teno-web/src/components`.
- `firestore.rules`, `firestore.indexes.json`, `firebase.json` Firestore config at the root
- `migrations/` one-off data scripts and rollout docs
- `docs/features/` feature docs; `docs/feature-plan.md` the feature plan and its status
- `.agents/` pipeline: project profile, skills, rules, handoff kit. `.claude/skills` links to `.agents/skills`.

## Commands

Run from the repo root. Both apps are separate npm projects with their own lockfile.

| Task | Command |
|---|---|
| Install | `cd teno-web && npm ci` and `cd teno-extension && npm ci` |
| Dev (web, port 5173) | `cd teno-web && npm run dev` |
| Dev (extension build, watch) | `cd teno-extension && npm run dev` |
| Test (web) | `cd teno-web && npm run test` |
| Test (web, with coverage) | `cd teno-web && npm run test:coverage` |
| Test (Firestore rules, needs Java) | `cd teno-web && npm run test:rules` |
| Test (extension) | `cd teno-extension && npm run test` |
| Lint (web) | `cd teno-web && npm run lint` |
| Lint (extension) | `cd teno-extension && npm run lint` |
| Build (web) | `cd teno-web && npm run build` |
| Build (extension) | `cd teno-extension && npm run build` |

CI (`.github/workflows/ci.yml`) runs lint, test and build for the extension, then lint, `test:coverage` and build for the web app. A second job runs the rules tests and a third scans for secrets and audits dependencies. Run the same before you push.
Env vars: copy `.env.example` in each app folder. Never read, print or commit real `.env` files.

## Conventions

- Commit format: `<type>(<scope>): <subject>`. Scopes: agents, web, extension, firebase, prompts, styles, context.
- Git: use a PR and merge with a merge commit, never squash or rebase.
- Components are PascalCase `.jsx`. Two-space indent, LF line endings (`.editorconfig`).
- Never use `sed` to edit files.
- No `console.log` or `console.debug`, no `eval`, no `innerHTML` or `dangerouslySetInnerHTML`, no `target="_blank"` without `rel`. Tests enforce these.
- Shared code goes in `teno-web/src/lib` so the extension reuses it through the symlink.
- Minimalist theme: zero border radius, text buttons, lowercase text. Modern theme gets the icons. Use `uiConfig` for per-theme text.
- Button, label and placeholder text is plain words in both themes and apps: no square brackets, no underscores (a test enforces this).
- Item actions (copy, edit, delete) use the same icons on every card and list, in both themes.
- Title and nickname fields take at most 20 characters (`TITLE_MAX` in `teno-web/src/lib/titles.js`).
- Inputs stay at 16px or more below 600px width. The extension popup never scrolls its outer shell.
- Tests live in `teno-web/tests`, named `*.test.js` or `*.test.jsx`.
- Before touching an area, read its skill from the table in `AGENTS.md` (for example build-ui, review-db-structure).

## Fragile areas

- Shared labels depend on denormalized `memberUids` arrays on the label and on every item in it. `api/joinLabel.js` keeps them in sync with the Admin SDK. Break this and members lose access.
- `firestore.rules` guards all data. Change it only with a matching test and a rollout check.
- The `new_db_schema` feature flag switches `getDb` between the old per-user paths (`users/{uid}/...`) and the root `labels`, `links` and `prompts` collections. Both paths must keep working.
- Never write `undefined` to Firestore. Saved prompt versions are never removed; only the current one can be rewritten ("update current").
- `teno-extension` bundles files from `teno-web` and lists `firebase`, `react`, `react-dom` and `lucide-react` in `resolve.dedupe`. Do not remove it, or Firebase and React load twice.
- `api/delete-account.js` deletes user data and the Auth user. Test changes with care.
- Coverage thresholds (lines 72, functions 65, branches 61, statements 69) apply to `npm run test:coverage`, which CI runs.
