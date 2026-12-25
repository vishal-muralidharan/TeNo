# TeNo

Dual-theme productivity command center and browser extension for managing links, reading carts, reminders, and an AI prompt vault.

![TeNo Logo](teno-web/public/dollar-white.svg)

## Features

- 📑 **Multi-tab command center:** organize bookmarks, reading carts, reminders, timers, and prompt templates in one interface.
- 🎨 **Dual-theme design engine:** switch between high-contrast Minimalist and modern visual styles with zero layout shift.
- ⌨️ **Keyboard input:** a built-in terminal for running commands, plus keyboard handling in dialogs and forms.
- 🤖 **Version-controlled prompt vault:** save, edit, version, and search AI prompt templates with custom tags.
- 🔄 **Real-time cloud synchronization:** keep links, carts, and prompts synced across the web app and Chrome extension.
- 🛡️ **DPDP and GDPR data sovereign:** download full JSON data exports, import them (or browser bookmarks) again, and request permanent account deletion.

## Tech Stack

- **Frontend Web App:** React 19, Vite, custom dual-theme styling
- **Browser Extension:** Vite-built popup app (Manifest V3)
- **Backend and Cloud:** Firebase Authentication, Cloud Firestore
- **Testing:** Vitest, React Testing Library, JSDOM
- **Hosting:** Vercel

## Getting Started

### Prerequisites

- Node.js 24
- npm
- Firebase project with Firestore and Authentication

### Install

```bash
cd teno-web && npm ci
cd ../teno-extension && npm ci
```

### Environment Variables

Configure your credentials by copying `.env.example` in each directory:

In `teno-web/.env.local`:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`
- `FIREBASE_SERVICE_ACCOUNT`

In `teno-extension/.env`:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`

Never commit secrets or `.env` files to git.

### Run

To start the web application:

```bash
cd teno-web
npm run dev
```

Open `http://localhost:5173` in your browser.

To build the browser extension in watch mode:

```bash
cd teno-extension
npm run dev
```

To use it in Chrome (version 127 or later):

1. Run `npm run build` in `teno-extension`.
2. Open `chrome://extensions/` and turn on Developer mode.
3. Choose "Load unpacked" and pick the `teno-extension/dist` folder.

If the Firebase API key only accepts certain websites, also allow `chrome-extension://<the extension's ID>`.

## Scripts

In `teno-web`:

- `npm run dev`: start the Vite development server.
- `npm run test`: run the Vitest test suite.
- `npm run test:coverage`: run the Vitest suite with coverage (checked in CI).
- `npm run test:rules`: run the Firestore rules tests (needs Java 21).
- `npm run lint`: run ESLint code analysis.
- `npm run build`: compile the production web client.
- `npm run preview`: preview the production build locally.

In `teno-extension`:

- `npm run dev`: run Vite in watch mode for the extension.
- `npm run lint`: run ESLint code analysis.
- `npm run build`: build the production extension bundle.
- `npm run test`: run the Vitest test suite.
- `npm run preview`: preview the extension build locally.

## Tests

Run the test suite:

```bash
cd teno-web
npm run test
```

The web suite covers the prompt vault, links and cart actions, the dual-theme switching, and the timer. Coverage is checked in CI with `npm run test:coverage`. The Firestore rules tests run with `npm run test:rules`, which needs Java 21; the Firebase CLI is a dev dependency installed by `npm ci`. The extension has its own suite, run with `npm run test` in `teno-extension`.

## Project Structure

```text
TeNo/
├── docs/            # Architecture and theme specifications
├── teno-extension/  # Vite-built popup app (Chrome extension)
│   ├── src/         # Popup app source (src/lib links to teno-web/src/lib)
│   ├── public/      # manifest.json, background script and icons
│   └── package.json # Extension dependencies and scripts
├── teno-web/        # Web dashboard application
│   ├── api/         # Vercel serverless function endpoints
│   ├── src/         # Components, pages, context, and styles
│   ├── tests/       # Vitest suites and mocks
│   └── package.json # Web dependencies and scripts
└── README.md        # Project documentation
```

## Deployment

The web application deploys to Vercel.

- Build command: `npm run build` in `teno-web`
- Output directory: `teno-web/dist`
- Serverless API routes: hosted in `teno-web/api/`
- Extension build: packaged from `teno-extension/dist` for distribution

The serverless API endpoints are documented in [docs/api.md](docs/api.md).

## Feature flags

Every feature can be switched on or off for everyone, without a deploy. The web app and the extension both follow the flags.

- **Change a flag:** open `/admin/login` and sign in with an admin account. This sign in is separate from TeNo and ends when the tab closes.
- **Add a flag:** add 1 entry to `teno-web/src/utils/featureFlags.js`, then check it with `isEnabled('yourKey')` where the feature is shown. The admin page lists it by itself. A test fails when a flag is never checked.
- **Defaults:** when a flag was never saved, or Firestore cannot be reached, the default in that file counts.
- **What stays:** a flag hides a feature and keeps its data. Sign in, sign out, the legal pages, data export and account deletion have no flag.

The flags are saved in `system_config/feature_flags`. Deploy the rules when they change: `cd teno-web && npx firebase deploy --config ../firebase.json --only firestore:rules`.

To try flags without changing them for real people, start the emulators with a project id that starts with `demo-`, and run `npm run dev` with `VITE_USE_EMULATORS=true` and the same `VITE_FIREBASE_PROJECT_ID`.

## Admin claim

The admin page and the Firestore rules both check the `admin` custom claim. It is not set automatically. Grant it with the script in `teno-web/scripts/set-admin-claim.js`.

Check the uid first with a dry run. It changes nothing and needs no credentials:

```bash
cd teno-web && node scripts/set-admin-claim.js UID --dry-run
```

Then grant the claim. Replace `serviceAccount.json` with the path to your Firebase service account key:

```bash
cd teno-web && FIREBASE_SERVICE_ACCOUNT="$(cat serviceAccount.json)" node scripts/set-admin-claim.js UID
```

Never commit the service account key file. Keep it out of the repo.

The claim takes effect at the next sign in at `/admin/login`.

## Author and License

Created by Vishal Muralidharan
Distributed under the MIT License.
