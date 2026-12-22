import { loadCanvasCamera, saveCanvasCamera } from './canvas/camera-store.js';
import { buildRenderableConnections } from './canvas/connection-render-state.js';
import { createConnectionUpdateQueue } from './canvas/connection-update-queue.js';
import { shouldShowCanvasEmptyState } from './canvas/content-state.js';
import {
  ConnectionKind,
  getOutgoingTargetIds,
  MAX_CONNECTIONS_PER_ITEM,
  normalizeConnection,
} from './canvas/connections.js';
import {
  CANVAS_INSERTION_GAP,
  CANVAS_CARD_CSS_VARIABLES,
  canvasCardGeometry,
} from './canvas/geometry.js';
import { syncCanvasGrid } from './canvas/grid-projection.js';
import { createBoardGrid } from './features/canvas-grid/controller.js';
import {
  createGeometryCanvasRenderer,
  readGeometryPalette,
} from './canvas/geometry-canvas-renderer.js';
import { createGeometryIndex } from './canvas/geometry-index.js';
import { buildGeometryScene, EMPTY_CONTEXT_GEOMETRY } from './canvas/geometry-scene.js';
import { resolveNodeAppearance } from './canvas/membrane/appearance.js';
import { createNodeMeasurements } from './canvas/membrane/measurements.js';
import { manualSize, clampCardSize } from './canvas/card-resize.js';
import { resetCardSize } from './canvas/card-transform.js';
import { centerOf, moveOrigin, resolveBoardRect } from './canvas/board-geometry.js';
import { gridAutoSize } from './canvas/grid.js';
import { sizeRectangularCard } from './ui/card-resize.js';
import { createCardControls } from './ui/card-controls.js';
import {
  DECOMPOSITION_CARD_CSS_VARIABLES,
  DECOMPOSITION_CARD_SIZE,
} from './canvas/decomposition-layout.js';
import {
  SEQUENCE_CARD_CSS_VARIABLES,
} from './canvas/sequence-layout.js';
import { createCanvasInteractionController } from './canvas/interaction-controller.js';
import { createLayoutUpdateQueue } from './canvas/layout-update-queue.js';
import { createLayoutState, layoutPatch } from './canvas/layout-state.js';
import { createCanvasMinimap } from './canvas/minimap.js';
import { planCanvasInsertion, resolveCollisionFreePosition } from './canvas/placement.js';
import {
  createBoardPresentation,
  resolvePresentationConnections,
  resolvePresentationPosition,
} from './canvas/presentation.js';
import { createCanvasRenderScheduler } from './canvas/render-scheduler.js';
import {
  createCanvasSelection,
  selectCardsInRectangle,
  setCanvasSelectionIds,
} from './canvas/selection.js';
import { createCanvasViewportController } from './canvas/viewport-controller.js';
import {
  findDemoResource,
  resolveResource,
} from './domain/demo-resources.js';
import {
  CARD_TYPES,
  SEARCHABLE_CARD_TYPES,
  CARD_TYPE_CONFIG,
  isExternalCardType,
} from './domain/card-types.js';
import {
  beginResourceHydration,
  completeResourceHydration,
  createResourceHydrationState,
  failResourceHydration,
  getHydratedResource,
  isResourceHydrating,
  removeHydratedResource,
  resourceKey,
  upsertHydratedResource,
} from './domain/resource-hydration-state.js';
import { createAccountController } from './features/account/account-controller.js';
import { createBoardWorkspace } from './features/board/controller.js';
import {
  createDecompositionWorkspace,
} from './features/decomposition/controller.js';
import {
  buildDecompositionPresentation,
} from './features/decomposition/presentation.js';
import {
  createDecompositionUseCases,
} from './features/decomposition/use-cases.js';
import {
  buildSequencePresentation,
} from './features/sequence/presentation.js';
import { createWorkspaceController } from './features/workspace/controller.js';
import { deriveAppSurface } from './domain/app-surface.js';
import { deriveWorkspaceSurface } from './domain/workspace-surface.js';
import {
  beginResourceEditorSave,
  canSaveResourceEditor,
  changeResourceEditorTitle,
  changeResourceEditorKnowledgeKind,
  createResourceEditorState,
  failResourceEditorSave,
  openResourceEditor,
  resourceEditorChanges,
} from './domain/resource-editor-state.js';
import {
  RESOURCE_DELETE_PHASES,
  beginResourceDeletion,
  canConfirmResourceDeletion,
  confirmResourceDeletion,
  createResourceDeleteState,
  failResourceDeletion,
} from './domain/resource-delete-state.js';
import { cardView } from './ui/card.js';
import { normalizeThoughtKind } from './domain/thought-kinds.js';
import { decompositionCardView } from './ui/decomposition-card.js';
import { sequenceCardView } from './ui/sequence-card.js';
import { createConnectionSession } from './canvas/connection-session.js';
import { connectionToolbarView } from './ui/connection-controls.js';
import { connectionStatusView } from './ui/connection-status.js';
import { icon } from './ui/icons.js';
import { guestLandingView } from './ui/guest-landing.js';
import { resourceEditorView } from './ui/resource-editor.js';
import { createThoughtKindPicker } from './ui/thought-kind-picker.js';
import { resourceDeleteDialogView } from './ui/resource-delete-dialog.js';
import {
  WORKSPACE_VIEW_MODES,
  createWorkspaceView,
  openDependenciesView,
  openRequirementsView,
  openDecompositionView,
  openSequenceView,
  openUpstreamView,
  parseWorkspaceView,
  workspaceViewUrl,
} from './domain/workspace-view.js';
import {
  beginUpstreamLoad,
  changeUpstreamQuery,
  completeUpstreamLoad,
  createUpstreamState,
  failUpstreamLoad,
  moveUpstreamItem,
} from './domain/upstream-state.js';
import { mountUpstreamBoard } from './ui/upstream-board.js';
import { createDependenciesWorkspace } from './features/dependencies/controller.js';
import { createRequirementsWorkspace } from './features/requirements/controller.js';

const CARD_DOUBLE_CLICK_WINDOW_MS = 400;
const MINIMAP_COLLAPSED_STORAGE_KEY = 'actions:minimap-collapsed';

function shellView() {
  return `
    <main class="app-shell">
      <header class="topbar">
        <div class="topbar__actions" data-account-actions>
          <button class="account-trigger" type="button" aria-label="Account" aria-expanded="false" data-account-button disabled>
            <span class="account-avatar" data-account-avatar aria-hidden="true" hidden>M</span>
            <span data-account-label>Checking…</span>
          </button>
          <div class="account-popover" role="dialog" aria-label="Account" data-account-menu hidden>
            <div class="account-popover__identity">
              <span class="account-avatar account-popover__avatar" data-account-menu-avatar aria-hidden="true">M</span>
              <span class="account-popover__copy">
                <strong data-account-email></strong>
                <small>Majom ID</small>
              </span>
            </div>
            <div class="account-popover__divider"></div>
            <button type="button" data-switch-account>Switch Account</button>
            <div class="account-popover__divider"></div>
            <div class="account-appearance">
              <span>Appearance</span>
              <div class="appearance-picker" role="radiogroup" aria-label="Appearance" data-theme-picker>
                <button class="appearance-option" type="button" role="radio" data-theme-value="system" aria-checked="false" aria-label="Use system appearance" title="System">
                  ${icon('monitor')}
                </button>
                <button class="appearance-option" type="button" role="radio" data-theme-value="light" aria-checked="false" aria-label="Use light appearance" title="Light">
                  ${icon('sun')}
                </button>
                <button class="appearance-option" type="button" role="radio" data-theme-value="dark" aria-checked="false" aria-label="Use dark appearance" title="Dark">
                  ${icon('moon')}
                </button>
              </div>
            </div>
            <div class="account-popover__divider"></div>
            <button type="button" class="account-popover__sign-out" data-sign-out>Sign Out</button>
          </div>
        </div>
      </header>

      ${guestLandingView()}

      <section class="canvas" aria-label="Main canvas" data-canvas>
        <header class="decomposition-header" data-decomposition-header hidden>
          <button type="button" class="decomposition-header__back" aria-label="Back to board" title="Back to board" data-decomposition-back>
            <span data-structured-view-icon>${icon('hierarchy')}</span>
          </button>
          <h1 data-structured-view-title>Decomposition</h1>
        </header>
        <div class="board-viewport" data-canvas-viewport tabindex="0" aria-label="Canvas">
          <div class="canvas-grid-detail" data-grid-detail aria-hidden="true"></div>
          <canvas class="geometry-canvas" data-geometry-canvas aria-hidden="true"></canvas>
          <canvas class="glass-canvas" data-glass-canvas aria-hidden="true" hidden></canvas>
          <div class="canvas-world" data-canvas-world>
            <div class="canvas-selection-marquee" data-canvas-selection-marquee aria-hidden="true" hidden></div>
            <div class="canvas__items" data-canvas-items></div>
          </div>
        </div>

        <div class="canvas__empty" data-empty-state hidden>
          <span class="canvas__empty-orbit canvas__empty-orbit--one" aria-hidden="true"></span>
          <span class="canvas__empty-orbit canvas__empty-orbit--two" aria-hidden="true"></span>
          <div class="canvas__empty-icon">${icon('spark')}</div>
          <h2>Your Actions canvas is empty</h2>
          <p>Search for a resource to begin.</p>
          <button type="button" class="canvas__empty-action" data-empty-action>
            Search resources
          </button>
        </div>

      </section>

      <section class="dependencies" aria-label="Dependencies" lang="uk" data-dependencies hidden></section>
      <section class="upstream" aria-label="Upstream actions" data-upstream hidden>
        <header class="upstream__toolbar">
          <button class="upstream__back" type="button" aria-label="Back to canvas" data-upstream-back>
            ${icon('arrow-left')}
            <span>Back</span>
          </button>
          <div class="upstream-search" role="search">
            <span class="upstream-search__icon" aria-hidden="true">${icon('search')}</span>
            <input
              type="search"
              placeholder="Search actions"
              autocomplete="off"
              aria-label="Search actions"
              data-upstream-search
            />
            <button
              class="upstream-search__clear"
              type="button"
              aria-label="Clear search"
              data-upstream-search-clear
              hidden
            >${icon('close')}</button>
          </div>
        </header>
        <div class="upstream__columns" data-upstream-board></div>
      </section>

      ${connectionStatusView()}
      <aside class="connection-status layout-status" role="status" data-layout-status hidden>
        <span data-layout-message></span>
        <button class="connection-status__retry" type="button" data-layout-saved>Use saved</button>
        <button class="connection-status__retry" type="button" data-layout-retry>Retry</button>
      </aside>

      <aside class="navigation-hud" aria-label="Canvas navigation" data-navigation-hud hidden>
        <canvas
          class="canvas-minimap"
          role="img"
          aria-label="Canvas overview. Drag to navigate."
          tabindex="0"
          data-canvas-minimap
        ></canvas>
        <div class="navigation-hud__footer">
          <button class="canvas-fit-button" type="button" aria-label="Fit canvas content" title="Fit canvas content" data-fit-canvas>
            ${icon('fit')}
            <span>Fit</span>
          </button>
          <button type="button" class="grid-settings" data-grid-settings aria-expanded="false" aria-label="Grid settings" title="Grid settings" aria-controls="grid-panel">
            ${icon('grid')}
          </button>
          <div class="grid-panel" id="grid-panel" role="group" aria-label="Grid settings" data-grid-panel hidden>
            <label><input type="checkbox" name="visible" checked> Show grid</label>
            <label><input type="checkbox" name="snap" checked> Snap to grid</label>
            <small>Hold Ctrl or ⌘ to move or resize freely</small>
          </div>
          <output class="canvas-zoom-label" aria-label="Canvas zoom" data-canvas-zoom>100%</output>
          <button class="canvas-minimap-toggle" type="button" aria-label="Collapse minimap" aria-expanded="true" title="Collapse minimap" data-toggle-minimap>
            ${icon('chevronDown')}
          </button>
        </div>
      </aside>

      <nav class="workspace-launchers" aria-label="Workspaces" data-workspace-launchers hidden>
        <button class="workspace-switch" type="button" data-workspace-switch>
          <span class="workspace-switch__icon" aria-hidden="true">${icon('hierarchy')}</span>
          <span>Upstream</span>
        </button>
        <button class="workspace-switch" type="button" data-dependencies-launcher>
          <span class="workspace-switch__icon" aria-hidden="true">${icon('link')}</span>
          <span>Dependencies</span>
        </button>
        <button class="workspace-switch" type="button" data-requirements-launcher>
          <span class="workspace-switch__icon" aria-hidden="true">${icon('requirement')}</span>
          <span>Requirements</span>
        </button>
      </nav>

      <nav class="structured-view-nav" aria-label="Action views" data-structured-view-nav hidden>
        <button type="button" data-open-decomposition>
          ${icon('hierarchy')}
          <span>Decomposition</span>
        </button>
        <button type="button" data-open-sequence>
          ${icon('sequence')}
          <span>Sequence</span>
        </button>
        <button type="button" data-open-dependencies>
          ${icon('link')}
          <span>Dependencies</span>
        </button>
      </nav>

      <div class="connection-toolbar canvas-selection-toolbar" role="toolbar" aria-label="Selected canvas items" data-canvas-selection-toolbar hidden>
        <button class="connection-toolbar__cancel" type="button" data-canvas-selection-clear>Clear</button>
        <span class="connection-toolbar__count" data-canvas-selection-count>0 selected</span>
        <button class="connection-toolbar__done" type="button" data-canvas-selection-done>Done</button>
      </div>

      <div class="canvas-action-toast" role="status" data-canvas-action-toast hidden>
        <span data-canvas-action-message>Removed from canvas</span>
        <button type="button" data-canvas-action-undo>Undo</button>
      </div>

      ${resourceEditorView()}
      ${resourceDeleteDialogView()}

      ${connectionToolbarView()}
      <div data-resource-palette-host></div>
      <div data-decomposition-step-picker-host></div>
    </main>
  `;
}

export function mountApp(root, {
  api,
  catalogApi,
  upstreamApi,
  actionGraphApi,
  requirementGraphApi,
  authSession,
  themeController,
  createBoard = createBoardWorkspace,
  createGlassRenderer = null,
}) {
  Object.entries({
    ...CANVAS_CARD_CSS_VARIABLES,
    ...DECOMPOSITION_CARD_CSS_VARIABLES,
    ...SEQUENCE_CARD_CSS_VARIABLES,
  }).forEach(([property, value]) => {
    root.style.setProperty(property, value);
  });
  root.innerHTML = shellView();

  const elements = {
    guestLanding: root.querySelector('[data-guest-landing]'),
    guestSignIn: root.querySelector('[data-guest-sign-in]'),
    guestStatus: root.querySelector('[data-guest-status]'),
    accountRoot: root.querySelector('[data-account-actions]'),
    canvas: root.querySelector('[data-canvas]'),
    upstream: root.querySelector('[data-upstream]'),
    upstreamBoard: root.querySelector('[data-upstream-board]'),
    upstreamBack: root.querySelector('[data-upstream-back]'),
    upstreamSearch: root.querySelector('[data-upstream-search]'),
    upstreamSearchClear: root.querySelector('[data-upstream-search-clear]'),
    workspaceSwitch: root.querySelector('[data-workspace-switch]'),
    workspaceLaunchers: root.querySelector('[data-workspace-launchers]'),
    dependencies: root.querySelector('[data-dependencies]'),
    dependenciesLauncher: root.querySelector('[data-dependencies-launcher]'),
    requirementsLauncher: root.querySelector('[data-requirements-launcher]'),
    openDependencies: root.querySelector('[data-open-dependencies]'),
    decompositionHeader: root.querySelector('[data-decomposition-header]'),
    decompositionBack: root.querySelector('[data-decomposition-back]'),
    structuredViewIcon: root.querySelector('[data-structured-view-icon]'),
    structuredViewTitle: root.querySelector('[data-structured-view-title]'),
    structuredViewNav: root.querySelector('[data-structured-view-nav]'),
    openDecomposition: root.querySelector('[data-open-decomposition]'),
    openSequence: root.querySelector('[data-open-sequence]'),
    canvasViewport: root.querySelector('[data-canvas-viewport]'),
    canvasWorld: root.querySelector('[data-canvas-world]'),
    geometryCanvas: root.querySelector('[data-geometry-canvas]'),
    glassCanvas: root.querySelector('[data-glass-canvas]'),
    canvasSelectionMarquee: root.querySelector('[data-canvas-selection-marquee]'),
    canvasItems: root.querySelector('[data-canvas-items]'),
    navigationHud: root.querySelector('[data-navigation-hud]'),
    canvasMinimap: root.querySelector('[data-canvas-minimap]'),
    canvasZoom: root.querySelector('[data-canvas-zoom]'),
    toggleMinimap: root.querySelector('[data-toggle-minimap]'),
    fitCanvas: root.querySelector('[data-fit-canvas]'),
    emptyState: root.querySelector('[data-empty-state]'),
    emptyAction: root.querySelector('[data-empty-action]'),
    connectionStatus: root.querySelector('[data-connection-status]'),
    layoutStatus: root.querySelector('[data-layout-status]'),
    layoutMessage: root.querySelector('[data-layout-message]'),
    layoutRetry: root.querySelector('[data-layout-retry]'),
    layoutSaved: root.querySelector('[data-layout-saved]'),
    connectionRetry: root.querySelector('[data-connection-retry]'),
    connectionDismiss: root.querySelector('[data-connection-dismiss]'),
    resourcePaletteHost: root.querySelector('[data-resource-palette-host]'),
    decompositionStepPickerHost: root.querySelector('[data-decomposition-step-picker-host]'),
    canvasSelectionToolbar: root.querySelector('[data-canvas-selection-toolbar]'),
    canvasSelectionCount: root.querySelector('[data-canvas-selection-count]'),
    canvasSelectionClear: root.querySelector('[data-canvas-selection-clear]'),
    canvasSelectionDone: root.querySelector('[data-canvas-selection-done]'),
    canvasActionToast: root.querySelector('[data-canvas-action-toast]'),
    canvasActionMessage: root.querySelector('[data-canvas-action-message]'),
    canvasActionUndo: root.querySelector('[data-canvas-action-undo]'),
    resourceEditorBackdrop: root.querySelector('[data-resource-editor-backdrop]'),
    resourceEditorHeading: root.querySelector('[data-resource-editor-heading]'),
    resourceEditorKind: root.querySelector('[data-resource-editor-kind]'),
    resourceEditorClose: root.querySelector('[data-resource-editor-close]'),
    resourceEditorInput: root.querySelector('[data-resource-editor-input]'),
    resourceEditorTextarea: root.querySelector('[data-resource-editor-textarea]'),
    resourceEditorError: root.querySelector('[data-resource-editor-error]'),
    resourceEditorDelete: root.querySelector('[data-resource-editor-delete]'),
    resourceEditorSave: root.querySelector('[data-resource-editor-save]'),
    resourceDeleteBackdrop: root.querySelector('[data-resource-delete-backdrop]'),
    resourceDeleteHeading: root.querySelector('[data-resource-delete-heading]'),
    resourceDeleteMessage: root.querySelector('[data-resource-delete-message]'),
    resourceDeleteError: root.querySelector('[data-resource-delete-error]'),
    resourceDeleteCancel: root.querySelector('[data-resource-delete-cancel]'),
    resourceDeleteConfirm: root.querySelector('[data-resource-delete-confirm]'),
  };

  const state = {
    canvas: null,
    canvasLoading: false,
    saving: false,
    error: null,
    connectionStatusDismissed: false,
    sessionStatus: 'checking',
    user: null,
    resourceHydration: createResourceHydrationState(),
    connections: [],
    connectionSaving: false,
    canvasSelection: createCanvasSelection(),
    pendingRemoval: null,
    resourceEditor: createResourceEditorState(),
    resourceDeletion: createResourceDeleteState(),
    workspaceView: parseWorkspaceView(window.location),
    upstream: createUpstreamState(),
  };

  const account = createAccountController({
    root: elements.accountRoot,
    themeController,
    onSwitchAccount() {
      authSession.startLogin({ switchAccount: true });
    },
    onSignOut: handleSignOut,
  });

  let decompositionUseCases = null;
  let decompositionWorkspace = null;
  const boardWorkspace = createBoard({
    host: elements.resourcePaletteHost,
    catalogApi,
    getContext: resourcePaletteContext,
    creationOptions: {
      viewport: elements.canvasViewport,
      getCamera: () => viewportController.getCamera(),
      plan: planResourceInsertion,
      place: placeCanvasResource,
      setDraftLens: (draftLens) => setGeometryInteraction({ draftLens }),
    },
    onOpen() {
      interactionController?.reset();
      account.close();
      decompositionWorkspace?.closeStepPicker({ restoreFocus: false });
    },
  }, {
    mountPoint: root,
    viewport: elements.canvasViewport,
    storage: localStorage,
    readBoardState: () => ({
      accountId: state.user?.id ?? null,
      canvasId: state.canvas?.id ?? null,
      contexts: (state.canvas?.items ?? [])
        .filter((item) => item.kind === CARD_TYPES.CONTEXT)
        .map((item) => ({ id: item.id, title: itemResource(item).title })),
    }),
    canOpen: () => (
      state.workspaceView.mode === WORKSPACE_VIEW_MODES.BOARD
      && Boolean(state.canvas)
      && !canvasInteractionBlocked()
      && interactionController !== null
      && !interactionController.hasActiveInput()
      && elements.accountRoot.querySelector('[data-account-menu]').hidden
    ),
    getContextGeometry: (id) => (
      itemById(id)?.kind === CARD_TYPES.CONTEXT ? geometryIndex.getContextGeometry(id) : null
    ),
    camera: {
      read: () => viewportController.getCamera(),
      fitBounds: (bounds) => viewportController.fitBounds(bounds, { padding: 96, persist: true }),
      restore: (camera) => viewportController.reset(camera, { persist: true }),
    },
  });

  const cardElements = new Map();
  const controls = createCardControls();
  const grid = createBoardGrid(elements.navigationHud, elements.canvasViewport, localStorage);
  const dirtySizes = new Set();
  const layoutState = createLayoutState();
  const measurements = createGlassRenderer
    ? createNodeMeasurements(elements.canvasItems, () => renderScheduler.request({ allItems: true, rebuildGeometry: true }))
    : null;
  const useMembrane = () => Boolean(measurements && state.workspaceView.mode === WORKSPACE_VIEW_MODES.BOARD);
  const upstreamBoard = mountUpstreamBoard(elements.upstreamBoard, {
    onMove: moveUpstreamAction,
  });
  let viewportController = null;
  let interactionController = null;
  let hydrationGeneration = 0;
  let removalTimer = null;
  let previousCardClick = null;
  let canvasPresentation = null;
  let decompositionAddStepElement = null;
  let boardCameraBeforeView = null;

  decompositionWorkspace = createDecompositionWorkspace({
    host: elements.decompositionStepPickerHost,
    catalogApi,
    isStep: (parentId, resource) => (
      decompositionUseCases?.isStep(parentId, resource) === true
    ),
    onAddStep: (parentId, resource) => (
      decompositionUseCases.addStep(parentId, resource)
    ),
    onOpen() {
      interactionController?.reset();
      account.close();
      boardWorkspace.closePalette({ restoreFocus: false });
    },
    onRestoreFocus() {
      decompositionAddStepElement?.focus();
    },
    onExit: closeDecomposition,
  });

  const upstreamWorkspace = Object.freeze({
    activate() {},
    deactivate() {},
    destroy() {},
    handleKeyDown() { return false; },
    isOverlayOpen() { return false; },
    render: renderUpstream,
    update() {},
  });
  function graphNavigation(openView) {
    return (id, { replace }) => {
      // Changing focus is not a workspace transition. Keep the current map and camera.
      const view = openView(id);
      state.workspaceView = view;
      window.history[replace ? 'replaceState' : 'pushState'](
        replace ? {} : { [view.mode + 'Back']: true }, '', workspaceViewUrl(window.location, view),
      );
      return view;
    };
  }
  const graphWorkspaces = {
    [WORKSPACE_VIEW_MODES.DEPENDENCIES]: createDependenciesWorkspace({
      host: elements.dependencies,
      api: actionGraphApi,
      onActionCreated() {
        state.upstream = { ...state.upstream, loaded: false };
      },
      onExit: () => setWorkspaceView(createWorkspaceView()),
      navigate: graphNavigation(openDependenciesView),
    }),
    [WORKSPACE_VIEW_MODES.REQUIREMENTS]: createRequirementsWorkspace({
      host: elements.dependencies,
      api: requirementGraphApi,
      onExit: () => setWorkspaceView(createWorkspaceView()),
      navigate: graphNavigation(openRequirementsView),
    }),
  };
  const workspaceController = createWorkspaceController({
    workspaces: {
      [WORKSPACE_VIEW_MODES.BOARD]: boardWorkspace,
      [WORKSPACE_VIEW_MODES.DECOMPOSITION]: decompositionWorkspace,
      [WORKSPACE_VIEW_MODES.SEQUENCE]: decompositionWorkspace,
      [WORKSPACE_VIEW_MODES.UPSTREAM]: upstreamWorkspace,
      ...graphWorkspaces,
    },
  });

  const thoughtKindPicker = createThoughtKindPicker({
    root: elements.resourceEditorKind,
    onChange(knowledgeKind) {
      state.resourceEditor = changeResourceEditorKnowledgeKind(
        state.resourceEditor,
        knowledgeKind,
      );
      renderResourceEditor();
    },
  });

  function resourceEditorField(resource = state.resourceEditor.resource) {
    if (!resource) return null;
    return CARD_TYPE_CONFIG[resource.kind].multiline
      ? elements.resourceEditorTextarea
      : elements.resourceEditorInput;
  }

  function renderResourceEditor() {
    const editor = state.resourceEditor;
    const resource = editor.resource;
    elements.resourceEditorBackdrop.hidden = (
      !resource || Boolean(state.resourceDeletion.resource)
    );
    elements.resourceEditorKind.hidden = resource?.kind !== 'thought';
    elements.resourceEditorBackdrop.dataset.resourceKind = resource?.kind ?? '';
    if (elements.resourceEditorBackdrop.hidden) thoughtKindPicker.close();
    if (!resource) return;
    thoughtKindPicker.render({
      value: editor.draftKnowledgeKind,
      disabled: editor.saving,
    });

    const config = CARD_TYPE_CONFIG[resource.kind];
    elements.resourceEditorHeading.textContent = `Edit ${resource.kind === 'thought' ? 'thought' : config.label}`;
    elements.resourceEditorDelete.textContent = `Delete ${config.label.toLowerCase()}`;
    elements.resourceEditorInput.hidden = config.multiline;
    elements.resourceEditorTextarea.hidden = !config.multiline;

    const field = resourceEditorField(resource);
    field.maxLength = config.maximumTitleLength;
    if (field.value !== editor.draftTitle) field.value = editor.draftTitle;
    field.disabled = editor.saving;
    elements.resourceEditorClose.disabled = editor.saving;
    elements.resourceEditorDelete.disabled = editor.saving;
    elements.resourceEditorSave.disabled = !canSaveResourceEditor(editor);
    elements.resourceEditorSave.textContent = editor.saving ? 'Saving…' : 'Save';
    elements.resourceEditorError.hidden = !editor.error;
    elements.resourceEditorError.textContent = editor.error?.message ?? '';
  }

  function resourceDeletionMessage(resource) {
    const title = `“${resource.title}”`;
    switch (resource.kind) {
      case CARD_TYPES.THOUGHT:
        return `${title} will be permanently deleted from Flying Thoughts, including its connections. This can’t be undone.`;
      case CARD_TYPES.TASK:
        return `${title} will be permanently deleted from Majom. Its subtasks and task relationships will also be deleted. This can’t be undone.`;
      case CARD_TYPES.ACHIEVEMENT:
        return `${title} will be permanently deleted from Majom. Its requirements will remain, but will no longer belong to this achievement. This can’t be undone.`;
      case CARD_TYPES.REQUIREMENT:
        return `${title} will be permanently deleted from Majom. Its gaps will remain, but will no longer belong to this requirement. This can’t be undone.`;
      case CARD_TYPES.GAP:
        return `${title} will be permanently deleted from Majom and removed from this canvas. This can’t be undone.`;
      default:
        return `${title} will be permanently deleted from Actions and removed from this canvas. This can’t be undone.`;
    }
  }

  function renderResourceDeletion() {
    const deletion = state.resourceDeletion;
    const resource = deletion.resource;
    const isDeleting = deletion.phase === RESOURCE_DELETE_PHASES.DELETING;
    elements.resourceDeleteBackdrop.hidden = !resource;
    if (!resource) return;

    const config = CARD_TYPE_CONFIG[resource.kind];
    elements.resourceDeleteHeading.textContent = `Delete ${config.label.toLowerCase()} permanently?`;
    elements.resourceDeleteMessage.textContent = resourceDeletionMessage(resource);
    elements.resourceDeleteError.hidden = !deletion.error;
    elements.resourceDeleteError.textContent = deletion.error?.message ?? '';
    elements.resourceDeleteCancel.disabled = isDeleting;
    elements.resourceDeleteConfirm.disabled = !canConfirmResourceDeletion(deletion);
    elements.resourceDeleteConfirm.textContent = isDeleting
      ? 'Deleting…'
      : 'Delete permanently';
  }

  function openResourceDeletion() {
    const resource = state.resourceEditor.resource;
    if (!resource || state.resourceEditor.saving) return;
    state.resourceDeletion = confirmResourceDeletion(resource);
    renderResourceEditor();
    renderResourceDeletion();
    window.requestAnimationFrame(() => elements.resourceDeleteCancel.focus());
  }

  function closeResourceDeletion() {
    if (state.resourceDeletion.phase === RESOURCE_DELETE_PHASES.DELETING) return;
    state.resourceDeletion = createResourceDeleteState();
    renderResourceDeletion();
    renderResourceEditor();
    window.requestAnimationFrame(() => elements.resourceEditorDelete.focus());
  }

  function resourceDeletionError(error) {
    if (error?.status === 409) {
      return new Error('This item changed elsewhere. Close the dialog and reopen it before deleting.');
    }
    const detail = error?.payload?.detail;
    return new Error(detail || error?.message || 'Couldn’t delete this item.');
  }

  async function deleteResourcePermanently() {
    if (!canConfirmResourceDeletion(state.resourceDeletion) || state.saving) return;

    if (!await layoutUpdates.whenIdle()) return;
    if (!canConfirmResourceDeletion(state.resourceDeletion) || state.saving) return;

    const resource = state.resourceDeletion.resource;
    state.resourceDeletion = beginResourceDeletion(state.resourceDeletion);
    state.saving = true;
    root.dataset.saving = 'true';
    syncResourceControls();
    renderResourceDeletion();

    try {
      const result = await catalogApi.delete({
        kind: resource.kind,
        resourceId: resource.resource_id,
        version: resource.version,
      });
      const removedIds = new Set(result.removed_item_ids ?? []);
      state.canvas.items = state.canvas.items.filter(
        ({ id }) => !removedIds.has(id),
      );
      state.connections = state.connections.filter((connection) => (
        !removedIds.has(connection.sourceId)
        && !removedIds.has(connection.targetId)
      ));
      if (result.canvas_revision != null) {
        state.canvas.revision = result.canvas_revision;
      }
      state.resourceHydration = removeHydratedResource(
        state.resourceHydration,
        resource.kind,
        resource.resource_id,
      );
      state.resourceEditor = createResourceEditorState();
      state.resourceDeletion = createResourceDeleteState();
      renderResourceEditor();
      renderResourceDeletion();
      renderCanvas();
      showCanvasActionToast('Deleted permanently');
    } catch (error) {
      state.resourceDeletion = failResourceDeletion(
        state.resourceDeletion,
        resourceDeletionError(error),
      );
      renderResourceDeletion();
    } finally {
      state.saving = false;
      delete root.dataset.saving;
      syncResourceControls();
    }
  }

  function openEditor(resource) {
    if (!CARD_TYPE_CONFIG[resource.kind]?.editable) return;
    workspaceController.closeOverlay({ restoreFocus: false });
    interactionController?.reset();
    state.resourceEditor = openResourceEditor(resource);
    renderResourceEditor();
    window.requestAnimationFrame(() => {
      const field = resourceEditorField();
      field?.focus();
      field?.select();
    });
  }

  function closeEditor() {
    if (state.resourceEditor.saving) return;
    state.resourceEditor = createResourceEditorState();
    renderResourceEditor();
  }

  function resourceUpdateError(error) {
    if (error?.status === 409) {
      return new Error('This item changed elsewhere. Your draft has not been saved. Copy it before reloading the page to get the latest version.');
    }
    const fieldError = error?.payload?.knowledge_kind
      ?? error?.payload?.title
      ?? error?.payload?.text;
    if (Array.isArray(fieldError) && fieldError[0]) {
      return new Error(fieldError[0]);
    }
    return new Error(error?.message || 'Couldn’t save this item.');
  }

  async function saveResourceEditor() {
    if (!canSaveResourceEditor(state.resourceEditor)) return;
    const editor = state.resourceEditor;
    const resource = editor.resource;
    state.resourceEditor = beginResourceEditorSave(editor);
    renderResourceEditor();

    try {
      const payload = await catalogApi.update({
        kind: resource.kind,
        resourceId: resource.resource_id,
        ...resourceEditorChanges(editor),
        version: resource.version,
      });
      const updated = payload.resource;
      state.resourceHydration = upsertHydratedResource(
        state.resourceHydration,
        updated,
      );
      state.resourceEditor = createResourceEditorState();
      renderResourceEditor();
      renderCanvas();
    } catch (error) {
      state.resourceEditor = failResourceEditorSave(
        state.resourceEditor,
        resourceUpdateError(error),
      );
      renderResourceEditor();
    }
  }

  function itemById(itemId) {
    return (state.canvas?.items ?? []).find(({ id }) => id === itemId) ?? null;
  }

  function itemResource(item) {
    return getHydratedResource(
      state.resourceHydration,
      item.kind,
      item.resource_id,
    ) ?? findDemoResource(item) ?? resolveResource(item);
  }

  function isDecompositionView() {
    return state.workspaceView.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION;
  }

  function isSequenceView() {
    return state.workspaceView.mode === WORKSPACE_VIEW_MODES.SEQUENCE;
  }

  function isStructuredView() {
    return isDecompositionView() || isSequenceView();
  }

  function buildCanvasPresentation() {
    const items = state.canvas?.items ?? [];
    const boardPresentation = createBoardPresentation({
      items,
    });
    if (isDecompositionView()) {
      return buildDecompositionPresentation({
        items,
        connections: state.connections,
        rootItemId: state.workspaceView.rootItemId,
      }) ?? boardPresentation;
    }
    if (isSequenceView()) {
      return buildSequencePresentation({
        items,
        connections: state.connections,
        rootItemId: state.workspaceView.rootItemId,
        getResource: itemResource,
      }) ?? boardPresentation;
    }
    return boardPresentation;
  }

  function presentationCardGeometry(item) {
    const shape = measurements?.get(item.id);
    if (shape) return shape;
    if (canvasPresentation?.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION) {
      return item.id === canvasPresentation.rootId
        ? DECOMPOSITION_CARD_SIZE.root
        : DECOMPOSITION_CARD_SIZE.step;
    }
    if (canvasPresentation?.mode === WORKSPACE_VIEW_MODES.SEQUENCE) {
      return canvasPresentation.sizes.get(item.id);
    }

    const resource = itemResource(item);
    return canvasCardGeometry(item.kind, resource.title, {
      knowledgeKind: resource.knowledge_kind,
      link: resource.link,
    });
  }

  function getCanvasSelectionCards() {
    return (canvasPresentation?.items ?? state.canvas?.items ?? [])
      .filter(({ kind }) => kind !== CARD_TYPES.CONTEXT)
      .map(item => getCardRect(item.id))
      .filter(Boolean);
  }

  function renderCanvasSelectionMarquee(rectangle) {
    const marquee = elements.canvasSelectionMarquee;
    root.classList.toggle('is-canvas-marquee-active', Boolean(rectangle));
    if (!rectangle) {
      marquee.hidden = true;
      return;
    }

    marquee.hidden = false;
    marquee.style.left = `${rectangle.left}px`;
    marquee.style.top = `${rectangle.top}px`;
    marquee.style.width = `${rectangle.right - rectangle.left}px`;
    marquee.style.height = `${rectangle.bottom - rectangle.top}px`;
  }

  function renderCanvasSelectionUi() {
    const availableIds = new Set(
      (state.canvas?.items ?? []).map(({ id }) => id),
    );
    state.canvasSelection = setCanvasSelectionIds(
      state.canvasSelection,
      [...state.canvasSelection.selectedIds].filter(
        (itemId) => availableIds.has(itemId),
      ),
    );

    const count = state.canvasSelection.selectedIds.size;
    syncNodeEmphasis();
    root.classList.toggle('is-canvas-selection-active', count > 0);
    root.classList.toggle('is-canvas-multiselection-active', count > 1);
    elements.canvasSelectionToolbar.hidden = count === 0;
    elements.canvasSelectionCount.textContent = `${count} selected`;
    const selected = count === 1 && itemById([...state.canvasSelection.selectedIds][0]);
    elements.requirementsLauncher.title = selected?.kind === CARD_TYPES.REQUIREMENT
      ? 'Open selected requirement on the map' : 'Open requirements map';
    cardElements.forEach((element, itemId) => {
      element.classList.toggle(
        'is-canvas-selected',
        state.canvasSelection.selectedIds.has(itemId),
      );
    });
  }

  function clearCanvasSelection() {
    state.canvasSelection = createCanvasSelection();
    renderCanvasSelectionMarquee(null);
    renderCanvasSelectionUi();
  }

  function canvasContentBounds() {
    const boxes = getCanvasSelectionCards();
    if (canvasPresentation?.addStep) {
      boxes.push(canvasPresentation.addStep);
    }
    if (canvasPresentation?.bounds) {
      boxes.push(canvasPresentation.bounds);
    }
    const contextBounds = isStructuredView() ? null : geometryIndex.getBounds();
    if (contextBounds) {
      boxes.push({
        x: contextBounds.left,
        y: contextBounds.top,
        width: contextBounds.right - contextBounds.left,
        height: contextBounds.bottom - contextBounds.top,
      });
    }
    if (!boxes.length) return null;
    const left = Math.min(...boxes.map(({ x }) => x));
    const top = Math.min(...boxes.map(({ y }) => y));
    const right = Math.max(...boxes.map(({ x, width }) => x + width));
    const bottom = Math.max(...boxes.map(({ y, height }) => y + height));

    return {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    };
  }

  function fitCanvasContent({ persist = !isStructuredView() } = {}) {
    const bounds = canvasContentBounds();
    if (bounds) {
      viewportController.fitBounds(bounds, { persist });
    } else {
      viewportController.reset(null, { persist });
    }
  }

  function initialMinimapCollapsed() {
    try {
      const stored = localStorage.getItem(MINIMAP_COLLAPSED_STORAGE_KEY);
      if (stored !== null) return stored === 'true';
    } catch {
      // Storage can be unavailable in private or embedded browser contexts.
    }
    return window.matchMedia('(max-width: 760px)').matches;
  }

  function setMinimapCollapsed(collapsed, { persist = true } = {}) {
    elements.navigationHud.dataset.collapsed = String(collapsed);
    elements.toggleMinimap.setAttribute('aria-expanded', String(!collapsed));
    elements.toggleMinimap.setAttribute(
      'aria-label',
      collapsed ? 'Expand minimap' : 'Collapse minimap',
    );
    elements.toggleMinimap.title = collapsed ? 'Expand minimap' : 'Collapse minimap';
    if (persist) {
      try {
        localStorage.setItem(MINIMAP_COLLAPSED_STORAGE_KEY, String(collapsed));
      } catch {
        // The visual state still works when storage is unavailable.
      }
    }
    if (!collapsed) canvasMinimap.render();
  }

  function renderItemPosition(itemId) {
    const item = itemById(itemId);
    const element = cardElements.get(itemId);
    if (!item || !element) return;
    const position = getCardRect(itemId);
    if (!position) return;
    element.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
    if (!isStructuredView()) controls.sync(element, position);
    if (grid.focusedId === itemId) grid.showDetail(position, viewportController.getCamera());
  }

  function topCardZIndex() {
    return [...cardElements.values()].reduce(
      (maximum, element) => Math.max(
        maximum,
        Number(element.style.zIndex) || 2,
      ),
      2,
    );
  }

  function bringCardToFront(element) {
    element.style.zIndex = String(topCardZIndex() + 1);
  }

  function getCardRect(itemId) {
    const item = itemById(itemId);
    if (!item || item.kind === CARD_TYPES.CONTEXT) return null;
    const element = cardElements.get(itemId);
    const geometry = presentationCardGeometry(item);
    const card = !geometry.appearance && element?.querySelector('.canvas-card');
    const size = {
      width: card?.offsetWidth || geometry.width,
      height: card?.offsetHeight || geometry.height,
    };
    const rect = isStructuredView()
      ? { ...resolvePresentationPosition(canvasPresentation, item), ...size }
      : resolveBoardRect(layoutState.resolve(item), size);
    return geometry.appearance
      ? { id: itemId, ...geometry, ...rect, zIndex: Number(element?.style.zIndex || 2) }
      : { id: itemId, ...rect };
  }

  const geometryIndex = createGeometryIndex();
  const geometryRenderer = createGeometryCanvasRenderer({
    canvas: elements.geometryCanvas,
    glass: createGlassRenderer?.(elements.glassCanvas, () =>
      renderScheduler.request({ repaintGeometry: true })),
    getPalette: () => readGeometryPalette(elements.canvas),
  });
  const canvasMinimap = createCanvasMinimap({
    canvas: elements.canvasMinimap,
    onNavigate(point) {
      viewportController?.centerAtWorldPoint(point);
    },
  });
  const geometryInteraction = {
    hoveredContextId: null,
    activeContextId: null,
    dropTargetContextId: null,
  };

  function setGeometryInteraction(patch) {
    Object.assign(geometryInteraction, patch);
    geometryRenderer.setInteraction(geometryInteraction);
    renderScheduler.request({ repaintGeometry: true });
  }

  let hoveredId = null;
  function syncNodeEmphasis() {
    if (!useMembrane()) return;
    const activeIds = new Set(state.canvasSelection.selectedIds);
    if (hoveredId) activeIds.add(hoveredId);
    if (links.editor) activeIds.add(links.editor.sourceId);
    setGeometryInteraction({ activeIds });
  }

  function renderableConnections() {
    const mountedItemIds = new Set((state.canvas?.items ?? []).map(({ id }) => id));
    return buildRenderableConnections(
      state.connections.filter(({ kind }) => kind === ConnectionKind.RELATED),
      links.renderState,
    ).filter(({ sourceId, targetId }) => (
      mountedItemIds.has(sourceId) && mountedItemIds.has(targetId)
    ));
  }

  function rebuildGeometryScene() {
    const presentation = canvasPresentation ?? buildCanvasPresentation();
    const connections = resolvePresentationConnections(
      presentation,
      renderableConnections(),
    );
    const scene = buildGeometryScene({
      membrane: useMembrane(),
      items: isStructuredView() ? presentation.items : presentation.items.map(layoutState.resolve),
      connections,
      getCardRect,
      getContextTitle: (contextItem) => itemResource(contextItem).title,
      contextKind: CARD_TYPES.CONTEXT,
      decomposition: presentation.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION
        ? {
            rootId: presentation.rootId,
            childIds: presentation.childIds,
            addStepRect: presentation.addStep,
          }
        : null,
      sequence: presentation.mode === WORKSPACE_VIEW_MODES.SEQUENCE
        ? { steps: presentation.steps }
        : null,
    });
    geometryIndex.setScene(scene);
    geometryRenderer.setScene(scene);
    canvasMinimap.setScene(scene);
  }

  const renderScheduler = createCanvasRenderScheduler({
    requestFrame: window.requestAnimationFrame.bind(window),
    cancelFrame: window.cancelAnimationFrame.bind(window),
    onFlush({
      allItems,
      itemIds,
      rebuildGeometry,
      repaintGeometry,
    }) {
      // Apply the last pointer sample before reading contours for links and regions.
      dirtySizes.forEach(applyCardSize);
      dirtySizes.clear();
      if (allItems) {
        (canvasPresentation?.items ?? state.canvas?.items ?? [])
          .forEach(({ id }) => renderItemPosition(id));
      } else {
        itemIds.forEach(renderItemPosition);
      }
      if (rebuildGeometry) rebuildGeometryScene();
      if (rebuildGeometry || repaintGeometry) geometryRenderer.render();
    },
  });

  const linkBar = root.querySelector('[data-link-session]');
  let previewTarget = null;
  let restoreMinimap = false;
  const links = createConnectionSession({
    canStart: id => Boolean(cardElements.has(id) && !canvasInteractionBlocked()
      && !isStructuredView() && !layoutUpdates.isBusy()),
    getTargets: id => getOutgoingTargetIds(state.connections, id, ConnectionKind.RELATED),
    onStart() {
      restoreMinimap = elements.navigationHud.dataset.collapsed === 'false';
      if (restoreMinimap) setMinimapCollapsed(true, { persist: false });
      clearCanvasSelection();
      account.close();
      workspaceController.closeOverlay({ restoreFocus: false });
    },
    onChange: renderConnectionUi,
    onPreview(hit) {
      previewTarget?.classList.remove('is-link-target');
      previewTarget = hit?.targetId ? cardElements.get(hit.targetId) : null;
      previewTarget?.classList.add('is-link-target');
      setGeometryInteraction({ linkPreview: hit });
    },
    onLimit: () => showCanvasActionToast(`You can create up to ${MAX_CONNECTIONS_PER_ITEM} connections.`),
    save: update => connectionUpdates.enqueue(update),
  });

  viewportController = createCanvasViewportController({
    viewport: elements.canvasViewport,
    world: elements.canvasWorld,
    onRender(camera) {
      controls.setScale(camera.scale);
      elements.canvasViewport.style.setProperty('--link-inverse-scale', String(1 / camera.scale));
      links.preview(null);
      syncCanvasGrid(elements.canvasViewport, camera, window.devicePixelRatio, !isStructuredView());
      geometryRenderer.setCamera(camera);
      const bounds = elements.canvasViewport.getBoundingClientRect();
      canvasMinimap.setView({
        camera,
        viewport: { width: bounds.width, height: bounds.height },
      });
      elements.canvasZoom.textContent = `${Math.round(camera.scale * 100)}%`;
      renderScheduler.request({ repaintGeometry: true });
    },
    onCommit(camera) {
      if (!isStructuredView()) {
        saveCanvasCamera(localStorage, state.user?.id, camera);
      }
    },
  });

  function resizeGeometryCanvas() {
    const bounds = elements.canvasViewport.getBoundingClientRect();
    canvasMinimap.setView({ viewport: { width: bounds.width, height: bounds.height } });
    geometryRenderer.resize(
      bounds.width,
      bounds.height,
      window.devicePixelRatio || 1,
    );
  }

  const geometryResizeObserver = new ResizeObserver(resizeGeometryCanvas);
  geometryResizeObserver.observe(elements.canvasViewport);
  resizeGeometryCanvas();
  themeController.subscribe(() => {
    renderScheduler.request({ repaintGeometry: true });
    canvasMinimap.render();
  });

  function canvasInteractionBlocked() {
    return canvasNavigationBlocked() || links.active() || state.connectionSaving;
  }

  function canvasNavigationBlocked() {
    return Boolean(
      state.sessionStatus !== 'authenticated'
      || state.canvasLoading
      || !currentWorkspaceSurface().showCanvas
      || workspaceController.isOverlayOpen()
      || state.saving
      || state.resourceEditor.resource
      || state.resourceDeletion.resource
    );
  }

  function beginCanvasMarquee({ additive }) {
    if (isStructuredView()) {
      return { previousIds: new Set(), baseIds: new Set(), disabled: true };
    }
    const previousIds = new Set(state.canvasSelection.selectedIds);
    const baseIds = additive ? new Set(previousIds) : new Set();
    state.canvasSelection = setCanvasSelectionIds(
      state.canvasSelection,
      baseIds,
    );
    renderCanvasSelectionUi();
    return { previousIds, baseIds };
  }

  function moveCanvasMarquee(rectangle, context) {
    if (context?.disabled) return;
    const intersectingIds = selectCardsInRectangle(
      getCanvasSelectionCards(),
      rectangle,
    );
    state.canvasSelection = setCanvasSelectionIds(
      state.canvasSelection,
      [...context.baseIds, ...intersectingIds],
    );
    renderCanvasSelectionMarquee(rectangle);
    renderCanvasSelectionUi();
  }

  function finishCanvasMarquee(context, { cancelled }) {
    if (context?.disabled) return;
    renderCanvasSelectionMarquee(null);
    if (cancelled) {
      state.canvasSelection = setCanvasSelectionIds(
        state.canvasSelection,
        context.previousIds,
      );
    }
    renderCanvasSelectionUi();
  }

  function updateCanvasSelection(selection) {
    state.canvasSelection = selection;
    renderCanvasSelectionUi();
  }

  const layoutUpdates = createLayoutUpdateQueue({
    layout: layoutState,
    persist: changes => api.updateLayout({ baseRevision: state.canvas.revision, changes }),
    onCommit(batch, result) {
      for (const change of batch) {
        const item = itemById(change.itemId);
        if (item) Object.assign(item, layoutPatch(change));
      }
      state.canvas.revision = result.revision;
    },
    async fetchSnapshot() {
      const snapshot = await api.getCanvas();
      await interactionController.whenGestureEnds();
      return snapshot;
    },
    applySnapshot(snapshot) {
      const result = layoutState.reconcile(state.canvas.items, snapshot.items);
      state.canvas = snapshot;
      state.connections = (snapshot.connections ?? []).map(normalizeConnection);
      void loadResources();
      if (result.removed) showCanvasActionToast('A moved item or its context was removed elsewhere.');
      return result;
    },
    onBusyChange(busy) {
      root.toggleAttribute('data-layout-saving', busy);
      renderConnectionUi();
    },
    onInvalid(batch) {
      for (const { itemId, width, positionAnchor } of batch) {
        if (width !== undefined || positionAnchor) dirtySizes.add(itemId);
      }
      renderScheduler.request({ items: batch.map(change => change.itemId), rebuildGeometry: true });
      showCanvasActionToast('The last layout change was rejected.');
    },
    onPause(problem) {
      elements.layoutStatus.hidden = !problem;
      if (!problem) return;
      const conflict = problem.type === 'conflict';
      elements.layoutMessage.textContent = conflict
        ? 'Layout changed elsewhere. Which changes should be kept?'
        : 'Layout changes not saved.';
      elements.layoutSaved.hidden = !conflict;
      elements.layoutRetry.textContent = conflict ? 'Keep mine' : 'Retry';
    },
  });
  elements.layoutRetry.addEventListener('click', () => layoutUpdates.resume());
  elements.layoutSaved.addEventListener('click', () => {
    layoutUpdates.resume({ useSaved: true });
    renderCanvas();
  });

  const connectionUpdates = createConnectionUpdateQueue({
    async persist({ sourceItemId, targetItemIds }) {
      if (!state.canvas) return null;
      return api.replaceConnections({
        sourceItemId,
        baseRevision: state.canvas.revision,
        targetItemIds,
      });
    },

    onCommit(result, { sourceItemId }) {
      if (!state.canvas || !result) return;
      state.canvas.revision = result.revision;
      state.connections = [
        ...state.connections.filter((connection) => (
          connection.sourceId !== sourceItemId
          || connection.kind !== ConnectionKind.RELATED
        )),
        ...(result.connections ?? []).map(normalizeConnection),
      ];
    },

    onBusyChange(busy) {
      state.connectionSaving = busy;
      root.toggleAttribute('data-connection-saving', busy);
      if (!busy) links.settle();
      syncResourceControls();
    },

    async onError(error) {
      if (error.status === 409) {
        await loadCanvas();
        showCanvasActionToast(
          'Canvas changed elsewhere. Connections were refreshed.',
        );
        return;
      }

      showCanvasActionToast(error.message || 'Couldn’t update connections.');
    },
  });

  function setCanvasSaving(saving) {
    state.saving = Boolean(saving);
    if (state.saving) root.dataset.saving = 'true';
    else delete root.dataset.saving;
    syncResourceControls();
  }

  decompositionUseCases = createDecompositionUseCases({
    getSnapshot: () => ({
      canvas: state.canvas,
      connections: state.connections,
    }),
    findItem: canvasItemForResource,
    placeResource: placeCanvasResource,
    replaceRelations: (payload) => api.replaceRelations(payload),
    commitRelations({ parentId, result }) {
      state.canvas.revision = result.revision;
      state.connections = [
        ...state.connections.filter((connection) => !(
          connection.sourceId === parentId
          && connection.kind === ConnectionKind.DECOMPOSES
        )),
        ...(result.connections ?? []).map(normalizeConnection),
      ];
    },
    waitForIdle: () => layoutUpdates.whenIdle(),
    isBusy: () => state.saving || layoutUpdates.isBusy(),
    setBusy: setCanvasSaving,
    onChanged() {
      renderCanvas();
      window.requestAnimationFrame(() => fitCanvasContent({ persist: false }));
    },
    onConflict: () => loadCanvas(),
    onError(error) {
      showCanvasActionToast(error.message || 'Couldn’t add this step.');
    },
  });

  function currentWorkspaceSurface() {
    return deriveWorkspaceSurface({
      authenticated: state.sessionStatus === 'authenticated',
      mode: state.workspaceView.mode,
    });
  }

  function syncResourceControls(surface = currentWorkspaceSurface()) {
    elements.resourcePaletteHost.hidden = !surface.showResourcePalette || Boolean(links.editor?.pinned);
    const disabled = (
      state.sessionStatus !== 'authenticated'
      || state.canvasLoading
      || state.saving
      || state.connectionSaving
      || links.active()
      || layoutUpdates.isBusy()
    );
    boardWorkspace.setDisabled(disabled || !surface.showResourcePalette);
    decompositionWorkspace.setDisabled(disabled || !surface.showStepPicker);
  }

  function rebuildConnectionLayer() {
    renderScheduler.request({ rebuildGeometry: true });
  }

  function finishLinkSession() {
    interactionController.cancelActiveGesture();
    links.close();
    elements.canvasViewport.focus({ preventScroll: true });
  }

  linkBar.querySelector('[data-link-done]').addEventListener('click', finishLinkSession);
  linkBar.querySelector('[data-link-source]').addEventListener('click', () => {
    const rect = getCardRect(links.editor?.sourceId);
    if (rect) viewportController.centerAtWorldPoint({
      x: rect.x + rect.width / 2, y: rect.y + rect.height / 2,
    });
  });

  function renderConnectionUi() {
    const { editor } = links;
    syncNodeEmphasis();
    root.classList.toggle('is-connection-editing', Boolean(editor));
    if (!editor && restoreMinimap) {
      setMinimapCollapsed(false, { persist: false });
      restoreMinimap = false;
    }
    linkBar.hidden = !editor?.pinned;
    if (editor?.pinned) {
      const item = itemById(editor.sourceId);
      linkBar.querySelector('[data-link-name]').textContent = item ? itemResource(item).title : '';
      linkBar.querySelector('[data-link-count]').textContent = String(editor.selectedTargetIds.size);
    }
    cardElements.forEach((position, id) => {
      const source = editor?.sourceId === id;
      position.classList.toggle('is-connection-source', source);
      position.classList.toggle('is-connection-selected', Boolean(editor?.selectedTargetIds.has(id)));
      const activeHandle = position.querySelector('.is-link-origin');
      if (activeHandle) activeHandle.classList.remove('is-link-origin');
      if (source) position.querySelector(`[data-connection-handle="${editor.anchor}"]`)?.classList.add('is-link-origin');
      const externalLink = position.querySelector('a');
      if (externalLink) externalLink.inert = Boolean(editor);
      if (editor?.pinned && !source) {
        position.tabIndex = 0;
        position.setAttribute('role', 'button');
        position.setAttribute('aria-pressed', String(editor.selectedTargetIds.has(id)));
      } else {
        position.removeAttribute('tabindex');
        position.removeAttribute('role');
        position.removeAttribute('aria-pressed');
      }
    });
    syncResourceControls();
    rebuildConnectionLayer();
  }

  function insertionGeometry(resource, snap) {
    if (resource.kind === CARD_TYPES.CONTEXT) return EMPTY_CONTEXT_GEOMETRY;
    if (useMembrane()) {
      const appearance = resolveNodeAppearance(resource.kind, resource.knowledge_kind);
      return measurements.candidate(resource, appearance, snap);
    }
    const size = canvasCardGeometry(resource.kind, resource.title, {
      knowledgeKind: resource.knowledge_kind, link: resource.link,
    });
    return snap ? gridAutoSize(size) : size;
  }

  function planResourceInsertion(resource, anchor = null) {
    const bounds = elements.canvasViewport.getBoundingClientRect();
    const snap = !isStructuredView() && grid.snapEnabled();
    const candidateGeometry = insertionGeometry(resource, snap);
    const { width, height } = candidateGeometry;
    const items = state.canvas?.items ?? [];
    const populated = new Set(items.map(item => layoutState.resolve(item).context_item_id));
    const obstacles = items.filter(item => !populated.has(item.id)).map(item =>
      getCardRect(item.id) ?? { id: item.id, ...resolveBoardRect(layoutState.resolve(item), EMPTY_CONTEXT_GEOMETRY) });
    const center = anchor?.worldPoint ?? viewportController.clientToWorld({
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
    });
    if (anchor || snap) {
      const source = anchor?.sourceItemId && getCardRect(anchor.sourceItemId);
      let left = center.x - width / 2;
      if (source) {
        const rightEdge = viewportController.clientToWorld({ x: bounds.right, y: bounds.top }).x;
        const after = source.x + source.width + 80;
        left = after + width <= rightEdge ? after : source.x - 80 - width;
      }
      const rect = resolveCollisionFreePosition({
        candidate: {
          width, height, x: left,
          y: (source ? source.y + source.height / 2 : center.y) - height / 2,
        },
        obstacles, gap: CANVAS_INSERTION_GAP, snap,
      });
      return {
        position: { x: rect.x, y: rect.y }, geometry: candidateGeometry, movedExisting: [],
        ...(snap && { center: centerOf(rect) }),
      };
    }
    const insertion = planCanvasInsertion({
      candidate: {
        id: resourceKey(resource.kind, resource.resource_id),
        x: center.x - candidateGeometry.width / 2,
        y: center.y - candidateGeometry.height / 2,
        width: candidateGeometry.width,
        height: candidateGeometry.height,
      },
      obstacles,
      gap: CANVAS_INSERTION_GAP,
    });

    return {
      position: insertion.position,
      movedExisting: insertion.moved.map(({ id, x, y }) => {
        const item = layoutState.resolve(itemById(id));
        if (!isCentered(item)) return { itemId: id, x, y };
        const size = getCardRect(id) ?? EMPTY_CONTEXT_GEOMETRY;
        return { itemId: id, ...centerOf({ ...size, x, y }), positionAnchor: 'center' };
      }),
    };
  }

  function syncWorkspaceChrome(surface = currentWorkspaceSurface()) {
    const membrane = Boolean(measurements && surface.showBoardTools);
    root.classList.toggle('is-membrane', membrane);
    elements.glassCanvas.hidden = !membrane;
    elements.canvas.hidden = !surface.showCanvas;
    elements.upstream.hidden = !surface.showUpstream;
    elements.dependencies.hidden = !surface.showDependencies;
    elements.accountRoot.inert = surface.showDependencies;
    if (!surface.showCanvas) {
      elements.decompositionHeader.hidden = true;
      elements.connectionStatus.hidden = true;
      root.classList.remove('is-decomposition-view', 'is-sequence-view');
    }
    elements.navigationHud.hidden = !surface.showCanvas;
    grid.setBoard(surface.showBoardTools);
    elements.decompositionStepPickerHost.hidden = !surface.showStepPicker;
    elements.workspaceLaunchers.hidden = !surface.showBoardTools;
    elements.structuredViewNav.hidden = !(
      surface.showDecompositionTools || surface.showSequenceTools
    );
    elements.openDecomposition.toggleAttribute(
      'aria-current',
      surface.showDecompositionTools,
    );
    elements.openSequence.toggleAttribute(
      'aria-current',
      surface.showSequenceTools,
    );
    syncResourceControls(surface);
  }

  function renderUpstream() {
    if (elements.upstreamSearch.value !== state.upstream.query) {
      elements.upstreamSearch.value = state.upstream.query;
    }
    elements.upstreamSearchClear.hidden = !state.upstream.query;
    upstreamBoard.render({
      ...state.upstream,
      saving: state.saving,
    });
  }

  function renderWorkspace() {
    workspaceController.activate(state.workspaceView);
    const surface = currentWorkspaceSurface();
    syncWorkspaceChrome(surface);
    if (surface.showUpstream || surface.showDependencies) {
      workspaceController.render();
      return;
    }
    renderCanvas();
  }

  function ensureWorkspaceData({ force = false } = {}) {
    const surface = currentWorkspaceSurface();
    if (surface.showDependencies) return graphWorkspaces[state.workspaceView.mode].ensureLoaded({ force });
    if (surface.showUpstream && !state.upstream.loading && (force || !state.upstream.loaded)) {
      return loadUpstream();
    }
    if (surface.showCanvas && !state.canvasLoading && (force || !state.canvas)) {
      return loadCanvas();
    }
  }

  async function loadUpstream() {
    if (state.sessionStatus !== 'authenticated') return;
    state.upstream = beginUpstreamLoad(state.upstream);
    renderWorkspace();
    try {
      const payload = await upstreamApi.list();
      state.upstream = completeUpstreamLoad(
        state.upstream,
        payload.results,
      );
    } catch (error) {
      state.upstream = failUpstreamLoad(state.upstream, error);
    } finally {
      renderWorkspace();
    }
  }

  async function moveUpstreamAction({ actionId, stage, position }) {
    if (state.saving) return;
    const action = state.upstream.items.find(({ id }) => id === actionId);
    if (!action) return;
    const previous = state.upstream;
    state.saving = true;
    state.upstream = moveUpstreamItem(
      state.upstream,
      { actionId, stage, position },
    );
    renderWorkspace();
    try {
      const payload = await upstreamApi.move({
        actionId,
        stage,
        position,
        baseRevision: action.revision,
      });
      state.upstream = completeUpstreamLoad(
        state.upstream,
        payload.results,
      );
    } catch (error) {
      if (error.status === 409) {
        await loadUpstream();
        showCanvasActionToast('Actions changed elsewhere. Board refreshed.');
      } else {
        state.upstream = failUpstreamLoad(previous, error);
        showCanvasActionToast(error.message || 'Couldn’t move action.');
      }
    } finally {
      state.saving = false;
      renderWorkspace();
    }
  }

  function renderSession() {
    const surface = deriveAppSurface(state.sessionStatus);
    const { checking } = surface;

    elements.guestLanding.hidden = !surface.showGuestLanding;
    elements.guestSignIn.disabled = checking;
    elements.guestSignIn.textContent = checking ? 'Checking…' : 'Sign in';
    elements.guestStatus.textContent = state.error?.message ?? 'Uses your Majom ID';
    elements.guestStatus.classList.toggle('is-error', Boolean(state.error));
    syncWorkspaceChrome();
    account.setSession({ status: state.sessionStatus, user: state.user });
  }

  function registerCardClick(itemId, timestamp, control = 'card') {
    const previous = previousCardClick;
    const isDoubleClick = Boolean(
      previous
      && previous.itemId === itemId
      && previous.control === control
      && timestamp - previous.timestamp <= CARD_DOUBLE_CLICK_WINDOW_MS
    );

    previousCardClick = isDoubleClick
      ? null
      : { itemId, timestamp, control };
    return isDoubleClick;
  }

  function findCardDropTarget(item) {
    const rect = getCardRect(item.id);
    if (!rect) return null;
    return geometryIndex.hitTestContext(
      {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
      },
      { excludeContextItemId: layoutState.resolve(item).context_item_id },
    );
  }

  function getCardDragDescriptor(itemId) {
    if (isStructuredView()) return null;
    const item = itemById(itemId);
    if (!item) return null;
    const selectionIncludesItem = state.canvasSelection.selectedIds.has(item.id);
    const movingItems = selectionIncludesItem
      ? state.canvas.items.filter(({ id }) => (
          state.canvasSelection.selectedIds.has(id)
        ))
      : [item];
    return {
      kind: 'card',
      primaryItemId: item.id,
      clickItemId: item.id,
      movingIds: movingItems.map(({ id }) => id),
    };
  }

  function getContextDragDescriptor(hit, event) {
    const movingIds = hit.isEmpty
      ? [hit.contextItemId]
      : event.shiftKey
        ? hit.allMemberIds
        : hit.islandMemberIds;
    return {
      kind: 'context',
      isEmpty: hit.isEmpty,
      contextItemId: hit.contextItemId,
      clickItemId: hit.contextItemId,
      movingIds: movingIds.filter((itemId) => Boolean(itemById(itemId))),
    };
  }

  function getCanvasItemPosition(itemId) {
    const item = itemById(itemId);
    if (!item) return null;
    const current = layoutState.resolve(item);
    const rect = getCardRect(itemId) ?? resolveBoardRect(current, EMPTY_CONTEXT_GEOMETRY);
    return moveOrigin(current, rect);
  }

  function previewCanvasItemPositions(positions, snapId) {
    grid.focus(snapId);
    for (const change of positions) {
      if ((change.positionAnchor === 'center') !== isCentered(layoutState.resolve(itemById(change.itemId)))) {
        dirtySizes.add(change.itemId);
      }
    }
    layoutState.setPreview(positions);
    renderScheduler.request({
      items: positions.map(({ itemId }) => itemId),
      rebuildGeometry: true,
    });
  }

  function startCanvasItemsDrag(descriptor) {
    descriptor.movingIds.forEach((itemId) => {
      const element = cardElements.get(itemId);
      if (element) bringCardToFront(element);
      element?.classList.add('is-dragging');
    });
    if (descriptor.kind === 'context') {
      setGeometryInteraction({ activeContextId: descriptor.contextItemId });
    }
  }

  function moveCanvasItemsDrag(descriptor) {
    if (descriptor.kind !== 'card') return;
    const item = itemById(descriptor.primaryItemId);
    const target = item ? findCardDropTarget(item) : null;
    setGeometryInteraction({
      dropTargetContextId: target?.contextItemId ?? null,
    });
  }

  function dropCanvasItems(descriptor, changes) {
    if (descriptor.kind === 'card') {
      const primaryItem = itemById(descriptor.primaryItemId);
      const target = primaryItem ? findCardDropTarget(primaryItem) : null;
      if (target) {
        descriptor.movingIds.forEach((itemId) => {
          const movedItem = itemById(itemId);
          if (
            !movedItem
            || movedItem.kind === CARD_TYPES.CONTEXT
            || layoutState.resolve(movedItem).context_item_id === target.contextItemId
          ) return;
          const change = changes.find(({ itemId: id }) => id === itemId);
          if (change) change.contextItemId = target.contextItemId;
        });
      }
    }
    previousCardClick = null;
    layoutUpdates.enqueueMany(changes);
  }

  function finishCanvasItemsDrag(descriptor, { cancelled }) {
    grid.focus(null);
    layoutState.clearPreview();
    if (cancelled) descriptor.movingIds.forEach(id => dirtySizes.add(id));
    renderScheduler.request({ items: descriptor.movingIds, rebuildGeometry: true });
    descriptor.movingIds.forEach((itemId) => {
      cardElements.get(itemId)?.classList.remove('is-dragging');
    });
    setGeometryInteraction({
      activeContextId: null,
      dropTargetContextId: null,
    });
  }

  function handleCanvasItemClick(itemId, timestamp) {
    if (!registerCardClick(itemId, timestamp)) return;
    const item = itemById(itemId);
    if (!item) return;
    const resource = getHydratedResource(
      state.resourceHydration,
      item.kind,
      item.resource_id,
    );
    if (resource && CARD_TYPE_CONFIG[item.kind]?.editable) openEditor(resource);
  }

  function isCentered(item) {
    return item.position_anchor === 'center';
  }

  function applyCardSize(id) {
    const position = cardElements.get(id);
    const item = itemById(id);
    if (!position || !item || isStructuredView()) return;
    const current = layoutState.resolve(item);
    const size = manualSize(current);
    const appearance = measurements?.get(id)?.appearance
      ?? (position.dataset.lens && resolveNodeAppearance(item.kind, itemResource(item).knowledge_kind));
    const clamped = size && clampCardSize(size, appearance);
    position.toggleAttribute('data-manual-size', Boolean(size));
    if (position.dataset.lens) measurements.setSize(id, clamped, isCentered(current));
    else sizeRectangularCard(position, clamped, isCentered(current));
  }

  function scheduleSize(id, dragging) {
    cardElements.get(id)?.classList.toggle('is-resizing', dragging);
    dirtySizes.add(id);
    renderScheduler.request({ items: [id], rebuildGeometry: true });
  }

  function commitSize(id, change) {
    grid.focus(null);
    layoutUpdates.enqueue(change);
    scheduleSize(id, false);
  }

  function resetSize(id) {
    const item = itemById(id);
    if (!item) return;
    const current = layoutState.resolve(item);
    if (manualSize(current)) commitSize(id, resetCardSize(current));
  }

  interactionController = createCanvasInteractionController({
    viewport: elements.canvasViewport,
    clientToWorld: (point) => viewportController.clientToWorld(point),
    hitTestContextHandle: (point) => geometryIndex.hitTestContextHandle(point),
    links,
    isSnapEnabled: grid.snapEnabled,
    resize: {
      describe(id) {
        const selected = state.canvasSelection.selectedIds;
        if (state.workspaceView.mode !== WORKSPACE_VIEW_MODES.BOARD
          || selected.size !== 1 || !selected.has(id)) return null;
        const rect = getCardRect(id);
        const current = layoutState.resolve(itemById(id));
        const pending = dirtySizes.has(id) && manualSize(current);
        return rect && {
          itemId: id,
          rect: pending ? { ...rect, ...resolveBoardRect(current, pending) } : rect,
          anchor: current.position_anchor,
          symmetric: isCentered(current) || grid.snapEnabled(),
        };
      },
      preview(id, change, snap) {
        grid.focus(snap ? id : null);
        layoutState.setPreview([change]);
        scheduleSize(id, true);
      },
      cancel(id) {
        grid.focus(null);
        layoutState.clearPreview();
        scheduleSize(id, false);
      },
      commit: commitSize,
      reset: resetSize,
      click(id, timestamp) {
        if (registerCardClick(id, timestamp, 'resize')) resetSize(id);
      },
    },
    isBlocked: canvasNavigationBlocked,
    canSelect: () => !isStructuredView() && !links.active() && !state.connectionSaving,
    canHandleKeyboard: () => (
      elements.accountRoot.querySelector('[data-account-menu]').hidden
    ),
    hasNavigationFocus: () => document.activeElement === elements.canvasViewport,
    getSelection: () => state.canvasSelection,
    onSelectionChange: updateCanvasSelection,
    getSelectableIds: () => getCanvasSelectionCards().map(({ id }) => id),
    getCardDragDescriptor,
    getContextDragDescriptor,
    getItemPosition: getCanvasItemPosition,
    previewItemPositions: previewCanvasItemPositions,
    onItemDragStart: startCanvasItemsDrag,
    onItemDragMove: moveCanvasItemsDrag,
    onItemDrop: dropCanvasItems,
    onInteractionReset() {
      previousCardClick = null;
    },
    onItemFinish: finishCanvasItemsDrag,
    onItemClick: handleCanvasItemClick,
    onContextRequest({ clientPoint, worldPoint, cardId }) {
      if (canvasInteractionBlocked() || state.workspaceView.mode !== WORKSPACE_VIEW_MODES.BOARD) return;
      const source = cardId && itemById(cardId);
      if (source && getOutgoingTargetIds(state.connections, source.id, ConnectionKind.RELATED)
        .length >= MAX_CONNECTIONS_PER_ITEM) {
        showCanvasActionToast(`You can create up to ${MAX_CONNECTIONS_PER_ITEM} connections.`);
        return;
      }
      const contextItemId = source
        ? layoutState.resolve(source).context_item_id
        : geometryIndex.hitTestContext(worldPoint)?.contextItemId;
      const context = contextItemId && itemById(contextItemId);
      boardWorkspace.openCreationMenu({
        clientPoint, worldPoint, contextItemId,
        contextTitle: context && itemResource(context).title,
        sourceItemId: source?.id,
      });
    },
    getCamera: () => viewportController.getCamera(),
    onPanBy: (dx, dy) => viewportController.panBy(dx, dy),
    onPanPreview: camera => viewportController.reset(camera),
    onCameraCommit: () => viewportController.commit(),
    onPanCancel: (camera) => viewportController.reset(camera, { persist: false }),
    onMarqueeStart: beginCanvasMarquee,
    onMarqueeMove: moveCanvasMarquee,
    onMarqueeFinish: finishCanvasMarquee,
    onContextHover: (contextItemId) => {
      setGeometryInteraction({ hoveredContextId: contextItemId });
    },
    onWheelZoom: (deltaY, point) => {
      viewportController.zoomByWheel(deltaY, point, { persist: false });
    },
  });

  function resourceIsOnCanvas(resource) {
    return (state.canvas?.items ?? []).some(
      (item) => (
        item.kind === resource.kind
        && item.resource_id === resource.resource_id
      ),
    );
  }

  function canvasItemForResource(resource) {
    return (state.canvas?.items ?? []).find((item) => (
      item.kind === resource.kind
      && item.resource_id === resource.resource_id
    )) ?? null;
  }

  function resourcePaletteContext(anchor = null) {
    return {
      key: anchor ? 'board:existing' : 'board',
      existingOnly: Boolean(anchor),
      allowedKinds: anchor?.contextItemId || anchor?.sourceItemId
        ? SEARCHABLE_CARD_TYPES.filter(kind => kind !== CARD_TYPES.CONTEXT)
        : SEARCHABLE_CARD_TYPES,
      addedLabel: 'Added',
      isAdded: resourceIsOnCanvas,
      placeLabel: (resource) => `Add ${resource.title} to canvas`,
      place: (resource) => placeCanvasResource(resource, anchor),
    };
  }

  async function placeCanvasResource(resource, anchor = null) {
    if (!resource) return null;
    const existing = canvasItemForResource(resource);
    if (existing) return existing;
    if (state.saving) throw new Error('The canvas is busy. Try again.');

    setCanvasSaving(true);
    try {
      const insertion = planResourceInsertion(resource, anchor);
      if (insertion.movedExisting.length > 0) {
        const layoutResult = await api.updateLayout({
          baseRevision: state.canvas.revision,
          changes: insertion.movedExisting,
        });
        state.canvas.revision = layoutResult.revision;
        insertion.movedExisting.forEach((change) => {
          const item = itemById(change.itemId);
          if (item) Object.assign(item, layoutPatch(change));
        });
      }

      const result = await api.addItem({
        kind: resource.kind,
        resource_id: resource.resource_id,
        ...(insertion.center ? { ...insertion.center, position_anchor: 'center' } : insertion.position),
        ...(anchor?.contextItemId ? { context_item_id: anchor.contextItemId } : {}),
        ...(anchor?.sourceItemId ? { source_item_id: anchor.sourceItemId } : {}),
      });
      state.canvas.revision = result.revision;
      state.canvas.items.push(result.item);
      if (result.connection) state.connections.push(normalizeConnection(result.connection));
      state.resourceHydration = upsertHydratedResource(
        state.resourceHydration,
        resource,
      );
      renderCanvas();
      return result.item;
    } finally {
      setCanvasSaving(false);
    }
  }

  function hideCanvasActionToast() {
    window.clearTimeout(removalTimer);
    removalTimer = null;
    state.pendingRemoval = null;
    elements.canvasActionToast.hidden = true;
  }

  function showCanvasActionToast(message, {
    undoToken = null,
    duration = 4_000,
  } = {}) {
    window.clearTimeout(removalTimer);
    state.pendingRemoval = undoToken ? { undoToken } : null;
    elements.canvasActionMessage.textContent = message;
    elements.canvasActionUndo.hidden = !undoToken;
    elements.canvasActionUndo.disabled = false;
    elements.canvasActionToast.hidden = false;
    removalTimer = window.setTimeout(hideCanvasActionToast, duration);
  }

  async function removeItemFromCanvas(item) {
    if (
      !state.canvas
      || state.saving
      || state.connectionSaving
      || links.active()
    ) return;

    if (!await layoutUpdates.whenIdle()) return;
    if (!itemById(item.id) || state.saving) return;

    const previousItems = state.canvas.items;
    const previousConnections = state.connections;
    state.saving = true;
    root.dataset.saving = 'true';
    syncResourceControls();
    state.canvas.items = previousItems.filter(({ id }) => id !== item.id);
    state.connections = previousConnections.filter((connection) => (
      connection.sourceId !== item.id
      && connection.targetId !== item.id
    ));
    renderCanvas();

    try {
      const result = await api.removeItem(item.id);
      state.canvas.revision = result.revision;
      showCanvasActionToast('Removed from canvas', {
        undoToken: result.undo_token,
        duration: result.undo_expires_in * 1_000,
      });
    } catch (error) {
      state.canvas.items = previousItems;
      state.connections = previousConnections;
      renderCanvas();
      showCanvasActionToast(error.message || 'Couldn’t remove from canvas.');
    } finally {
      state.saving = false;
      delete root.dataset.saving;
      syncResourceControls();
    }
  }

  async function undoItemRemoval() {
    const removal = state.pendingRemoval;
    if (!await layoutUpdates.whenIdle() || removal !== state.pendingRemoval) return;
    if (!state.canvas || !removal || state.saving) return;

    window.clearTimeout(removalTimer);
    removalTimer = null;
    state.pendingRemoval = null;
    state.saving = true;
    root.dataset.saving = 'true';
    elements.canvasActionUndo.disabled = true;
    syncResourceControls();

    try {
      const result = await api.restoreItem(removal.undoToken);
      state.canvas.revision = result.revision;
      state.canvas.items.push(result.item);
      state.connections.push(
        ...result.connections.map(normalizeConnection),
      );
      elements.canvasActionToast.hidden = true;
      renderCanvas();
    } catch (error) {
      await loadCanvas();
      showCanvasActionToast(error.message || 'Couldn’t restore the card.');
    } finally {
      state.saving = false;
      delete root.dataset.saving;
      elements.canvasActionUndo.disabled = false;
      syncResourceControls();
    }
  }

  async function loadResources() {
    const generation = ++hydrationGeneration;
    const references = [];
    const seen = new Set();
    (state.canvas?.items ?? [])
      .filter((item) => isExternalCardType(item.kind))
      .forEach((item) => {
        const key = resourceKey(item.kind, item.resource_id);
        if (seen.has(key)) return;
        seen.add(key);
        references.push({
          kind: item.kind,
          resource_id: item.resource_id,
        });
      });

    state.resourceHydration = beginResourceHydration(
      state.resourceHydration,
      references,
    );
    renderCanvas();

    if (!references.length) {
      return;
    }

    try {
      const payload = await catalogApi.resolve(references);
      if (generation !== hydrationGeneration) return;
      state.resourceHydration = completeResourceHydration(
        state.resourceHydration,
        references,
        payload,
      );
    } catch {
      if (generation !== hydrationGeneration) return;
      state.resourceHydration = failResourceHydration(
        state.resourceHydration,
      );
    } finally {
      if (generation === hydrationGeneration) {
        renderCanvas();
      }
    }
  }

  function renderConnectionStatus() {
    const visible = (
      state.sessionStatus === 'authenticated'
      && Boolean(state.error)
      && !state.connectionStatusDismissed
    );

    elements.connectionStatus.hidden = !visible;
    elements.connectionRetry.disabled = state.canvasLoading;
    elements.connectionRetry.textContent = state.canvasLoading
      ? 'Trying…'
      : 'Try again';
  }

  function setWorkspaceView(view, { replace = false, fit = true } = {}) {
    interactionController?.reset({ keepPan: true });
    const enteringStructuredView = (
      [WORKSPACE_VIEW_MODES.DECOMPOSITION, WORKSPACE_VIEW_MODES.SEQUENCE]
        .includes(view.mode)
      && !isStructuredView()
    );
    if (enteringStructuredView) {
      boardCameraBeforeView = viewportController.getCamera();
    }
    state.workspaceView = view;
    links.close();
    clearCanvasSelection();
    workspaceController.closeOverlay({ restoreFocus: false });
    const url = workspaceViewUrl(window.location, view);
    window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
    renderWorkspace();
    void ensureWorkspaceData();
    if (
      [WORKSPACE_VIEW_MODES.DECOMPOSITION, WORKSPACE_VIEW_MODES.SEQUENCE]
        .includes(view.mode)
      && fit
    ) {
      window.requestAnimationFrame(() => fitCanvasContent({ persist: false }));
    } else if (view.mode === WORKSPACE_VIEW_MODES.BOARD) {
      viewportController.reset(
        boardCameraBeforeView
          ?? loadCanvasCamera(localStorage, state.user?.id),
      );
      boardCameraBeforeView = null;
    }
  }

  function openDecomposition(itemId, options = {}) {
    const item = itemById(itemId);
    if (item?.kind !== CARD_TYPES.ACTION) return;
    setWorkspaceView(openDecompositionView(itemId), options);
  }

  function openSequence(itemId, options = {}) {
    const item = itemById(itemId);
    if (item?.kind !== CARD_TYPES.ACTION) return;
    setWorkspaceView(openSequenceView(itemId), options);
  }

  async function toggleSequenceCompletion(item) {
    const resource = itemResource(item);
    if (!resource || state.saving) return;
    setCanvasSaving(true);
    try {
      const payload = await catalogApi.update({
        kind: CARD_TYPES.ACTION,
        resourceId: resource.resource_id,
        completed: resource.completed !== true,
        version: resource.version,
      });
      state.resourceHydration = upsertHydratedResource(
        state.resourceHydration,
        payload.resource,
      );
      renderCanvas();
      window.requestAnimationFrame(() => fitCanvasContent({ persist: false }));
    } catch (error) {
      if (error.status === 409) void loadResources();
      showCanvasActionToast(error.message || 'Couldn’t update this step.');
    } finally {
      setCanvasSaving(false);
    }
  }

  function closeDecomposition(options = {}) {
    setWorkspaceView(createWorkspaceView(), options);
  }

  function renderCanvas() {
    const authenticated = state.sessionStatus === 'authenticated';
    // An earlier canvas request may settle after switching workspaces.
    if (authenticated && !currentWorkspaceSurface().showCanvas) return;
    dirtySizes.clear();
    measurements?.clear();
    controls.clear();
    hoveredId = null;
    renderConnectionStatus();
    elements.canvasItems.replaceChildren();
    cardElements.clear();
    decompositionAddStepElement = null;

    if (!authenticated) {
      canvasPresentation = null;
      elements.emptyState.hidden = true;
      workspaceController.render();
      return;
    }

    canvasPresentation = buildCanvasPresentation();
    if (
      isStructuredView()
      && canvasPresentation.mode !== state.workspaceView.mode
    ) {
      state.workspaceView = createWorkspaceView();
      window.history.replaceState(
        {},
        '',
        workspaceViewUrl(window.location, state.workspaceView),
      );
      canvasPresentation = buildCanvasPresentation();
      syncWorkspaceChrome();
    }
    const items = canvasPresentation.items;
    const decomposition = (
      canvasPresentation.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION
    );
    const sequence = canvasPresentation.mode === WORKSPACE_VIEW_MODES.SEQUENCE;
    root.classList.toggle('is-decomposition-view', decomposition);
    root.classList.toggle('is-sequence-view', sequence);
    elements.decompositionHeader.hidden = !(decomposition || sequence);
    elements.structuredViewTitle.textContent = sequence ? 'Sequence' : 'Decomposition';
    elements.structuredViewIcon.innerHTML = icon(sequence ? 'sequence' : 'hierarchy');

    for (const item of items) {
      if (item.kind === CARD_TYPES.CONTEXT) continue;
      const isExternalResource = isExternalCardType(item.kind);
      const hydratedResource = getHydratedResource(
        state.resourceHydration,
        item.kind,
        item.resource_id,
      );
      const demoResource = findDemoResource(item);
      const resource = itemResource(item);
      const editable = Boolean(
        authenticated
        && hydratedResource
        && CARD_TYPE_CONFIG[item.kind]?.editable
      );
      const loading = Boolean(
        isExternalResource
        && !demoResource
        && isResourceHydrating(
          state.resourceHydration,
          item.kind,
          item.resource_id,
        )
      );
      const canOpenAction = Boolean(
        item.kind === CARD_TYPES.ACTION
      );
      const position = document.createElement('div');
      position.className = 'canvas-card-position';
      position.dataset.cardType = item.kind;
      if (item.kind === CARD_TYPES.THOUGHT) {
        position.dataset.knowledgeKind = normalizeThoughtKind(resource.knowledge_kind);
      }
      position.dataset.itemId = item.id;
      position.style.zIndex = '2';
      const appearance = useMembrane() && resolveNodeAppearance(item.kind, resource.knowledge_kind);
      if (sequence) {
        const step = canvasPresentation.stepById.get(item.id);
        position.innerHTML = sequenceCardView({
          title: resource.title,
          step: step.number,
          total: canvasPresentation.steps.length,
          state: step.state,
          busy: state.saving || resource.version == null,
        });
      } else if (decomposition) {
        position.innerHTML = decompositionCardView({
            title: resource.title,
            role: item.id === canvasPresentation.rootId ? 'root' : 'step',
            loading,
            canOpen: canOpenAction,
          });
      } else {
        position.innerHTML = cardView({
            appearance,
            type: item.kind,
            title: resource.title,
            knowledgeKind: resource.knowledge_kind,
            link: resource.link,
            loading,
            canOpen: canOpenAction || item.kind === CARD_TYPES.REQUIREMENT,
            controls: true,
          });
        if (appearance) {
          position.dataset.lens = appearance.shape;
          measurements.add(item.id, position, appearance, isCentered(layoutState.resolve(item)));
        }
        if (useMembrane()) {
          const highlight = active => {
            hoveredId = active ? item.id : null;
            syncNodeEmphasis();
          };
          position.addEventListener('pointerenter', () => highlight(true));
          position.addEventListener('pointerleave', () => highlight(false));
          position.addEventListener('focusin', () => highlight(true));
          position.addEventListener('focusout', () => highlight(false));
        }
      }
      position.classList.toggle(
        'is-decomposition-root',
        decomposition && item.id === canvasPresentation.rootId,
      );
      const removeButton = position.querySelector('.canvas-card-remove');
      const openButton = position.querySelector('[data-card-open]');
      const completionButton = position.querySelector('[data-sequence-completion]');
      if (openButton && (canOpenAction || item.kind === CARD_TYPES.REQUIREMENT)) {
        openButton.addEventListener('click', (event) => {
          event.stopPropagation();
          if (item.kind === CARD_TYPES.REQUIREMENT) setWorkspaceView(openRequirementsView(item.resource_id));
          else openDecomposition(item.id);
        });
      }
      completionButton?.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
      });
      completionButton?.addEventListener('click', (event) => {
        event.stopPropagation();
        void toggleSequenceCompletion(item);
      });
      removeButton?.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
      });
      removeButton?.addEventListener('click', (event) => {
        event.stopPropagation();
        void removeItemFromCanvas(item);
      });
      cardElements.set(item.id, position);
      elements.canvasItems.append(position);
      const current = layoutState.resolve(item);
      if (!sequence && !decomposition
        && (manualSize(current) || (!position.dataset.lens && isCentered(current)))) {
        applyCardSize(item.id);
      }
    }
    measurements?.sync();
    if (sequence && canvasPresentation.context) {
      const contextElement = document.createElement('button');
      contextElement.type = 'button';
      contextElement.className = 'sequence-context';
      contextElement.innerHTML = `${icon('hierarchy')}<span></span>`;
      contextElement.querySelector('span').textContent = (
        itemResource(canvasPresentation.root).title
      );
      contextElement.style.transform = (
        `translate3d(${canvasPresentation.context.x}px, ${canvasPresentation.context.y}px, 0)`
      );
      contextElement.addEventListener('click', () => {
        openDecomposition(canvasPresentation.rootId);
      });
      elements.canvasItems.append(contextElement);
    }
    if ((decomposition || sequence) && canvasPresentation.addStep) {
      decompositionAddStepElement = document.createElement('button');
      decompositionAddStepElement.type = 'button';
      decompositionAddStepElement.className = sequence
        ? 'decomposition-add-step sequence-add-step'
        : 'decomposition-add-step';
      decompositionAddStepElement.innerHTML = sequence
        ? `${icon('plus')}<span>Add next step</span>`
        : `${icon('plus')}<span>Add step</span>`;
      decompositionAddStepElement.style.transform = (
        `translate3d(${canvasPresentation.addStep.x}px, ${canvasPresentation.addStep.y}px, 0)`
      );
      decompositionAddStepElement.addEventListener('click', () => {
        decompositionWorkspace.openStepPicker();
      });
      elements.canvasItems.append(decompositionAddStepElement);
    }
    renderConnectionUi();
    renderCanvasSelectionUi();
    renderScheduler.request({
      allItems: true,
      rebuildGeometry: true,
    });

    const showEmpty = shouldShowCanvasEmptyState({
      canvas: state.canvas,
      error: state.error,
      structured: isStructuredView(),
    });

    elements.emptyState.hidden = !showEmpty;
    workspaceController.render();
  }

  async function loadCanvas() {
    if (state.sessionStatus !== 'authenticated') {
      return;
    }
    interactionController?.reset();
    workspaceController.closeOverlay({ restoreFocus: false });
    state.canvasLoading = true;
    links.reset();
    connectionUpdates.clear();
    state.canvasSelection = createCanvasSelection();
    renderCanvasSelectionMarquee(null);
    renderCanvas();
    try {
      state.canvas = await api.getCanvas();
      state.connections = (state.canvas.connections ?? []).map(normalizeConnection);
      state.error = null;
      void loadResources();
    } catch (error) {
      state.error = error;
      state.connectionStatusDismissed = false;
    } finally {
      state.canvasLoading = false;
      renderCanvas();
      if (isStructuredView() && state.canvas) {
        window.requestAnimationFrame(() => fitCanvasContent({ persist: false }));
      }
    }
  }

  elements.workspaceSwitch.addEventListener('click', () => {
    setWorkspaceView(openUpstreamView());
  });
  elements.dependenciesLauncher.addEventListener('click', () => {
    setWorkspaceView(openDependenciesView());
  });
  elements.requirementsLauncher.addEventListener('click', () => {
    const ids = state.canvasSelection.selectedIds;
    const item = ids.size === 1 && itemById([...ids][0]);
    setWorkspaceView(openRequirementsView(item?.kind === CARD_TYPES.REQUIREMENT ? item.resource_id : null));
  });
  elements.openDependencies.addEventListener('click', () => {
    const item = itemById(state.workspaceView.rootItemId);
    if (item?.kind === CARD_TYPES.ACTION) setWorkspaceView(openDependenciesView(item.resource_id));
  });
  elements.upstreamBack.addEventListener('click', () => {
    setWorkspaceView(createWorkspaceView());
  });

  function setUpstreamSearchQuery(query) {
    state.upstream = changeUpstreamQuery(state.upstream, query);
    renderUpstream();
  }

  elements.upstreamSearch.addEventListener('input', () => {
    setUpstreamSearchQuery(elements.upstreamSearch.value);
  });
  elements.upstreamSearchClear.addEventListener('click', () => {
    setUpstreamSearchQuery('');
    elements.upstreamSearch.focus();
  });
  elements.emptyAction.addEventListener('click', () => boardWorkspace.openPalette());
  elements.decompositionBack.addEventListener('click', () => {
    closeDecomposition();
  });
  elements.openDecomposition.addEventListener('click', () => {
    openDecomposition(state.workspaceView.rootItemId);
  });
  elements.openSequence.addEventListener('click', () => {
    openSequence(state.workspaceView.rootItemId);
  });
  elements.connectionRetry.addEventListener('click', () => {
    void ensureWorkspaceData({ force: true });
  });
  elements.connectionDismiss.addEventListener('click', () => {
    state.connectionStatusDismissed = true;
    renderConnectionStatus();
  });
  [elements.resourceEditorInput, elements.resourceEditorTextarea].forEach((field) => {
    field.addEventListener('input', () => {
      state.resourceEditor = changeResourceEditorTitle(
        state.resourceEditor,
        field.value,
      );
      elements.resourceEditorSave.disabled = !canSaveResourceEditor(state.resourceEditor);
      elements.resourceEditorError.hidden = true;
    });
  });
  elements.resourceEditorInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void saveResourceEditor();
    }
  });
  elements.resourceEditorTextarea.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void saveResourceEditor();
    }
  });
  elements.resourceEditorSave.addEventListener('click', () => {
    void saveResourceEditor();
  });
  elements.resourceEditorDelete.addEventListener('click', openResourceDeletion);
  elements.resourceEditorClose.addEventListener('click', closeEditor);
  elements.resourceEditorBackdrop.addEventListener('pointerdown', (event) => {
    if (event.target !== elements.resourceEditorBackdrop) return;
    if (thoughtKindPicker.isOpen()) thoughtKindPicker.close({ restoreFocus: true });
    else closeEditor();
  });
  elements.resourceDeleteCancel.addEventListener('click', closeResourceDeletion);
  elements.resourceDeleteConfirm.addEventListener('click', () => {
    void deleteResourcePermanently();
  });
  elements.resourceDeleteBackdrop.addEventListener('pointerdown', (event) => {
    if (event.target === elements.resourceDeleteBackdrop) closeResourceDeletion();
  });

  elements.guestSignIn.addEventListener('click', () => {
    if (state.sessionStatus === 'guest') {
      authSession.startLogin();
    }
  });

  async function handleSignOut() {
    interactionController?.reset();
    for (const workspace of Object.values(graphWorkspaces)) workspace.deactivate();
    await authSession.signOut();
    boardWorkspace.reset();
    decompositionWorkspace.reset();
    state.canvas = null;
    state.upstream = createUpstreamState();
    state.connections = [];
    links.reset();
    state.canvasSelection = createCanvasSelection();
    renderCanvasSelectionMarquee(null);
    hydrationGeneration += 1;
    state.resourceHydration = createResourceHydrationState();
    state.resourceEditor = createResourceEditorState();
    state.resourceDeletion = createResourceDeleteState();
    renderResourceEditor();
    renderResourceDeletion();
    hideCanvasActionToast();
    layoutUpdates.clear();
    connectionUpdates.clear();
    state.error = null;
    state.user = null;
    state.sessionStatus = 'guest';
    state.canvasLoading = false;
    viewportController.reset();
    renderSession();
    renderWorkspace();
  }

  elements.canvasViewport.addEventListener('click', event => {
    const handle = event.target.closest('[data-connection-handle]');
    if (!handle || event.detail !== 0) return;
    const id = handle.closest('.canvas-card-position').dataset.itemId;
    if (links.start(id, handle.dataset.connectionHandle)) {
      links.pin();
      elements.canvasViewport.focus({ preventScroll: true });
    }
  });

  document.addEventListener('keydown', (event) => {
    if (state.resourceDeletion.resource && event.key === 'Escape') {
      event.preventDefault();
      closeResourceDeletion();
      return;
    }
    if (state.resourceEditor.resource && event.key === 'Escape') {
      event.preventDefault();
      if (thoughtKindPicker.isOpen()) thoughtKindPicker.close({ restoreFocus: true });
      else closeEditor();
      return;
    }
    if (links.active()) {
      const card = event.target.closest?.('.canvas-card-position[aria-pressed]');
      if (card && (event.key === 'Enter' || event.code === 'Space')) {
        event.preventDefault();
        if (!event.repeat) links.toggle(card.dataset.itemId);
        return;
      }
      if (event.key === 'Escape' || (event.key === 'Enter' && !event.target.closest?.('button'))) {
        event.preventDefault();
        finishLinkSession();
        return;
      }
    }
    const resourceDialogOpen = workspaceController.isOverlayOpen();
    if (workspaceController.handleKeyDown(event)) return;
    if (currentWorkspaceSurface().showDependencies) return;
    if (interactionController.handleKeyDown(event)) return;
    if (event.key === 'Escape') {
      if (resourceDialogOpen) return;
      account.close();
      account.focusTrigger();
    }
  });

  document.addEventListener('keyup', (event) => {
    workspaceController.handleKeyUp(event);
    interactionController.handleKeyUp(event);
  });

  elements.canvasSelectionClear.addEventListener('click', clearCanvasSelection);
  elements.canvasSelectionDone.addEventListener('click', clearCanvasSelection);
  elements.canvasActionUndo.addEventListener('click', () => {
    void undoItemRemoval();
  });
  elements.fitCanvas.addEventListener('click', fitCanvasContent);
  elements.toggleMinimap.addEventListener('click', () => {
    restoreMinimap = false;
    setMinimapCollapsed(elements.navigationHud.dataset.collapsed !== 'true');
  });
  setMinimapCollapsed(initialMinimapCollapsed(), { persist: false });

  window.addEventListener('popstate', () => {
    interactionController?.reset({ keepPan: true });
    links.close();
    const previousMode = state.workspaceView.mode;
    state.workspaceView = parseWorkspaceView(window.location);
    clearCanvasSelection();
    workspaceController.closeOverlay({ restoreFocus: false });
    renderWorkspace();
    void ensureWorkspaceData();
    if (isStructuredView()) {
      if (previousMode === WORKSPACE_VIEW_MODES.BOARD) {
        boardCameraBeforeView = viewportController.getCamera();
      }
      window.requestAnimationFrame(() => fitCanvasContent({ persist: false }));
    } else if (state.workspaceView.mode === WORKSPACE_VIEW_MODES.BOARD) {
      viewportController.reset(
        boardCameraBeforeView
          ?? loadCanvasCamera(localStorage, state.user?.id),
      );
      boardCameraBeforeView = null;
    }
  });

  async function initialize() {
    renderSession();
    renderWorkspace();
    const session = await authSession.restore();
    state.sessionStatus = session.status;
    state.user = session.user;
    grid.load(session.user?.id);
    state.error = session.error ?? null;
    viewportController.reset(
      session.status === 'authenticated'
        ? loadCanvasCamera(localStorage, session.user.id)
        : null,
    );
    renderSession();
    renderWorkspace();

    await ensureWorkspaceData();
  }

  initialize();
}

