# Actions

A single-board canvas backed by the Actions Django BFF.

The board uses the Membrane renderer by default. Actions, motives and thoughts
of kind `hypothesis` or `question` use the new geometry. Motives are independent
catalog resources (`kind: "motive"`); deploy the backend with the motives
migration before enabling their creation. Other resources and Upstream retain their existing views.

Contexts group placements on the canvas. Use **Contexts** or hold **C**
to navigate. Existing browser shortcuts are imported once per account and
canvas. Deploy the backend context migrations first: canvas and catalog
clients request the new schema with `contract=2`.

The DOM owns text and interaction, Canvas 2D owns context outlines and wires,
and WebGL 2 draws the glass. If WebGL is unavailable the same geometry is
painted on the 2D layer. To run the previous board renderer, set
`VITE_CANVAS_RENDERER=classic` before starting Vite or building. Neither mode
rewrites existing positions when the board opens.

With the dev server running, `/tests/browser/fixtures/membrane.html` opens
the app with an isolated example board. Add `?fallback` to preview Canvas 2D.

## Dependencies

Open **Dependencies** next to Upstream for the full orbital map (`?view=dependencies`).
Click a node or search with `/` to select it (`&action=<id>`) without leaving the map.
Double-click to frame a branch, or press `0` to fit the graph.

Open the arrow on a canvas action for the separate card workspace (`?view=action&root=<id>`).
Selecting a card adds `&action=<id>` without changing the branch. Double-click to enter a branch.
Both views use `GET /api/v1/actions/graph/` (requires backend migration `actions.0004`).
Use + to pick or create an action, or drag + to a card. Click a line to edit it.
Blue branches show decomposition, violet arrows sequence, dashed coral arrows blocking.
Details includes completion, undo is available for relation changes. Pan by dragging
the background or scrolling, and pinch or Ctrl/Cmd+scroll to scale.
The old decomposition and sequence URLs resolve placement IDs to action IDs.
Canvas connections are not imported, synchronized, or inferred from sibling order.

For an in-memory example without a backend, open
`/tests/browser/fixtures/dependencies.html?view=dependencies` on the dev server.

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

- Click or tap a card to select it; Shift-click adds or removes it from the selection.
- Selection is shown on the cards, with no confirmation step. Click or tap empty space to clear it. Panning keeps the selection.
- Drag empty space with the left button to select intersecting cards. Hold Shift to extend the selection.
- Drag any selected card to move the group. A drag starts after 6 screen pixels, independent of zoom.
- On small cards, select the card to reveal connection ports and a resize grip on an outer frame. The center stays available for dragging.
- Use the grid button by Fit to toggle **Show grid** and **Snap to grid** separately. Both default to on. Hold Ctrl or Command during a drag or resize to bypass snapping.
- Board centers snap every 15 world units. A selection snaps by the grabbed card; islands move in whole steps. Grid placement finds a free point without pushing other cards.
- With snapping enabled, resizing aligns both the center and the dimensions. Resize symmetrically in 30-unit steps. Arrow keys on the grip change one dimension (Shift for four steps). Double-click the grip, Enter or Space resets to Auto without moving the saved anchor.
- When both grid settings are on, fine grid dots appear around the grabbed card during a snapped move or resize, even at minimum zoom.
- Existing top-left placements are not migrated on load. A single-card grid move or resize upgrades its anchor to center. Turning off snapping preserves saved anchors. Camera, connections, marquee, sequence and decomposition are independent of snapping.
- Drag with the right mouse button to pan (after 6 screen pixels). The canvas reserves right clicks for panning and suppresses its native context menu from the start of the gesture, including before movement on macOS. Editable controls and UI outside the canvas retain their native menus.
- Space + left drag and middle-button drag also pan. Touch and structured views retain background panning.
- Ctrl/Cmd+A selects board cards; Escape cancels the current gesture or clears the selection.
- Drag a context by its label (Shift-drag moves all its islands). Its interior remains available for rectangle selection and card drops.
- Double-click an editable card to edit it. Right-click is not a selection gesture.

## Deployment

Deploy Actions backend with migration `canvas.0010` first. The frontend requires
`GET /api/v1/canvas/?geometry=2` so that centered positions cannot be misread as top-left coordinates.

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

