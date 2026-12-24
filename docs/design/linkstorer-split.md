# Design: split LinkStorer and the stylesheets (ARCH-005)

Status: proposed on 2026-12-24. No code has been moved. Approve it before anyone starts.

## Problem

| File | Lines |
|---|---|
| `teno-web/src/index.css` | about 3080 |
| `teno-extension/src/index.css` | about 1520 |
| `teno-web/src/components/LinkStorer.jsx` | about 1290, 27 `useState` calls |
| `teno-extension/src/components/LinkStorer.jsx` | about 900, a diverged copy |

Timer and Terminal are already shared: the extension imports the web components (PR 113).

## What differs between the two LinkStorer files

Both read and write through `dbApi`, group by label, sort, rename and delete labels, edit and
favourite links, and handle `pendingWebsiteAdd`.

| Only in web | Only in the extension |
|---|---|
| Drag and drop, FLIP animation | `favoritesRowCount` |
| Sharing (`ShareModal`, shared label documents) | |
| Theme-aware text (`useTheme`, `getUiConfig`) | Fixed text, no theme context |
| "Copied" overlay after copying | Copies with no feedback |

## Test coverage today

The four LinkStorer test files cover about 55% of the web component's lines. Drag and drop,
number-key opening, `pendingWebsiteAdd` and sharing must have tests before their code moves.

## Target

```
teno-web/src/lib/linkSections.js        grouping and sorting, pure (the extension gets it too)
teno-web/src/components/links/
  useLinkData.js                        subscriptions: links, label order, shared labels
  useLinkActions.js                     add, edit, open, copy, favourite, delete, rename label
  useLinkOrdering.js                    move up/down, drag and drop, FLIP
  LinkForm.jsx                          the add form
  LinkCard.jsx                          one link, with its menu (today renderLinkCells)
  LabelSection.jsx                      section header and its controls
  LinkDialogs.jsx                       delete, delete label, edit, copied overlay
teno-web/src/components/LinkStorer.jsx  composes the above, under 400 lines
```

## Steps

One commit each. Every step keeps behaviour the same.

1. Add the missing tests against the current component.
2. Move grouping and sorting to `lib/linkSections.js`, with unit tests. Use it in both apps.
3. Move the dialogs, then the form, then the card and section header.
4. Move the hooks: data, actions, ordering.
5. Make the extension use the web components one at a time, starting with the form and dialogs.
   Drag and drop and sharing stay off there through props. The web components call `useTheme`,
   which the extension does not provide, so pass the text and theme in as props or add a provider. `dedupe` in the extension's Vite config
   already handles React, Firebase and the icons.

Stop after step 4 if the extension copies turn out to differ more than the table shows.

## Stylesheets

Cut each `index.css` into files under `src/styles/` at its existing section comments, and keep
`index.css` as a list of `@import` lines in the same order.

- Do not reorder or merge rules. Later rules override earlier ones.
- The Google Fonts `@import` lines stay first.
- Check: the built CSS is identical before and after.
- `tests/pages/DashboardPage.panes.test.jsx` reads both `index.css` files for the
  `.slider-container` rule. Point it at the new file.
- `.agents/project-profile.yaml` names `index.css` as the home of the design tokens. Update it
  and re-render the skills.

The two apps keep separate stylesheets. Sharing one is a different task.

## Not included

`SettingsPage.jsx`, `Terminal.jsx`, `PromptEditorModal.jsx`, `ShareModal.jsx`, `App.jsx` and
`lib/db.js` are also over 400 lines. Decide on them after this split.
