# Optional context navigator

The feature is enabled only in `src/main.js`: its factory replaces the default
board factory passed to `mountApp`. `app.js`, the ordinary board, and the canvas
controllers do not import this directory.

## Use

- Click **Contexts** to open the six fixed shortcuts. Click the centre search to
  find every context already placed on this canvas.
- Hold **C** over the canvas (or with canvas focus), move into a sector, then
  release C. A tap, centre/gap release, or release outside the ring cancels.
- Focusing search latches the menu: releasing C cannot navigate while typing.
- Pin/unpin from search. If all slots are occupied, choose the slot to replace.
  Renaming/reordering contexts never reorders shortcuts; removal leaves a hole.
- **Previous view** restores the exact camera saved before the last jump.
- Small viewports use a searchable list instead of the radial layout.

Initial shortcuts are chosen once when a canvas first has contexts. Preferences
are local to this browser, scoped by account and canvas. History is session-only.
The menu is navigation, not a canvas filter: it never changes item coordinates,
context membership, connections, resources or backend data.

## Boundary

`board-adapter.js` is the only module aware of the normal board. It composes
lifecycle/keyboard/overlay methods without mutating that board. It uses the
resource palette's existing `onOpen` callback for mutual exclusion.

`controller.js` receives a mount point, viewport, storage, `readBoardState`,
`canOpen`, `getContextGeometry`, and a camera port (`read`, `fitBounds`, `restore`).
Constructors must not invoke application getters until activation, because the
application creates camera/geometry controllers later during mounting.

`model.js` contains pure radial/search/target calculations. Geometry is read
from the existing scene, including empty contexts. Widely separated islands
fall back to the largest island (with deterministic ties), rather than trying
to fit everything below the canvas's minimum zoom.

DOM, window listeners, preferences, state and CSS are feature-owned. No global
keyboard listener is registered by the feature: keyboard events arrive through
the workspace dispatcher. Pointer/lifecycle listeners are aborted on destroy.
Deactivation, blur, hidden tab and account/canvas changes cancel pending holds.

## Remove

1. Remove the adapter/CSS imports and `createBoard: createBoardWithContextNavigator`
   from `src/main.js`.
2. Delete this directory and the feature-specific Playwright spec/fixtures
   (`tests/browser/context-navigator.spec.js`, `fixtures/context-navigator.*`).
3. Run `npm test`, `npm run test:browser`, `npm run build`.

`mountApp` defaults to the unextended board. Shared input-state inspection,
geometry snapshots, camera animation cancellation and keyup delegation are
independent capabilities and remain useful without the feature. Stored keys
under `actions:context-navigator:v1:` are inert when it is removed.
