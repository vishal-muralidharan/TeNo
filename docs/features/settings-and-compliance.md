# Settings & Compliance

TeNo respects user privacy and complies with modern data protection regulations (such as GDPR and DPDP) through data export and account deletion workflows.

## DPDP/GDPR Compliance: Data Export
Users have the right to access the data they have stored in TeNo.
- **Where it lives**: The Settings page links to the DPDP page at `/dpdp`, implemented in `teno-web/src/pages/DPDPPage.jsx`. The "Download My Data (JSON)" button starts the export.
- **Technical Implementation**:
  - `exportUserData()` in `teno-web/src/api/user.js` reads the user's profile, private collections and shared data, and assembles them into a single JSON object. A failed read of one collection is recorded in an `errors` array in the file.
  - A client-side Blob is generated, and a dynamic `<a>` tag downloads it as `teno-data-export-DATE.json`, where DATE is the current date in `YYYY-MM-DD` form.
  - The export runs in the browser and calls no API endpoint.

## Import
- **Where it lives**: the Import card in Settings (`teno-web/src/components/ImportSection.jsx`). It reads a browser bookmarks file or a TeNo export, up to 5 MB.
- **How it works**:
  - `readImport()` in `teno-web/src/lib/importData.js` keeps known fields only, accepts http and https links only, and shortens text to the limits in `firestore.rules`.
  - `planImport()` compares the file with the saved data on the server. The preview shows new, duplicate and skipped counts before anything is saved. Links count as duplicates by address (`lib/urlKey.js`), reminders by text, label, due time and whether they are done, prompts by title and content.
  - `importItems()` in `lib/db.js` saves in batches of 450. Shared items in an export are read too. Everything is saved as private; shared labels and their members are not restored.

## Server-Side Account Deletion
To ensure data is fully scrubbed from the system upon request, account deletion is handled via a secure backend process.
- **Where it lives**: The "Delete Account" section of `teno-web/src/pages/SettingsPage.jsx`. The user types `DELETE` and enters their password. The button stays disabled until both are filled in.
- **Technical Implementation**:
  1. `deleteUserAccount(password)` in `teno-web/src/api/user.js` reauthenticates the user with their password, gets a fresh ID token, and posts it as a Bearer token to `/api/delete-account`.
  2. `teno-web/api/delete-account.js` accepts only `POST`. It verifies the ID token with the Firebase Admin SDK, with revocation checked. It also requires a recent sign-in: the token's `auth_time` must be no more than 300 seconds old. Otherwise it returns `401` with `recent-login-required`.
  3. The function deletes the user's data with `deleteUserData` in `teno-web/api/_lib/deleteUserData.js`, then deletes the Auth user.
  4. On success the client signs the user out and redirects to the login page.
- *Security Note*: The serverless function performs destructive Admin SDK operations, so it checks the token and the recent sign-in before it deletes anything.
