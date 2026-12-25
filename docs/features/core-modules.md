# Core Modules

TeNo has five tabs: Links, Cart, Reminders, Prompts and Timer.

## Undo a delete

- After a link, cart item, label, reminder or prompt is deleted, a message offers to undo it for 8 seconds. A new delete replaces the previous undo. `Ctrl+Z` or `Cmd+Z` works too, outside text fields.
- `lib/undo.js` holds the one message, `<UndoMessage />` shows it in both apps, and the `restore...` methods in `lib/db.js` write the item back under its old id with every field.
- Only the owner can create an item again, so there is no undo for a prompt or link someone else owns. If the shared label is gone, or the user is no longer in it, the item returns as private.

## Search in Links, Cart and Reminders
- A search box filters the list as you type. Links and cart items match on nickname, URLs, label and description. Reminders match on text and label.
- `/` focuses the box, `Esc` clears it, and `Enter` leaves it. The keys `1` to `9` then open the results in the order shown.
- Reordering is off while a search is active. Renaming or deleting a label still applies to all its items, also the ones the search hides.
- An empty list says why: loading, could not load, nothing saved yet, or no matches.
- **UI Components**: `<ListSearch />` and `<ListStatus />`, used by both apps. The matching is in `lib/search.js`.

## Terminal
`teno-web/src/components/Terminal.jsx` runs in both apps. `help` lists the commands of the tabs that are on.
- `ln open`, `ct open` and `pr copy` take a full name or the start of one. When several items match, it lists them and does nothing else (`lib/matchByName.js`).
- Only http and https links open, and each open is counted. `pr copy` copies the current version and names the variables left in it.
- `find` searches every tab that is on and shows up to 10 results for each.
- `rm ls` numbers reminders in the order of the tab, starting at 0 (`inTabOrder()` in `lib/reminders.js`). `rm nuke` deletes only as `rm nuke yes`.

## Saving a page from Chrome
- `[ + save_tab ]` in the extension's Links and Cart tabs fills the form with the page you are on. You still press Save.
- Right-click a page or link and choose "Save to TeNo", or press `Alt+Shift+S`. This opens the popup with the Links form filled in. If Chrome refuses to open the popup, the icon shows a `+` until you open it.
- Only http and https pages can be saved.
- `teno-extension/public/background.js` leaves the page in `chrome.storage.local` (`pendingWebsiteAdd`), and the Links form takes it from there. The `activeTab` permission lets the extension see a tab only after you use it there. It has no access to other sites.
- The version in `public/manifest.json` must match `package.json`. A test checks this.

## 1. Links (Bookmarks)
The Links module acts as a high-speed bookmark manager.
- **Data Structure**: Stores a URL, optional alternative URL (`altUrl`), Domain, Nickname, and Label. 
- **Key Features**: 
  - Dual-favicon rendering for links with an alternate source (e.g., saving a product from both Amazon and a local retailer).
  - One-click copy functionality.
- **UI Components**: Rendered via `<LinkStorer />` with `collectionName` set to `saved_links` (the default).

## 2. Cart (Wishlists & Saved Items)
The Cart module is optimized for tracking items to purchase, read, or review later.
- **Data Structure**: The same as Links, plus an optional `price` (text as typed, at most 40 characters) and, once bought, the time (`boughtAt`).
- **Key Features**:
  - A tick on each item marks it as bought. Bought items move to a closed list at the end of the tab, where you can put them back or delete them.
  - Bought items are left out of the counts, the number keys and the terminal. The same page can go in the cart again.
  - `ct ls` and `ct checkout` show the price. There is no total, because a price can be in any currency.
  - Clean separation from general reference bookmarks.
- **UI Components**: Rendered via `<LinkStorer />` with `collectionName` set to `cart_items`.

## 3. Reminders (Todos)
A minimalist, high-efficiency task manager.
- **Data Structure**: Stores task text, an optional label, an optional due date (`dueAt`) and, once completed, the time (`completedAt`).
- **Key Features**:
  - A dialog edits the text, label and due date. Arrows move a reminder within its label.
  - An optional due date, typed or set with a quick pick, in the time zone of the device. An empty time means 09:00. Overdue and due-today reminders say so in words.
  - A sound, a message and an optional browser notification when a reminder is due. Each due time alerts once per device, and reminders that are due together give one message. Alerts only work while TeNo is open.
  - One click completes a reminder (`completedAt`) and moves it to a collapsed list, where it can be restored or deleted for good. Active lists, counts, alerts and terminal commands leave completed reminders out through `lib/reminders.js`.
  - A label can be shared, as in the other lists. See [collaboration and sharing](collaboration-and-sharing.md).
- **UI Components**: Rendered by `<Reminders />`, `<DueDateField />` and `<CompletedReminders />`. Dates are read in `lib/dueDate.js`, and alerts run in `lib/useReminderAlerts.js`, which remembers them in `localStorage` (`teno_reminder_alerts`).

## 4. Timer
A productivity utility designed to keep users focused without leaving their dashboard.
- **Key Features**:
  - A stopwatch by default. Setting a number of minutes starts a countdown from that value.
  - Start, pause, and stop (reset) controls.
  - When a countdown reaches zero, it plays a sound and shows a message until you dismiss it. It also sends a browser notification if you allowed that on the timer tab.
  - The timer is saved in the browser (`teno_timer` in `localStorage`), so it survives a reload. Signing out clears it. It does not sync between devices.
  - Open tabs follow each other, and only one of them plays the sound. Browsers slow down background tabs, so an alert there can be up to about a minute late.
- **UI Components**: `<Timer />`, `<NotificationControl />` and `<AlertBanner />`. The state is in the shared hook `lib/useTimer.js`; sound and notifications are in `lib/notify.js`.

## 5. Prompts (AI/LLM Prompt Vault & Version Control)
The Prompts module stores, organizes, and version-controls rich text prompts for Large Language Models (LLMs).
- **Data Structure**: Stores root `prompts` documents containing `title`, `labelId`, `ownerId`, `memberUids`, `currentVersionId`, and a `versions` array of version records (`id`, `content`, `createdAt`). A saved version is never removed; only the current one can be rewritten.
- **Key Features**:
  - Explicit Version Control: Users can either update the current version or branch into a new version (`v1`, `v2`, ...).
  - State-Aware Immutability: Historical/archived versions are strictly read-only with locked inputs and disabled save mutations, while offering 1-click clipboard copying.
  - Card Clearance & Geometry: Spacious cards (`minmax(360px, 1fr)`, `min-height: 150px`) with 4-line preview clamping to comfortably accommodate multi-action toolbars (`[ copy ]`, `[ edit ]`, `[ del ]`) and version badges.
  - Cross-Platform Parity: Full creation and versioning management in `teno-web`, paired with a dedicated read-only 1-click copy console in `teno-extension`.
- **Variables**: `{{topic}}` in a prompt is asked for when the prompt is copied, in both apps. Names hold letters, digits, spaces and `_ . -`, and capitals do not matter. Anything else in braces stays plain text. A blank value leaves its placeholder. Only the copied text changes. See `lib/promptVariables.js` and `<PromptVariablesModal />`.
- **UI Components**:
  - Web: `<PromptsTab />`, `<PromptCard />`, `<PromptEditorModal />`.
  - Extension: `<Prompts />`.

