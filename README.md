# Actions

A focused single-board canvas for three first-class card types:

- thoughts;
- goals;
- Majom tasks.

The frontend now persists canvas resource references and positions through the
Actions Django BFF. Source hydration from Flying Thoughts and Majom remains a
separate integration step.

## Development

```bash
npm install
npm run dev
```

Run Majom ID on port `9000` and `actions-backend` on port `8002` before
starting Vite. The default authentication mode uses the same authorization-code
flow as Flying Thoughts: Majom ID redirects back with a one-time code, Actions
exchanges it for its own short-lived access token and rotating refresh token.

Set `VITE_ACTIONS_AUTH_MODE=dev` only when the backend has
`ENABLE_DEV_AUTH=true` and an isolated passwordless development session is
explicitly wanted.

## Tests

```bash
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

The browser suite uses the real resource palette view/controller and production
styles with an in-memory catalog fixture. It runs its own Vite server on port
`4174`; no backend, sign-in or changes to real canvas data are needed. It checks
bottom anchoring, compact sizing, real animation frames/reversals, reduced motion,
scrolling, focus, creation and error states in light/dark themes at desktop,
narrow and short viewport sizes. Screenshots and failure traces are
saved in the ignored `test-results/` directory.

## Canvas controls

- Left-click a card to select it; Shift-click adds or removes it from the selection.
- Drag empty space with the left button to select intersecting cards. Hold Shift to extend the selection.
- Drag any selected card to move the group. A drag starts after 6 screen pixels, independent of zoom.
- Drag with the right mouse button to pan (after 6 screen pixels). The canvas reserves right clicks for panning and suppresses its native context menu from the start of the gesture, including before movement on macOS. Editable controls and UI outside the canvas retain their native menus.
- Space + left drag and middle-button drag also pan. Touch and structured views retain background panning.
- Ctrl/Cmd+A selects board cards; Escape cancels the current gesture or clears the selection.
- Drag a vector by its label (Shift-drag moves all its islands). Its interior remains available for rectangle selection and card drops.
- Double-click an editable card to edit it. Right-click is not a selection gesture.

## Deployment

The frontend uses `http://127.0.0.1:8002/api/v1` on `localhost` and
`127.0.0.1`. On any deployed hostname it uses the Actions backend at
`https://mxllactions.pythonanywhere.com/api/v1`, matching the production URL
selection used by Flying Thoughts. `VITE_ACTIONS_API_URL` remains available as
an explicit build-time override for staging or other environments.

## Structure

- `src/domain` — shared card types and future domain rules;
- `src/auth` — framework-free parsing of Majom ID callback/session payloads;
- `src/canvas` — world coordinates, camera, collision-free insertion, serialized layout persistence, minimap, and frame scheduling;
- `src/data` — Actions API and authenticated session boundaries;
- `src/ui` — reusable visual components;
- `src/app.js` — application state and orchestration of rendering and persistence;
- `src/main.js` — application bootstrap.

