# Collaboration and Sharing

TeNo features a powerful sharing and collaboration engine built around a unified "labels" architecture. The web app offers sharing on prompts only (`SHARING_SECTIONS` in `lib/sharing.js`). The data model also covers links, cart items and reminders, but their share buttons are hidden.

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
Viewers get a read-only view of a shared prompt. The rules enforce the roles; `lib/promptLabels.js` mirrors them in the UI.

## Moving prompts between labels

A prompt's access comes from its `labelId` and `memberUids`, which the rules never let change. So a label change writes the prompt as a new document and removes the old one (`movePrompt` in `lib/db.js`). Only the owner of the prompt moves it. Turning sharing on first moves in the older prompts filed under the label, and moves out the ones renamed away from it.
