# Collaboration and Sharing

TeNo features a powerful sharing and collaboration engine built around a unified "labels" architecture. The web app offers sharing on links, cart items, reminders and prompts (`SHARING_SECTIONS` in `lib/sharing.js`). The extension shows shared items and follows the same roles, but sharing is turned on in the web app.

## Unified Root-Level Labels Architecture

Rather than managing sharing at the individual item level, TeNo uses a top-level `labels` collection in Firestore. 
- A label is a grouping tag (e.g., "Kitchen Renovation", "Dev Tools").
- Links, Cart Items, and Reminders each contain a `labelId` reference.
- When a user is granted access to a label, they automatically gain access to all items across the Links, Cart, and Reminders collections that share that `labelId`.

## How Native Sharing Works

1. **Invite Generation**: A label owner can generate an invite link from the UI. The token is stored in `label_invites/{labelId}`, which only the owner can read.
2. **Accepting an Invite**: When a recipient clicks the invite link, they are taken to the TeNo app. If authenticated, the app sends their `idToken` and the `inviteToken` to the backend.

## Serverless Handling (`api/joinLabel.js`)

To ensure security, the process of joining a label is handled by a Vercel Serverless Function:
- The function verifies the user's Firebase Auth `idToken` using the Firebase Admin SDK.
- It queries the database for the label matching the `inviteToken`.
- Upon validation, it performs an atomic batch write:
  1. It adds the user's UID to the `memberUids` array on the main label document.
  2. It iterates through the `links`, `cart_items`, `reminders`, and `prompts` collections, appending the user's UID to the `memberUids` array of *every* item associated with that label.
- This denormalized approach allows Firestore security rules to remain highly efficient (checking `request.auth.uid in resource.data.memberUids`).

## Role-Based Access Control (RBAC)

The main label document stores a `members` map that tracks roles:
- **Owner**: The original creator. Can delete the label, revoke access, and manage the `inviteToken`.
- **Editor**: (Default for new joiners). Can add, edit, and delete items within the label.
- **Viewer**: Read-only access to the label's contents. 
Viewers get a read-only view of shared items. The rules enforce the roles; `lib/itemLabels.js` mirrors them in the UI, and `lib/useSectionLabels.js` uses it for links, cart and reminders in both apps.

## Moving prompts between labels

A prompt's access comes from its `labelId` and `memberUids`, which the rules never let change. So a label change writes the prompt as a new document and removes the old one (`movePrompt` in `lib/db.js`). Only the owner of the prompt moves it. Turning sharing on first moves in the older prompts filed under the label, and moves out the ones renamed away from it.

## Links, cart items and reminders

- **Where items live**: private cart items and reminders stay in `users/{uid}/...`, and so do links unless `new_db_schema` is on. Items in a label with a document live in the root collections. The lists show both (`subscribeWithShared` in `lib/db.js`).
- **Moving**: changing an item's label to or from such a label moves it in one transaction (`moveItem`) and keeps every field. The item gets a new id. Only the owner of the item can do this, so the label field is locked for others.
- **What members share**: the favourite star, the order, the bought and completed states, and due dates. Reminder alerts reach every member who has TeNo open. Opens are counted only on a user's own links.
- **Limits on bulk actions**: a label that others use cannot be deleted from the list, and only its owner can rename it. `rm nuke` in the terminal leaves shared reminders alone. "Delete all" in the completed and bought lists leaves the items of other members.
- **Undo**: a user can undo deleting their own items. The rules do not let anyone recreate an item that belongs to someone else, so an editor gets no undo there. If the label is gone in the meantime, the item comes back as private.
- **Leaving**: someone who leaves or is removed loses access to every item in the label, including the ones they added.
