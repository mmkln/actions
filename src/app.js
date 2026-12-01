import { loadCanvasCamera, saveCanvasCamera } from './canvas/camera-store.js';
import { buildRenderableConnections } from './canvas/connection-render-state.js';
import { createConnectionUpdateQueue } from './canvas/connection-update-queue.js';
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
import {
  createGeometryCanvasRenderer,
  readGeometryPalette,
} from './canvas/geometry-canvas-renderer.js';
import { createGeometryIndex } from './canvas/geometry-index.js';
import { buildGeometryScene } from './canvas/geometry-scene.js';
import {
  DECOMPOSITION_CARD_CSS_VARIABLES,
  DECOMPOSITION_CARD_SIZE,
  layoutDecomposition,
} from './canvas/decomposition-layout.js';
import { projectDecomposition } from './canvas/decomposition-projection.js';
import { createCanvasInteractionController } from './canvas/interaction-controller.js';
import { createLayoutUpdateQueue } from './canvas/layout-update-queue.js';
import { createCanvasMinimap } from './canvas/minimap.js';
import { planCanvasInsertion } from './canvas/placement.js';
import { createCanvasRenderScheduler } from './canvas/render-scheduler.js';
import {
  createCanvasSelection,
  selectCardsInRectangle,
  setCanvasSelectionIds,
  toggleCanvasSelectionId,
} from './canvas/selection.js';
import { createCanvasViewportController } from './canvas/viewport-controller.js';
import {
  findDemoResource,
  resolveResource,
} from './domain/demo-resources.js';
import {
  CARD_TYPES,
  CARD_TYPE_CONFIG,
  SEARCHABLE_CARD_TYPES,
  isExternalCardType,
} from './domain/card-types.js';
import {
  getResourceCreationOptions,
} from './domain/resource-creation.js';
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
import {
  RESOURCE_PALETTE_SCREENS,
  beginResourceCreation,
  changeResourceFilter,
  changeResourceQuery,
  chooseResourceKind,
  resetResourcePaletteAfterPlacement,
  createResourcePaletteState,
  failResourceSearch,
  finishResourceSearch,
  refreshResourceSearch,
  returnFromResourceCreation,
  startResourceSearch,
} from './domain/resource-palette-state.js';
import {
  RESOURCE_SEARCH_FILTERS,
  resourceSearchFilter,
} from './domain/resource-search-filters.js';
import { createAccountController } from './features/account/account-controller.js';
import { deriveAppSurface } from './domain/app-surface.js';
import {
  beginResourcePlacement,
  cancelResourcePlacement,
  clearRecentPlacement,
  completeResourcePlacement,
  createResourcePlacementState,
} from './domain/resource-placement-state.js';
import {
  beginResourceEditorSave,
  canSaveResourceEditor,
  changeResourceEditorTitle,
  createResourceEditorState,
  failResourceEditorSave,
  openResourceEditor,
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
import { decompositionCardView } from './ui/decomposition-card.js';
import {
  getConnectionActionState,
  renderConnectionActionButton,
} from './ui/connection-action-button.js';
import { connectionStatusView } from './ui/connection-status.js';
import { icon } from './ui/icons.js';
import { guestLandingView } from './ui/guest-landing.js';
import { resourceEditorView } from './ui/resource-editor.js';
import { resourceDeleteDialogView } from './ui/resource-delete-dialog.js';
import { findSpatialNeighbor } from './ui/spatial-focus.js';
import {
  WORKSPACE_VIEW_MODES,
  createWorkspaceView,
  openDecompositionView,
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
  visibleUpstreamItems,
} from './domain/upstream-state.js';
import { mountUpstreamBoard } from './ui/upstream-board.js';

const RESOURCE_SEARCH_TTL_MS = 60_000;
const CARD_DOUBLE_CLICK_WINDOW_MS = 400;
const MINIMAP_COLLAPSED_STORAGE_KEY = 'actions:minimap-collapsed';

function shellView() {
  return `
    <main class="app-shell">
      <header class="topbar">
        <span class="topbar__brand" data-guest-brand hidden>Actions</span>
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
            ${icon('hierarchy')}
          </button>
          <h1>Decomposition</h1>
        </header>
        <div class="board-viewport" data-canvas-viewport>
          <canvas class="geometry-canvas" data-geometry-canvas aria-hidden="true"></canvas>
          <div class="canvas-world" data-canvas-world>
            <div class="canvas-selection-marquee" data-canvas-selection-marquee aria-hidden="true" hidden></div>
            <div class="canvas__items" data-canvas-items></div>
          </div>
        </div>

        <div class="canvas__empty" data-empty-state hidden>
          <span class="canvas__empty-orbit canvas__empty-orbit--one" aria-hidden="true"></span>
          <span class="canvas__empty-orbit canvas__empty-orbit--two" aria-hidden="true"></span>
          <div class="canvas__empty-icon">${icon('spark')}</div>
          <h2 data-empty-title>Your Actions canvas is empty</h2>
          <p data-empty-copy>Add the local sample references to verify backend persistence.</p>
          <button type="button" class="canvas__empty-action" data-empty-action>
            Add sample cards
          </button>
        </div>

      </section>

      <section class="upstream" aria-label="Upstream actions" data-upstream hidden>
        <div class="upstream__columns" data-upstream-board></div>
        <div class="composer" role="search" aria-label="Search or capture upstream actions" data-upstream-composer hidden>
          <div class="composer__bar">
            <div class="composer__search-icon" aria-hidden="true">${icon('search')}</div>
            <input class="composer__search" type="search" placeholder="Search or capture actions…" autocomplete="off" aria-label="Search or capture actions" data-upstream-search>
            <button class="composer__clear" type="button" aria-label="Clear upstream search" data-upstream-search-clear hidden>${icon('close')}</button>
          </div>
        </div>
      </section>

      ${connectionStatusView()}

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
          <output class="canvas-zoom-label" aria-label="Canvas zoom" data-canvas-zoom>100%</output>
          <button class="canvas-minimap-toggle" type="button" aria-label="Collapse minimap" aria-expanded="true" title="Collapse minimap" data-toggle-minimap>
            ${icon('chevronDown')}
          </button>
        </div>
      </aside>

      <button class="workspace-switch" type="button" data-workspace-switch hidden>
        <span class="workspace-switch__icon" aria-hidden="true">${icon('hierarchy')}</span>
        <span data-workspace-switch-label>Upstream</span>
      </button>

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

      <div class="resource-palette-backdrop" data-resource-palette-backdrop hidden></div>
      <div class="composer" role="search" aria-label="Search and add resources" data-composer data-screen="search">
        <section class="resource-search-popover" role="dialog" aria-modal="true" aria-label="Find or create a resource" data-resource-search-popover hidden>
          <div class="resource-palette__screen" data-resource-search-screen>
            <nav class="resource-search-filters" aria-label="Filter resources" data-resource-search-filters>
              ${RESOURCE_SEARCH_FILTERS.map((filter) => `
                <button class="resource-search-filter" type="button" data-resource-search-filter="${filter.id}" aria-pressed="${filter.id === 'all'}">${filter.label}</button>
              `).join('')}
            </nav>
            <p class="resource-search-popover__status" data-resource-search-status></p>
            <div class="resource-search-popover__results" id="resource-search-results" role="listbox" aria-label="Resources" data-resource-results></div>
            <button class="resource-palette__create-entry" type="button" data-resource-create-start hidden>
              <span class="resource-palette__create-entry-icon" aria-hidden="true">${icon('plus')}</span>
              <span>
                <strong data-resource-create-start-title></strong>
                <small>Enter creates an Action · click for other types</small>
              </span>
              <span class="resource-palette__chevron" aria-hidden="true">›</span>
            </button>
            <div class="resource-placement-summary" role="status" aria-live="polite" data-resource-placement-summary hidden>
              ${icon('checkmark')}
              <span data-resource-placement-summary-label></span>
            </div>
            <footer class="resource-search-shortcuts" aria-hidden="true" data-resource-search-shortcuts>
              <span>
                <span class="resource-search-shortcuts__keys"><kbd>↑</kbd><kbd>↓</kbd></span>
                Navigate
              </span>
              <span>
                <kbd data-resource-place-key>Enter</kbd>
                <span data-resource-primary-action-label>Place</span>
              </span>
            </footer>
          </div>

          <div class="resource-palette__screen" data-resource-type-screen hidden>
            <header class="resource-palette__header">
              <button type="button" aria-label="Back to search" data-resource-create-back>${icon('arrow-left')}</button>
              <div>
                <h2 data-resource-create-heading></h2>
                <p>Choose what this will become</p>
              </div>
              <kbd>Esc</kbd>
            </header>
            <div class="resource-kind-picker" data-resource-create-kinds>
              <section class="resource-kind-section" aria-labelledby="resource-kind-quick-heading">
                <h3 id="resource-kind-quick-heading">QUICK ITEMS</h3>
                <div class="resource-kind-grid is-quick">
                  <button class="resource-kind-card" type="button" data-resource-create-kind="action">
                    <span class="resource-search-popover__result-icon is-action">${icon('action')}</span>
                    <span><strong>Action</strong><small>Capture now · structure later</small></span><b>›</b>
                  </button>
                  <button class="resource-kind-card" type="button" data-resource-create-kind="task">
                    <span class="resource-search-popover__result-icon is-task">${icon('check')}</span>
                    <span><strong>Task</strong><small>A standalone action in Majom</small></span><b>›</b>
                  </button>
                  <button class="resource-kind-card" type="button" data-resource-create-kind="thought">
                    <span class="resource-search-popover__result-icon is-thought">${icon('spark')}</span>
                    <span><strong>Thought</strong><small>A standalone insight in Flying Thoughts</small></span><b>›</b>
                  </button>
                </div>
              </section>
              <section class="resource-kind-section" aria-labelledby="resource-kind-strategic-heading">
                <header class="resource-kind-section__heading">
                  <h3 id="resource-kind-strategic-heading">STRATEGIC ITEMS</h3>
                </header>
                <div class="resource-kind-grid is-strategic">
                  <button class="resource-kind-card" type="button" data-resource-create-kind="vector">
                    <span class="resource-search-popover__result-icon is-vector">${icon('vector')}</span>
                    <span><strong>Vector</strong><small>A direction to pursue</small></span><b>›</b>
                  </button>
                  <button class="resource-kind-card" type="button" data-resource-create-kind="achievement">
                    <span class="resource-search-popover__result-icon is-achievement">${icon('achievement')}</span>
                    <span><strong>Achievement</strong><small>An outcome to reach</small></span><b>›</b>
                  </button>
                  <button class="resource-kind-card" type="button" data-resource-create-kind="requirement">
                    <span class="resource-search-popover__result-icon is-requirement">${icon('requirement')}</span>
                    <span><strong>Requirement</strong><small>A condition or need</small></span><b>›</b>
                  </button>
                  <button class="resource-kind-card" type="button" data-resource-create-kind="gap">
                    <span class="resource-search-popover__result-icon is-gap">${icon('gap')}</span>
                    <span><strong>Gap</strong><small>Something currently missing</small></span><b>›</b>
                  </button>
                </div>
              </section>
            </div>
            <p class="resource-kind-picker__error" data-resource-create-note hidden></p>
            <footer class="resource-kind-shortcuts" aria-hidden="true">
              <span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> Navigate</span>
              <span><kbd data-resource-confirm-key>Return</kbd> Select</span>
              <span><kbd>Esc</kbd> Back</span>
            </footer>
          </div>
        </section>
        <div class="composer__bar">
          <div class="composer__search-icon" aria-hidden="true">${icon('search')}</div>
          <input class="composer__search" type="search" placeholder="Search resources…" autocomplete="off" aria-label="Search resources" aria-keyshortcuts="Control+K Meta+K" aria-controls="resource-search-results" aria-expanded="false" data-resource-search disabled>
          <kbd class="composer__shortcut" aria-hidden="true" data-resource-search-shortcut>
            <span data-resource-search-shortcut-modifier></span>
            <span>K</span>
          </kbd>
          <button class="composer__clear" type="button" aria-label="Clear resource search" data-resource-search-clear hidden>${icon('close')}</button>
        </div>
      </div>
    </main>
  `;
}

export function mountApp(root, {
  api,
  catalogApi,
  upstreamApi,
  authSession,
  themeController,
}) {
  Object.entries({
    ...CANVAS_CARD_CSS_VARIABLES,
    ...DECOMPOSITION_CARD_CSS_VARIABLES,
  }).forEach(([property, value]) => {
    root.style.setProperty(property, value);
  });
  root.innerHTML = shellView();

  const elements = {
    guestBrand: root.querySelector('[data-guest-brand]'),
    guestLanding: root.querySelector('[data-guest-landing]'),
    guestSignIn: root.querySelector('[data-guest-sign-in]'),
    guestStatus: root.querySelector('[data-guest-status]'),
    accountRoot: root.querySelector('[data-account-actions]'),
    canvas: root.querySelector('[data-canvas]'),
    upstream: root.querySelector('[data-upstream]'),
    upstreamBoard: root.querySelector('[data-upstream-board]'),
    upstreamComposer: root.querySelector('[data-upstream-composer]'),
    upstreamSearch: root.querySelector('[data-upstream-search]'),
    upstreamSearchClear: root.querySelector('[data-upstream-search-clear]'),
    workspaceSwitch: root.querySelector('[data-workspace-switch]'),
    workspaceSwitchLabel: root.querySelector('[data-workspace-switch-label]'),
    decompositionHeader: root.querySelector('[data-decomposition-header]'),
    decompositionBack: root.querySelector('[data-decomposition-back]'),
    canvasViewport: root.querySelector('[data-canvas-viewport]'),
    canvasWorld: root.querySelector('[data-canvas-world]'),
    geometryCanvas: root.querySelector('[data-geometry-canvas]'),
    canvasSelectionMarquee: root.querySelector('[data-canvas-selection-marquee]'),
    canvasItems: root.querySelector('[data-canvas-items]'),
    navigationHud: root.querySelector('[data-navigation-hud]'),
    canvasMinimap: root.querySelector('[data-canvas-minimap]'),
    canvasZoom: root.querySelector('[data-canvas-zoom]'),
    toggleMinimap: root.querySelector('[data-toggle-minimap]'),
    fitCanvas: root.querySelector('[data-fit-canvas]'),
    emptyState: root.querySelector('[data-empty-state]'),
    emptyTitle: root.querySelector('[data-empty-title]'),
    emptyCopy: root.querySelector('[data-empty-copy]'),
    emptyAction: root.querySelector('[data-empty-action]'),
    connectionStatus: root.querySelector('[data-connection-status]'),
    connectionRetry: root.querySelector('[data-connection-retry]'),
    connectionDismiss: root.querySelector('[data-connection-dismiss]'),
    composer: root.querySelector('[data-composer]'),
    resourcePaletteBackdrop: root.querySelector('[data-resource-palette-backdrop]'),
    resourceSearchPopover: root.querySelector('[data-resource-search-popover]'),
    resourceSearchScreen: root.querySelector('[data-resource-search-screen]'),
    resourceSearchFilters: root.querySelector('[data-resource-search-filters]'),
    resourceSearchFilterButtons: [
      ...root.querySelectorAll('[data-resource-search-filter]'),
    ],
    resourceSearchShortcuts: root.querySelector('[data-resource-search-shortcuts]'),
    resourcePlaceKey: root.querySelector('[data-resource-place-key]'),
    resourcePrimaryActionLabel: root.querySelector('[data-resource-primary-action-label]'),
    resourceTypeScreen: root.querySelector('[data-resource-type-screen]'),
    resourceSearch: root.querySelector('[data-resource-search]'),
    resourceSearchShortcut: root.querySelector('[data-resource-search-shortcut]'),
    resourceSearchShortcutModifier: root.querySelector('[data-resource-search-shortcut-modifier]'),
    resourceSearchClear: root.querySelector('[data-resource-search-clear]'),
    resourceSearchStatus: root.querySelector('[data-resource-search-status]'),
    resourceResults: root.querySelector('[data-resource-results]'),
    resourcePlacementSummary: root.querySelector('[data-resource-placement-summary]'),
    resourcePlacementSummaryLabel: root.querySelector('[data-resource-placement-summary-label]'),
    resourceCreateStart: root.querySelector('[data-resource-create-start]'),
    resourceCreateStartTitle: root.querySelector('[data-resource-create-start-title]'),
    resourceCreateHeading: root.querySelector('[data-resource-create-heading]'),
    resourceCreateBack: root.querySelector('[data-resource-create-back]'),
    resourceCreateKinds: root.querySelector('[data-resource-create-kinds]'),
    resourceCreateKindButtons: [...root.querySelectorAll('[data-resource-create-kind]')],
    resourceConfirmKey: root.querySelector('[data-resource-confirm-key]'),
    resourceCreateNote: root.querySelector('[data-resource-create-note]'),
    canvasSelectionToolbar: root.querySelector('[data-canvas-selection-toolbar]'),
    canvasSelectionCount: root.querySelector('[data-canvas-selection-count]'),
    canvasSelectionClear: root.querySelector('[data-canvas-selection-clear]'),
    canvasSelectionDone: root.querySelector('[data-canvas-selection-done]'),
    canvasActionToast: root.querySelector('[data-canvas-action-toast]'),
    canvasActionMessage: root.querySelector('[data-canvas-action-message]'),
    canvasActionUndo: root.querySelector('[data-canvas-action-undo]'),
    resourceEditorBackdrop: root.querySelector('[data-resource-editor-backdrop]'),
    resourceEditorHeading: root.querySelector('[data-resource-editor-heading]'),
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
    loading: true,
    saving: false,
    error: null,
    connectionStatusDismissed: false,
    sessionStatus: 'checking',
    user: null,
    resourceHydration: createResourceHydrationState(),
    selectedSearchCommandKey: null,
    searchOpen: false,
    resourcePalette: createResourcePaletteState(),
    resourcePlacement: createResourcePlacementState(),
    resourceAction: null,
    connections: [],
    connectionEditor: null,
    connectionSaving: false,
    canvasSelection: createCanvasSelection(),
    pendingRemoval: null,
    resourceEditor: createResourceEditorState(),
    resourceDeletion: createResourceDeleteState(),
    workspaceView: parseWorkspaceView(window.location),
    upstream: createUpstreamState(),
    decompositionAddParentId: null,
    decompositionPreviousFilter: null,
  };

  const account = createAccountController({
    root: elements.accountRoot,
    themeController,
    onSwitchAccount() {
      authSession.startLogin({ switchAccount: true });
    },
    onSignOut: handleSignOut,
  });

  const cardElements = new Map();
  const upstreamBoard = mountUpstreamBoard(elements.upstreamBoard, {
    onMove: moveUpstreamAction,
  });
  let viewportController = null;
  let interactionController = null;
  let searchTimer = null;
  let searchAbortController = null;
  let hydrationGeneration = 0;
  let removalTimer = null;
  let placementFeedbackTimer = null;
  let previousCardClick = null;
  let canvasPresentation = null;
  let decompositionAddStepElement = null;
  let boardCameraBeforeView = null;

  const platform = navigator.userAgentData?.platform ?? navigator.platform ?? '';
  const isApplePlatform = /Mac|iPhone|iPad|iPod/i.test(platform);
  elements.resourceSearchShortcutModifier.textContent = (
    isApplePlatform ? '⌘' : 'Ctrl'
  );
  elements.resourceConfirmKey.textContent = isApplePlatform ? 'Return' : 'Enter';
  elements.resourcePlaceKey.textContent = isApplePlatform ? 'Return' : 'Enter';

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
    if (!resource) return;

    const config = CARD_TYPE_CONFIG[resource.kind];
    elements.resourceEditorHeading.textContent = `Edit ${config.label}`;
    elements.resourceEditorDelete.textContent = `Delete ${config.label.toLowerCase()}`;
    elements.resourceEditorInput.hidden = config.multiline;
    elements.resourceEditorTextarea.hidden = !config.multiline;

    const field = resourceEditorField(resource);
    field.maxLength = config.maximumTitleLength;
    field.value = editor.draftTitle;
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

    await layoutUpdates.whenIdle();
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
      return new Error('This item changed elsewhere. Close and reopen it to load the latest version.');
    }
    const titleError = error?.payload?.title;
    if (Array.isArray(titleError) && titleError[0]) {
      return new Error(titleError[0]);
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
        title: editor.draftTitle.trim(),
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

  function isUpstreamView() {
    return state.workspaceView.mode === WORKSPACE_VIEW_MODES.UPSTREAM;
  }

  function buildCanvasPresentation() {
    const items = state.canvas?.items ?? [];
    const boardPresentation = {
      mode: WORKSPACE_VIEW_MODES.BOARD,
      items,
      positions: new Map(items.map((item) => [
        item.id,
        { x: item.x, y: item.y },
      ])),
      connections: renderableConnections(),
      addStep: null,
      rootId: null,
      childIds: [],
    };
    if (!isDecompositionView()) return boardPresentation;

    const projection = projectDecomposition({
      items,
      connections: state.connections,
      rootItemId: state.workspaceView.rootItemId,
    });
    if (!projection) return boardPresentation;

    const layout = layoutDecomposition({
      root: projection.root,
      children: projection.children,
    });
    return {
      mode: WORKSPACE_VIEW_MODES.DECOMPOSITION,
      items: projection.items,
      positions: layout.positions,
      connections: [],
      relations: projection.relations,
      addStep: layout.addStep,
      rootId: projection.root.id,
      childIds: projection.children.map(({ id }) => id),
    };
  }

  function presentationPosition(item) {
    return canvasPresentation?.positions.get(item.id)
      ?? { x: item.x, y: item.y };
  }

  function presentationCardGeometry(item) {
    if (canvasPresentation?.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION) {
      return item.id === canvasPresentation.rootId
        ? DECOMPOSITION_CARD_SIZE.root
        : DECOMPOSITION_CARD_SIZE.step;
    }

    return canvasCardGeometry(
      item.kind,
      itemResource(item).title,
    );
  }

  function getCanvasSelectionCards() {
    return (canvasPresentation?.items ?? state.canvas?.items ?? []).map((item) => {
      const card = cardElements.get(item.id)?.querySelector('.canvas-card');
      const geometry = presentationCardGeometry(item);
      return {
        id: item.id,
        ...presentationPosition(item),
        width: card?.offsetWidth || geometry.width,
        height: card?.offsetHeight || geometry.height,
      };
    });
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
    root.classList.toggle('is-canvas-selection-active', count > 0);
    elements.canvasSelectionToolbar.hidden = count === 0;
    elements.canvasSelectionCount.textContent = `${count} selected`;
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
    const items = (canvasPresentation?.items ?? state.canvas?.items ?? []).filter(
      ({ kind }) => kind !== CARD_TYPES.VECTOR,
    );

    const boxes = items.map((item) => {
      const card = cardElements.get(item.id)?.querySelector('.canvas-card');
      const geometry = presentationCardGeometry(item);
      return {
        ...presentationPosition(item),
        width: card?.offsetWidth || geometry.width,
        height: card?.offsetHeight || geometry.height,
      };
    });
    if (canvasPresentation?.addStep) {
      boxes.push(canvasPresentation.addStep);
    }
    const vectorBounds = isDecompositionView() ? null : geometryIndex.getBounds();
    if (vectorBounds) {
      boxes.push({
        x: vectorBounds.left,
        y: vectorBounds.top,
        width: vectorBounds.right - vectorBounds.left,
        height: vectorBounds.bottom - vectorBounds.top,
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

  function fitCanvasContent({ persist = !isDecompositionView() } = {}) {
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
    const position = presentationPosition(item);
    element.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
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
    if (!item || item.kind === CARD_TYPES.VECTOR) return null;
    const card = cardElements.get(itemId)?.querySelector('.canvas-card');
    const geometry = presentationCardGeometry(item);
    const position = presentationPosition(item);
    return {
      id: item.id,
      x: position.x,
      y: position.y,
      width: card?.offsetWidth || geometry.width,
      height: card?.offsetHeight || geometry.height,
    };
  }

  const geometryIndex = createGeometryIndex();
  const geometryRenderer = createGeometryCanvasRenderer({
    canvas: elements.geometryCanvas,
    getPalette: () => readGeometryPalette(elements.canvas),
  });
  const canvasMinimap = createCanvasMinimap({
    canvas: elements.canvasMinimap,
    onNavigate(point) {
      viewportController?.centerAtWorldPoint(point);
    },
  });
  const geometryInteraction = {
    hoveredVectorId: null,
    activeVectorId: null,
    dropTargetVectorId: null,
  };

  function setGeometryInteraction(patch) {
    Object.assign(geometryInteraction, patch);
    geometryRenderer.setInteraction(geometryInteraction);
    renderScheduler.request({ repaintGeometry: true });
  }

  function renderableConnections() {
    const mountedItemIds = new Set((state.canvas?.items ?? []).map(({ id }) => id));
    return buildRenderableConnections(
      state.connections.filter(({ kind }) => kind === ConnectionKind.RELATED),
      state.connectionEditor,
    ).filter(({ sourceId, targetId }) => (
      mountedItemIds.has(sourceId) && mountedItemIds.has(targetId)
    ));
  }

  function rebuildGeometryScene() {
    const presentation = canvasPresentation ?? buildCanvasPresentation();
    const scene = buildGeometryScene({
      items: presentation.items,
      connections: presentation.connections,
      getCardRect,
      getVectorTitle: (vectorItem) => itemResource(vectorItem).title,
      vectorKind: CARD_TYPES.VECTOR,
      decomposition: presentation.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION
        ? {
            rootId: presentation.rootId,
            childIds: presentation.childIds,
            addStepRect: presentation.addStep,
          }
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

  viewportController = createCanvasViewportController({
    viewport: elements.canvasViewport,
    world: elements.canvasWorld,
    onRender(camera) {
      syncCanvasGrid(elements.canvasViewport, camera);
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
      if (!isDecompositionView()) {
        saveCanvasCamera(localStorage, state.user?.id, camera);
      }
    },
  });

  function resizeGeometryCanvas() {
    const bounds = elements.canvasViewport.getBoundingClientRect();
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
    return Boolean(
      state.saving
      || state.connectionEditor
      || state.connectionSaving
      || state.resourceEditor.resource
      || state.resourceDeletion.resource
    );
  }

  function beginCanvasMarquee({ additive }) {
    if (isDecompositionView()) {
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

  function toggleCanvasSelection(itemId) {
    if (isDecompositionView()) return;
    state.canvasSelection = toggleCanvasSelectionId(
      state.canvasSelection,
      itemId,
    );
    renderCanvasSelectionUi();
  }

  const layoutUpdates = createLayoutUpdateQueue({
    async persist(changes) {
      if (!state.canvas) return;
      const result = await api.updateLayout({
        baseRevision: state.canvas.revision,
        changes,
      });
      if (state.canvas) state.canvas.revision = result.revision;
    },
    onBusyChange(busy) {
      root.toggleAttribute('data-layout-saving', busy);
      renderConnectionUi();
    },
    async onError(error) {
      state.error = error;
      await loadCanvas();
    },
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
      renderConnectionUi();
    },

    onBusyChange(busy) {
      state.connectionSaving = busy;
      root.toggleAttribute('data-connection-saving', busy);
      syncResourceControls();
    },

    async onError(error, { sourceItemId }) {
      if (error.status === 409) {
        await loadCanvas();
        showCanvasActionToast(
          'Canvas changed elsewhere. Connections were refreshed.',
        );
        return;
      }

      if (state.connectionEditor?.sourceId === sourceItemId) {
        state.connectionEditor.selectedTargetIds = new Set(
          getOutgoingTargetIds(
            state.connections,
            sourceItemId,
            ConnectionKind.RELATED,
          ),
        );
      }
      renderConnectionUi();
      showCanvasActionToast(error.message || 'Couldn’t update connections.');
    },
  });

  function syncResourceControls() {
    const disabled = (
      state.sessionStatus !== 'authenticated'
      || state.loading
      || state.saving
      || state.connectionSaving
      || Boolean(state.connectionEditor)
      || layoutUpdates.isBusy()
      || isUpstreamView()
    );
    const query = state.resourcePalette.draft.title;

    if (elements.resourceSearch.value !== query) {
      elements.resourceSearch.value = query;
    }

    elements.resourceSearch.disabled = disabled;
    elements.resourceSearchClear.hidden = !query;
    elements.resourceSearchShortcut.hidden = Boolean(query);
  }

  function rebuildConnectionLayer() {
    renderScheduler.request({ rebuildGeometry: true });
  }

  function renderConnectionUi() {
    const editor = state.connectionEditor;
    root.classList.toggle('is-connection-editing', Boolean(editor));

    cardElements.forEach((position, itemId) => {
      const button = position.querySelector('.connection-button');
      if (!button) return;
      const isSource = itemId === editor?.sourceId;
      const isSelected = editor?.selectedTargetIds.has(itemId) === true;
      position.classList.toggle('is-connection-source', isSource);
      position.classList.toggle('is-connection-selected', isSelected);
      button.disabled = state.saving || layoutUpdates.isBusy();

      let title = 'Edit connections';
      if (isSource) {
        title = 'Finish editing connections · Enter';
        button.setAttribute('aria-keyshortcuts', 'Enter Escape');
      } else {
        button.removeAttribute('aria-keyshortcuts');
        if (editor && isSelected) title = 'Remove connection';
        else if (editor) title = 'Add connection';
      }

      renderConnectionActionButton(button, {
        state: getConnectionActionState({
          editing: Boolean(editor),
          source: isSource,
          selected: isSelected,
        }),
        title,
        count: isSource ? editor.selectedTargetIds.size : null,
      });
    });

    syncResourceControls();
    rebuildConnectionLayer();
  }

  function openConnectionEditor(item) {
    if (
      state.connectionEditor
      || state.connectionSaving
      || state.saving
      || layoutUpdates.isBusy()
    ) return;

    clearCanvasSelection();
    account.close();
    closeResourceSearch();
    state.connectionEditor = {
      sourceId: item.id,
      selectedTargetIds: new Set(
        getOutgoingTargetIds(
          state.connections,
          item.id,
          ConnectionKind.RELATED,
        ),
      ),
    };
    renderConnectionUi();
  }

  function closeConnectionEditor() {
    if (!state.connectionEditor) return;
    state.connectionEditor = null;
    renderConnectionUi();
  }

  function toggleConnectionCandidate(item) {
    const editor = state.connectionEditor;
    if (!editor || item.id === editor.sourceId) return;
    if (editor.selectedTargetIds.has(item.id)) {
      editor.selectedTargetIds.delete(item.id);
    } else if (editor.selectedTargetIds.size < MAX_CONNECTIONS_PER_ITEM) {
      editor.selectedTargetIds.add(item.id);
    } else {
      showCanvasActionToast(
        `You can create up to ${MAX_CONNECTIONS_PER_ITEM} connections.`,
      );
      return;
    }
    renderConnectionUi();
    void connectionUpdates.enqueue({
      sourceItemId: editor.sourceId,
      targetItemIds: [...editor.selectedTargetIds],
    });
  }

  function handleConnectionButton(item) {
    if (!state.connectionEditor) {
      openConnectionEditor(item);
      return;
    }
    if (state.connectionEditor.sourceId === item.id) {
      closeConnectionEditor();
      return;
    }
    toggleConnectionCandidate(item);
  }

  function planResourceInsertion(resource) {
    const bounds = elements.canvasViewport.getBoundingClientRect();
    const candidateGeometry = canvasCardGeometry(resource.kind, resource.title);
    const obstacles = (state.canvas?.items ?? []).map((item) => {
      const card = cardElements.get(item.id)?.querySelector('.canvas-card');
      const geometry = canvasCardGeometry(item.kind);
      return {
        id: item.id,
        x: item.x,
        y: item.y,
        width: card?.offsetWidth || geometry.width,
        height: card?.offsetHeight || geometry.height,
      };
    });
    const desired = viewportController.clientToWorld({
      x: bounds.left + (bounds.width / 2) - (candidateGeometry.width / 2),
      y: bounds.top + (bounds.height / 2) - (candidateGeometry.height / 2),
    });
    const insertion = planCanvasInsertion({
      candidate: {
        id: resourceKey(resource.kind, resource.resource_id),
        ...desired,
        width: candidateGeometry.width,
        height: candidateGeometry.height,
      },
      obstacles,
      gap: CANVAS_INSERTION_GAP,
    });

    return {
      position: insertion.position,
      movedExisting: insertion.moved.map((position) => ({
        itemId: position.id,
        x: position.x,
        y: position.y,
      })),
    };
  }

  function syncWorkspaceChrome() {
    const authenticated = state.sessionStatus === 'authenticated';
    const upstream = authenticated && isUpstreamView();
    elements.canvas.hidden = !authenticated || upstream;
    elements.composer.hidden = !authenticated || upstream;
    elements.upstream.hidden = !upstream;
    elements.navigationHud.hidden = !authenticated || upstream;
    elements.upstreamComposer.hidden = !upstream;
    elements.workspaceSwitch.hidden = !authenticated;
    elements.workspaceSwitchLabel.textContent = upstream ? 'Canvas' : 'Upstream';
    if (elements.upstreamSearch.value !== state.upstream.query) {
      elements.upstreamSearch.value = state.upstream.query;
    }
    elements.upstreamSearch.disabled = state.saving || state.upstream.loading;
    elements.upstreamSearchClear.hidden = !state.upstream.query;
    syncResourceControls();
  }

  function renderUpstream() {
    upstreamBoard.render({
      ...state.upstream,
      items: visibleUpstreamItems(state.upstream),
      saving: state.saving,
    });
  }

  function renderWorkspace() {
    syncWorkspaceChrome();
    if (state.sessionStatus === 'authenticated' && isUpstreamView()) {
      renderUpstream();
      return;
    }
    renderCanvas();
  }

  async function loadUpstream() {
    if (state.sessionStatus !== 'authenticated') return;
    state.loading = true;
    state.upstream = beginUpstreamLoad(state.upstream);
    renderWorkspace();
    try {
      const payload = await upstreamApi.list();
      state.upstream = completeUpstreamLoad(state.upstream, payload.results);
    } catch (error) {
      state.upstream = failUpstreamLoad(state.upstream, error);
    } finally {
      state.loading = false;
      renderWorkspace();
    }
  }

  async function createUpstreamAction() {
    const title = elements.upstreamSearch.value.trim();
    if (!title || state.saving) return;
    state.saving = true;
    renderWorkspace();
    try {
      const action = await upstreamApi.create(title);
      state.upstream = completeUpstreamLoad(
        state.upstream,
        [...state.upstream.items, action],
      );
      state.upstream = changeUpstreamQuery(state.upstream, '');
    } catch (error) {
      state.upstream = failUpstreamLoad(state.upstream, error);
    } finally {
      state.saving = false;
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
      state.upstream = completeUpstreamLoad(state.upstream, payload.results);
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
    elements.guestBrand.hidden = !surface.showGuestLanding;
    elements.guestSignIn.disabled = checking;
    elements.guestSignIn.textContent = checking ? 'Checking…' : 'Sign in';
    elements.guestStatus.textContent = state.error?.message ?? 'Uses your Majom ID';
    elements.guestStatus.classList.toggle('is-error', Boolean(state.error));
    syncWorkspaceChrome();
    account.setSession({ status: state.sessionStatus, user: state.user });
  }

  function registerCardClick(itemId, timestamp) {
    const previous = previousCardClick;
    const isDoubleClick = Boolean(
      previous
      && previous.itemId === itemId
      && timestamp - previous.timestamp <= CARD_DOUBLE_CLICK_WINDOW_MS
    );

    previousCardClick = isDoubleClick
      ? null
      : { itemId, timestamp };
    return isDoubleClick;
  }

  function findCardDropTarget(item) {
    const card = cardElements.get(item.id)?.querySelector('.canvas-card');
    const geometry = canvasCardGeometry(
      item.kind,
      itemResource(item).title,
    );
    return geometryIndex.hitTestVector(
      {
        x: item.x + (card?.offsetWidth || geometry.width) / 2,
        y: item.y + (card?.offsetHeight || geometry.height) / 2,
      },
      { excludeVectorItemId: item.vector_item_id },
    );
  }

  function getCardDragDescriptor(itemId) {
    if (isDecompositionView()) return null;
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

  function getVectorDragDescriptor(hit, event) {
    const movingIds = hit.isEmpty
      ? [hit.vectorItemId]
      : event.shiftKey
        ? hit.allMemberIds
        : hit.islandMemberIds;
    return {
      kind: 'vector',
      vectorItemId: hit.vectorItemId,
      clickItemId: hit.vectorItemId,
      movingIds: movingIds.filter((itemId) => Boolean(itemById(itemId))),
    };
  }

  function getCanvasItemPosition(itemId) {
    const item = itemById(itemId);
    return item ? { x: item.x, y: item.y } : null;
  }

  function applyCanvasItemPositions(positions) {
    positions.forEach(({ itemId, x, y }) => {
      const item = itemById(itemId);
      if (!item) return;
      item.x = x;
      item.y = y;
    });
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
    if (descriptor.kind === 'vector') {
      setGeometryInteraction({ activeVectorId: descriptor.vectorItemId });
    }
  }

  function moveCanvasItemsDrag(descriptor) {
    if (descriptor.kind !== 'card') return;
    const item = itemById(descriptor.primaryItemId);
    const target = item ? findCardDropTarget(item) : null;
    setGeometryInteraction({
      dropTargetVectorId: target?.vectorItemId ?? null,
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
            || movedItem.kind === CARD_TYPES.VECTOR
            || movedItem.vector_item_id === target.vectorItemId
          ) return;
          movedItem.vector_item_id = target.vectorItemId;
          const change = changes.find(({ itemId: id }) => id === itemId);
          if (change) change.vectorItemId = target.vectorItemId;
        });
      }
    }
    previousCardClick = null;
    layoutUpdates.enqueueMany(changes);
  }

  function finishCanvasItemsDrag(descriptor) {
    descriptor.movingIds.forEach((itemId) => {
      cardElements.get(itemId)?.classList.remove('is-dragging');
    });
    setGeometryInteraction({
      activeVectorId: null,
      dropTargetVectorId: null,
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

  interactionController = createCanvasInteractionController({
    viewport: elements.canvasViewport,
    clientToWorld: (point) => viewportController.clientToWorld(point),
    hitTestVector: (point) => geometryIndex.hitTestVector(point),
    isBlocked: canvasInteractionBlocked,
    getCardDragDescriptor,
    getVectorDragDescriptor,
    getItemPosition: getCanvasItemPosition,
    applyItemPositions: applyCanvasItemPositions,
    onItemDragStart: startCanvasItemsDrag,
    onItemDragMove: moveCanvasItemsDrag,
    onItemDrop: dropCanvasItems,
    onItemCancel() {
      previousCardClick = null;
    },
    onItemFinish: finishCanvasItemsDrag,
    onItemClick: handleCanvasItemClick,
    onPanBy: (dx, dy) => viewportController.panBy(dx, dy),
    onPanCommit: () => viewportController.commit(),
    onMarqueeStart: beginCanvasMarquee,
    onMarqueeMove: moveCanvasMarquee,
    onMarqueeFinish: finishCanvasMarquee,
    onSelectionToggle: toggleCanvasSelection,
    onVectorHover: (vectorItemId) => {
      setGeometryInteraction({ hoveredVectorId: vectorItemId });
    },
    onWheelZoom: (deltaY, point) => {
      viewportController.zoomByWheel(deltaY, point);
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

  function decompositionTargetIds(parentId = state.decompositionAddParentId) {
    if (!parentId) return [];
    return getOutgoingTargetIds(
      state.connections,
      parentId,
      ConnectionKind.DECOMPOSES,
    );
  }

  function resourceIsDecompositionStep(resource) {
    if (!state.decompositionAddParentId || resource.kind !== CARD_TYPES.ACTION) {
      return false;
    }
    const item = (state.canvas?.items ?? []).find((candidate) => (
      candidate.kind === resource.kind
      && candidate.resource_id === resource.resource_id
    ));
    return Boolean(item && (
      item.id === state.decompositionAddParentId
      || decompositionTargetIds().includes(item.id)
    ));
  }

  const CREATE_SEARCH_COMMAND_KEY = 'create';

  function canCreateCurrentSearchQuery() {
    if (!state.resourcePalette.draft.title.trim()) return false;
    return resourceCreationOptions().some(({ canCreate }) => canCreate);
  }

  function resourceSearchCommands() {
    const commands = state.resourcePalette.search.results
      .filter((resource) => (
        state.decompositionAddParentId
          ? resource.kind === CARD_TYPES.ACTION
            && !resourceIsDecompositionStep(resource)
          : !resourceIsOnCanvas(resource)
      ))
      .map((resource) => ({
        key: resourceKey(resource.kind, resource.resource_id),
        type: 'resource',
        resource,
      }));

    if (canCreateCurrentSearchQuery()) {
      commands.push({
        key: CREATE_SEARCH_COMMAND_KEY,
        type: 'create',
        resource: null,
      });
    }

    return commands;
  }

  function selectFirstAvailableSearchCommand() {
    const commands = resourceSearchCommands();
    const selectionExists = commands.some(
      ({ key }) => key === state.selectedSearchCommandKey,
    );
    if (!selectionExists) {
      state.selectedSearchCommandKey = commands[0]?.key ?? null;
    }
  }

  function renderPlacementSummary() {
    const count = state.resourcePlacement.sessionKeys.length;
    elements.resourcePlacementSummary.hidden = count === 0;
    elements.resourcePlacementSummaryLabel.textContent = (
      `${count} ${count === 1 ? 'item' : 'items'} added`
    );
  }

  function showCompletedPlacement(key) {
    window.clearTimeout(placementFeedbackTimer);
    state.resourcePlacement = completeResourcePlacement(
      state.resourcePlacement,
      key,
    );
    placementFeedbackTimer = window.setTimeout(() => {
      state.resourcePlacement = clearRecentPlacement(
        state.resourcePlacement,
        key,
      );
      renderResourceSearch();
    }, 1_200);
  }

  function createResourceResult(resource) {
    const key = resourceKey(resource.kind, resource.resource_id);
    const added = state.decompositionAddParentId
      ? resourceIsDecompositionStep(resource)
      : resourceIsOnCanvas(resource);
    const selected = key === state.selectedSearchCommandKey;
    const pending = state.resourcePlacement.pendingKey === key;
    const recent = state.resourcePlacement.recentKey === key;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'resource-search-popover__result';
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(selected));
    button.setAttribute(
      'aria-label',
      added
        ? `${resource.title}, already added`
        : state.decompositionAddParentId
          ? `Add ${resource.title} as a step`
          : `Add ${resource.title} to canvas`,
    );
    button.classList.toggle('is-selected', selected);
    button.classList.toggle('is-added', added);
    button.classList.toggle('is-pending', pending);
    button.classList.toggle('is-recent', recent);
    button.disabled = added || state.saving;
    button.setAttribute('aria-busy', String(pending));

    const resourceIcon = document.createElement('span');
    resourceIcon.className = `resource-search-popover__result-icon is-${resource.kind}`;
    resourceIcon.innerHTML = icon(CARD_TYPE_CONFIG[resource.kind].icon);

    const copy = document.createElement('span');
    copy.className = 'resource-search-popover__result-copy';
    const title = document.createElement('strong');
    title.textContent = resource.title;
    const meta = document.createElement('small');
    meta.textContent = resource.detail;
    copy.append(title, meta);

    const action = document.createElement('span');
    action.className = 'resource-search-popover__result-action';
    action.classList.toggle('is-added', added);
    action.setAttribute('aria-hidden', 'true');
    if (added) {
      action.innerHTML = `${icon('checkmark')}<span>${state.decompositionAddParentId ? 'Step' : 'Added'}</span>`;
    } else if (pending) {
      action.innerHTML = '<span class="resource-placement-spinner"></span>';
    } else {
      action.innerHTML = icon('plus');
    }

    button.append(resourceIcon, copy, action);
    button.addEventListener('pointermove', () => {
      if (added || state.selectedSearchCommandKey === key) return;
      state.selectedSearchCommandKey = key;
      renderResourceSearch();
    });
    button.addEventListener('click', () => {
      state.selectedSearchCommandKey = key;
      void addResource(resource);
    });
    return button;
  }

  function resourceCreationOptions() {
    const options = getResourceCreationOptions({
      title: state.resourcePalette.draft.title,
    });
    return state.decompositionAddParentId
      ? options.map((option) => ({
          ...option,
          canCreate: option.canCreate && option.kind === CARD_TYPES.ACTION,
        }))
      : options;
  }

  function renderResourceCreation() {
    const palette = state.resourcePalette;
    const options = resourceCreationOptions();
    const query = palette.draft.title.trim();
    const hasCreatableType = options.some(({ canCreate }) => canCreate);

    elements.composer.dataset.screen = palette.screen;
    elements.resourceSearchScreen.hidden = (
      palette.screen !== RESOURCE_PALETTE_SCREENS.SEARCH
    );
    elements.resourceTypeScreen.hidden = (
      palette.screen !== RESOURCE_PALETTE_SCREENS.CHOOSE_TYPE
    );

    elements.resourceCreateStart.hidden = !(
      palette.screen === RESOURCE_PALETTE_SCREENS.SEARCH
      && query
      && hasCreatableType
    );
    const createSelected = (
      state.selectedSearchCommandKey === CREATE_SEARCH_COMMAND_KEY
    );
    elements.resourceCreateStart.classList.toggle('is-selected', createSelected);
    elements.resourceCreateStart.setAttribute(
      'aria-selected',
      String(createSelected),
    );
    elements.resourceCreateStartTitle.textContent = `Create “${query}”…`;
    elements.resourceCreateHeading.textContent = `Create “${query}”`;

    elements.resourceCreateKindButtons.forEach((button) => {
      const option = options.find(({ kind }) => kind === button.dataset.resourceCreateKind);
      const selected = (
        palette.draft.selectedKind === button.dataset.resourceCreateKind
      );
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-busy', String(selected && state.saving));
      button.disabled = state.saving || !option || !option.canCreate;
      button.title = option?.tooLong
        ? `Maximum ${option.maximumLength} characters.`
        : '';
    });

    const note = palette.actionError?.message ?? '';
    elements.resourceCreateNote.textContent = note;
    elements.resourceCreateNote.hidden = !note;
  }

  function renderResourceSearchFilters() {
    elements.resourceSearchFilters.hidden = Boolean(
      state.decompositionAddParentId,
    );
    elements.resourceSearchFilterButtons.forEach((button) => {
      const active = (
        button.dataset.resourceSearchFilter
        === state.resourcePalette.activeFilter
      );
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function selectedSearchCommand() {
    return resourceSearchCommands().find(
      ({ key }) => key === state.selectedSearchCommandKey,
    ) ?? null;
  }

  function renderResourceSearchShortcuts() {
    const command = selectedSearchCommand();
    elements.resourcePrimaryActionLabel.textContent = (
      command?.type === 'create' ? 'Create' : 'Place'
    );
    elements.resourceSearchShortcuts.classList.toggle(
      'is-disabled',
      !command,
    );
  }

  function renderResourceSearch() {
    if (
      state.searchOpen
      && state.resourcePalette.screen === RESOURCE_PALETTE_SCREENS.SEARCH
      && elements.resourceResults.childElementCount > 0
    ) {
      state.resourcePalette = {
        ...state.resourcePalette,
        scrollTop: elements.resourceResults.scrollTop,
      };
    }
    elements.resourceResults.replaceChildren();
    elements.resourceSearchPopover.hidden = !state.searchOpen;
    elements.resourcePaletteBackdrop.hidden = !state.searchOpen;
    elements.composer.classList.toggle('is-open', state.searchOpen);
    elements.resourceSearch.setAttribute(
      'aria-expanded',
      String(state.searchOpen),
    );
    syncResourceControls();
    renderPlacementSummary();

    if (!state.searchOpen) {
      elements.composer.dataset.screen = RESOURCE_PALETTE_SCREENS.SEARCH;
      return;
    }

    selectFirstAvailableSearchCommand();
    renderResourceSearchFilters();
    renderResourceCreation();
    renderResourceSearchShortcuts();
    if (state.resourcePalette.screen !== RESOURCE_PALETTE_SCREENS.SEARCH) {
      syncResourceControls();
      return;
    }

    const search = state.resourcePalette.search;
    if (state.resourcePalette.actionError) {
      elements.resourceSearchStatus.textContent = state.resourcePalette.actionError.message;
    } else if (search.status === 'debouncing' || search.status === 'loading') {
      elements.resourceSearchStatus.textContent = 'Searching…';
    } else if (search.status === 'error') {
      elements.resourceSearchStatus.textContent = search.error.message;
    } else {
      selectFirstAvailableSearchCommand();
      elements.resourceSearchStatus.textContent = search.unavailableSources.length
        ? 'Some sources are temporarily unavailable.'
        : !search.results.length
          ? 'No matching resources.'
          : '';
    }

    if (search.status === 'success') {
      const fragment = document.createDocumentFragment();
      SEARCHABLE_CARD_TYPES.forEach((kind) => {
        const config = CARD_TYPE_CONFIG[kind];
        const resources = search.results.filter((resource) => (
          resource.kind === kind
          && (!state.decompositionAddParentId || kind === CARD_TYPES.ACTION)
        ));
        if (!resources.length) return;
        const group = document.createElement('section');
        group.className = 'resource-search-popover__group';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', config.pluralLabel);
        const heading = document.createElement('h3');
        heading.textContent = config.pluralLabel;
        group.append(heading, ...resources.map(createResourceResult));
        fragment.append(group);
      });
      elements.resourceResults.append(fragment);
      elements.resourceResults.scrollTop = state.resourcePalette.scrollTop;
    }
    syncResourceControls();
  }

  async function searchResources({
    requestId,
    query,
    kinds,
    signal,
    background = false,
  }) {
    if (state.resourcePalette.search.requestId !== requestId) return;
    if (!background) {
      state.resourcePalette = startResourceSearch(
        state.resourcePalette,
        requestId,
      );
      renderResourceSearch();
    }
    try {
      const payload = await catalogApi.search({
        query,
        kinds,
        signal,
      });
      if (state.resourcePalette.search.requestId !== requestId) return;
      state.resourcePalette = finishResourceSearch(
        state.resourcePalette,
        requestId,
        payload,
        Date.now(),
      );
      selectFirstAvailableSearchCommand();
    } catch (error) {
      if (signal.aborted || error.name === 'AbortError') return;
      if (state.resourcePalette.search.requestId !== requestId) return;
      state.resourcePalette = failResourceSearch(
        state.resourcePalette,
        requestId,
        error,
      );
    }
    renderResourceSearch();
  }

  function activeResourceSearchKinds() {
    if (state.decompositionAddParentId) return [CARD_TYPES.ACTION];
    return resourceSearchFilter(
      state.resourcePalette.activeFilter,
    ).kinds;
  }

  function revalidateResourceSearch() {
    window.clearTimeout(searchTimer);
    searchAbortController?.abort();
    state.resourcePalette = refreshResourceSearch(state.resourcePalette);
    const requestId = state.resourcePalette.search.requestId;
    const query = state.resourcePalette.draft.title.trim();
    const controller = new AbortController();
    searchAbortController = controller;
    renderResourceSearch();
    void searchResources({
      requestId,
      query,
      kinds: activeResourceSearchKinds(),
      signal: controller.signal,
      background: true,
    });
  }

  function queueCurrentResourceSearch({ immediate = false } = {}) {
    window.clearTimeout(searchTimer);
    searchAbortController?.abort();
    const requestId = state.resourcePalette.search.requestId;
    const query = state.resourcePalette.draft.title.trim();
    const controller = new AbortController();
    searchAbortController = controller;
    renderResourceSearch();
    const run = () => searchResources({
      requestId,
      query,
      kinds: activeResourceSearchKinds(),
      signal: controller.signal,
    });
    if (immediate) {
      void run();
      return;
    }
    searchTimer = window.setTimeout(() => void run(), 180);
  }

  function scheduleResourceSearch({ immediate = false } = {}) {
    state.searchOpen = true;
    state.selectedSearchCommandKey = null;
    state.resourcePalette = changeResourceQuery(
      state.resourcePalette,
      elements.resourceSearch.value,
    );
    queueCurrentResourceSearch({ immediate });
  }

  function openResourceSearch() {
    if (state.sessionStatus !== 'authenticated') return;
    if (isDecompositionView()) {
      if (state.decompositionPreviousFilter === null) {
        state.decompositionPreviousFilter = state.resourcePalette.activeFilter;
      }
      state.decompositionAddParentId = state.workspaceView.rootItemId;
      state.resourcePalette = changeResourceFilter(
        state.resourcePalette,
        'actions',
      );
    }
    account.close();
    state.searchOpen = true;
    elements.resourceSearch.value = state.resourcePalette.draft.title;
    renderResourceSearch();

    const search = state.resourcePalette.search;
    const neverLoaded = (
      search.status === 'idle'
      || search.status === 'debouncing'
    );
    const failedWithoutResults = search.status === 'error' && !search.results.length;
    const stale = (
      search.completedAt !== null
      && Date.now() - search.completedAt > RESOURCE_SEARCH_TTL_MS
    );

    if (neverLoaded || failedWithoutResults) {
      scheduleResourceSearch({ immediate: true });
    } else if (stale && !search.refreshing) {
      revalidateResourceSearch();
    }

    window.requestAnimationFrame(() => {
      elements.resourceResults.scrollTop = state.resourcePalette.scrollTop;
      elements.resourceSearch.focus();
    });
  }

  function closeResourceSearch() {
    if (!state.searchOpen) return;
    if (
      state.resourcePalette.screen === RESOURCE_PALETTE_SCREENS.SEARCH
      && elements.resourceResults.childElementCount > 0
    ) {
      state.resourcePalette = {
        ...state.resourcePalette,
        scrollTop: elements.resourceResults.scrollTop,
      };
    }
    state.searchOpen = false;
    if (state.decompositionPreviousFilter !== null) {
      state.resourcePalette = changeResourceFilter(
        state.resourcePalette,
        state.decompositionPreviousFilter,
      );
      state.decompositionPreviousFilter = null;
    }
    state.decompositionAddParentId = null;
    renderResourceSearch();
  }

  function moveResourceSelection(direction) {
    const commands = resourceSearchCommands();
    if (!commands.length) return;
    const currentIndex = commands.findIndex(
      ({ key }) => key === state.selectedSearchCommandKey,
    );
    const nextIndex = currentIndex < 0
      ? 0
      : (currentIndex + direction + commands.length) % commands.length;
    state.selectedSearchCommandKey = commands[nextIndex].key;
    renderResourceSearch();
    window.requestAnimationFrame(() => {
      elements.resourceSearchScreen
        .querySelector('.is-selected')
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  function activateSelectedSearchCommand() {
    const command = selectedSearchCommand();
    if (!command) return;

    if (command.type === 'resource') {
      void addResource(command.resource);
      return;
    }

    if (state.decompositionAddParentId) {
      void createResourceAndPlace(CARD_TYPES.ACTION);
      return;
    }
    state.resourcePalette = beginResourceCreation(state.resourcePalette);
    renderResourceSearch();
    window.requestAnimationFrame(() => {
      elements.resourceCreateKindButtons
        .find((button) => !button.disabled)
        ?.focus();
    });
  }

  function returnToPreviousResourceScreen() {
    state.resourcePalette = returnFromResourceCreation(state.resourcePalette);
    renderResourceSearch();
    window.requestAnimationFrame(() => {
      if (state.resourcePalette.screen === RESOURCE_PALETTE_SCREENS.SEARCH) {
        elements.resourceSearch.focus();
      } else {
        elements.resourceCreateKindButtons.find((button) => !button.disabled)?.focus();
      }
    });
  }

  async function placeResource(
    resolveNextResource,
    operation,
    initialKey = null,
  ) {
    if (state.saving) return;

    state.saving = true;
    state.resourceAction = operation;
    state.resourcePlacement = beginResourcePlacement(
      state.resourcePlacement,
      initialKey,
    );
    state.resourcePalette = {
      ...state.resourcePalette,
      actionError: null,
    };
    root.dataset.saving = 'true';
    syncResourceControls();
    renderResourceSearch();
    let resource = null;
    let placementCompleted = false;
    let shouldRefreshSearch = false;
    let placedItem = null;
    try {
      resource = await resolveNextResource();
      if (!resource || resourceIsOnCanvas(resource)) return;
      const insertion = planResourceInsertion(resource);
      if (insertion.movedExisting.length > 0) {
        const layoutResult = await api.updateLayout({
          baseRevision: state.canvas.revision,
          changes: insertion.movedExisting,
        });
        state.canvas.revision = layoutResult.revision;
        insertion.movedExisting.forEach((change) => {
          const item = itemById(change.itemId);
          if (item) Object.assign(item, { x: change.x, y: change.y });
        });
      }

      const result = await api.addItem({
        kind: resource.kind,
        resource_id: resource.resource_id,
        x: insertion.position.x,
        y: insertion.position.y,
      });
      state.canvas.revision = result.revision;
      state.canvas.items.push(result.item);
      placedItem = result.item;
      state.resourceHydration = upsertHydratedResource(
        state.resourceHydration,
        resource,
      );
      const placedKey = resourceKey(resource.kind, resource.resource_id);
      showCompletedPlacement(placedKey);
      placementCompleted = true;
      state.resourcePalette = resetResourcePaletteAfterPlacement(
        state.resourcePalette,
      );
      state.selectedSearchCommandKey = null;
      shouldRefreshSearch = true;
      renderCanvas();
      selectFirstAvailableSearchCommand();
    } catch (error) {
      if (resource && operation === 'create') {
        const key = resourceKey(resource.kind, resource.resource_id);
        state.resourcePalette = {
          ...state.resourcePalette,
          screen: RESOURCE_PALETTE_SCREENS.SEARCH,
          draft: {
            ...state.resourcePalette.draft,
            selectedKind: null,
          },
          search: {
            ...state.resourcePalette.search,
            status: 'success',
            results: [
              resource,
              ...state.resourcePalette.search.results.filter((item) => (
                resourceKey(item.kind, item.resource_id) !== key
              )),
            ],
            error: null,
          },
          actionError: new Error(
            `Created in ${CARD_TYPE_CONFIG[resource.kind].sourceLabel}, but couldn’t place it on the canvas. Try again.`,
          ),
        };
        state.selectedSearchCommandKey = key;
      } else {
        state.resourcePalette = {
          ...state.resourcePalette,
          actionError: error,
        };
      }
    } finally {
      if (!placementCompleted) {
        state.resourcePlacement = cancelResourcePlacement(
          state.resourcePlacement,
        );
      }
      state.saving = false;
      state.resourceAction = null;
      delete root.dataset.saving;
      syncResourceControls();
      if (shouldRefreshSearch) {
        queueCurrentResourceSearch({ immediate: true });
      } else {
        renderResourceSearch();
      }
    }
    return placedItem;
  }

  async function attachDecompositionChild(item) {
    const parentId = state.decompositionAddParentId
      ?? (isDecompositionView() ? state.workspaceView.rootItemId : null);
    if (
      !state.canvas
      || !parentId
      || item?.kind !== CARD_TYPES.ACTION
      || item.id === parentId
      || decompositionTargetIds(parentId).includes(item.id)
    ) return;

    await layoutUpdates.whenIdle();
    if (state.saving) return;
    state.saving = true;
    root.dataset.saving = 'true';
    syncResourceControls();
    try {
      const result = await api.replaceRelations({
        sourceItemId: parentId,
        kind: ConnectionKind.DECOMPOSES,
        baseRevision: state.canvas.revision,
        targetItemIds: [...decompositionTargetIds(parentId), item.id],
      });
      state.canvas.revision = result.revision;
      state.connections = [
        ...state.connections.filter((connection) => !(
          connection.sourceId === parentId
          && connection.kind === ConnectionKind.DECOMPOSES
        )),
        ...(result.connections ?? []).map(normalizeConnection),
      ];
      state.selectedSearchCommandKey = null;
      renderCanvas();
      window.requestAnimationFrame(() => fitCanvasContent({ persist: false }));
    } catch (error) {
      if (error.status === 409) await loadCanvas();
      state.resourcePalette = {
        ...state.resourcePalette,
        actionError: error,
      };
      renderResourceSearch();
      showCanvasActionToast(error.message || 'Couldn’t add this step.');
    } finally {
      state.saving = false;
      delete root.dataset.saving;
      syncResourceControls();
    }
  }

  async function addResource(resource) {
    if (state.decompositionAddParentId) {
      if (resource.kind !== CARD_TYPES.ACTION) return;
      let item = (state.canvas?.items ?? []).find((candidate) => (
        candidate.kind === resource.kind
        && candidate.resource_id === resource.resource_id
      ));
      if (!item) {
        item = await placeResource(
          () => Promise.resolve(resource),
          'add',
          resourceKey(resource.kind, resource.resource_id),
        );
      }
      if (item) await attachDecompositionChild(item);
      return;
    }
    if (resourceIsOnCanvas(resource)) return;
    await placeResource(
      () => Promise.resolve(resource),
      'add',
      resourceKey(resource.kind, resource.resource_id),
    );
  }

  async function createResourceAndPlace(kind) {
    const proposal = resourceCreationOptions().find(
      (option) => option.kind === kind,
    );
    if (!proposal?.canCreate) return;

    const item = await placeResource(async () => {
      const payload = await catalogApi.create({
        kind: proposal.kind,
        title: proposal.title,
        parent: null,
      });
      return payload.resource;
    }, 'create');
    if (item && state.decompositionAddParentId) {
      await attachDecompositionChild(item);
    }
  }

  function openDecompositionStepPicker() {
    if (!isDecompositionView()) return;
    openResourceSearch();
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
      || state.connectionEditor
    ) return;

    await layoutUpdates.whenIdle();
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
    elements.connectionRetry.disabled = state.loading;
    elements.connectionRetry.textContent = state.loading
      ? 'Trying…'
      : 'Try again';
  }

  function setWorkspaceView(view, { replace = false, fit = true } = {}) {
    const enteringDecomposition = (
      view.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION
      && !isDecompositionView()
    );
    if (enteringDecomposition) {
      boardCameraBeforeView = viewportController.getCamera();
    }
    state.workspaceView = view;
    state.decompositionAddParentId = null;
    state.connectionEditor = null;
    clearCanvasSelection();
    closeResourceSearch();
    const url = workspaceViewUrl(window.location, view);
    window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
    renderWorkspace();
    if (
      view.mode === WORKSPACE_VIEW_MODES.UPSTREAM
      && !state.upstream.loaded
      && !state.upstream.loading
    ) {
      void loadUpstream();
    } else if (
      view.mode !== WORKSPACE_VIEW_MODES.UPSTREAM
      && !state.canvas
      && state.sessionStatus === 'authenticated'
    ) {
      void loadCanvas();
    }
    if (view.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION && fit) {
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

  function closeDecomposition(options = {}) {
    setWorkspaceView(createWorkspaceView(), options);
  }

  function renderCanvas() {
    const authenticated = state.sessionStatus === 'authenticated';
    renderConnectionStatus();
    elements.canvasItems.replaceChildren();
    cardElements.clear();
    decompositionAddStepElement = null;

    if (!authenticated) {
      canvasPresentation = null;
      elements.emptyState.hidden = true;
      return;
    }

    canvasPresentation = buildCanvasPresentation();
    if (
      isDecompositionView()
      && canvasPresentation.mode !== WORKSPACE_VIEW_MODES.DECOMPOSITION
    ) {
      state.workspaceView = createWorkspaceView();
      window.history.replaceState(
        {},
        '',
        workspaceViewUrl(window.location, state.workspaceView),
      );
      canvasPresentation = buildCanvasPresentation();
    }
    const items = canvasPresentation.items;
    const decomposition = (
      canvasPresentation.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION
    );
    root.classList.toggle('is-decomposition-view', decomposition);
    elements.decompositionHeader.hidden = !decomposition;

    for (const item of items) {
      if (item.kind === CARD_TYPES.VECTOR) continue;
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
      position.dataset.itemId = item.id;
      position.style.zIndex = '2';
      position.innerHTML = decomposition
        ? decompositionCardView({
            title: resource.title,
            role: item.id === canvasPresentation.rootId ? 'root' : 'step',
            loading,
            canOpen: canOpenAction,
          })
        : cardView({
            type: item.kind,
            title: resource.title,
            loading,
            canOpen: canOpenAction,
            controls: true,
          });
      position.classList.toggle(
        'is-decomposition-root',
        decomposition && item.id === canvasPresentation.rootId,
      );
      const connectionButton = position.querySelector('.connection-button');
      const removeButton = position.querySelector('.canvas-card-remove');
      const openButton = position.querySelector('[data-card-open]');
      if (openButton && canOpenAction) {
        openButton.addEventListener('click', (event) => {
          event.stopPropagation();
          openDecomposition(item.id);
        });
      }
      connectionButton?.addEventListener('click', (event) => {
        event.stopPropagation();
        handleConnectionButton(item);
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
    }
    if (decomposition && canvasPresentation.addStep) {
      decompositionAddStepElement = document.createElement('button');
      decompositionAddStepElement.type = 'button';
      decompositionAddStepElement.className = 'decomposition-add-step';
      decompositionAddStepElement.innerHTML = `${icon('plus')}<span>Add step</span>`;
      decompositionAddStepElement.style.transform = (
        `translate3d(${canvasPresentation.addStep.x}px, ${canvasPresentation.addStep.y}px, 0)`
      );
      decompositionAddStepElement.addEventListener('click', () => {
        openDecompositionStepPicker();
      });
      elements.canvasItems.append(decompositionAddStepElement);
    }
    renderConnectionUi();
    renderCanvasSelectionUi();
    renderScheduler.request({
      allItems: true,
      rebuildGeometry: true,
    });

    const showLoading = state.loading && !state.canvas;
    const showEmpty = (
      !state.loading
      && !state.error
      && items.length === 0
    );

    elements.emptyState.hidden = !(showLoading || showEmpty);
    elements.emptyAction.hidden = !showEmpty;
    if (showLoading) {
      elements.emptyTitle.textContent = 'Opening your Actions canvas';
      elements.emptyCopy.textContent = 'Loading your canvas…';
    } else if (showEmpty) {
      elements.emptyTitle.textContent = 'Your Actions canvas is empty';
      elements.emptyCopy.textContent = 'Search for a resource to begin.';
      elements.emptyAction.textContent = 'Search resources';
    }
  }

  async function loadCanvas() {
    if (state.sessionStatus !== 'authenticated') {
      return;
    }
    state.loading = true;
    state.connectionEditor = null;
    connectionUpdates.clear();
    state.canvasSelection = createCanvasSelection();
    renderCanvasSelectionMarquee(null);
    renderConnectionStatus();
    try {
      state.canvas = await api.getCanvas();
      state.connections = (state.canvas.connections ?? []).map(normalizeConnection);
      state.error = null;
      void loadResources();
    } catch (error) {
      state.error = error;
      state.connectionStatusDismissed = false;
    } finally {
      state.loading = false;
      renderCanvas();
      if (isDecompositionView() && state.canvas) {
        window.requestAnimationFrame(() => fitCanvasContent({ persist: false }));
      }
    }
  }

  elements.resourceSearch.addEventListener('focus', () => {
    if (!state.searchOpen) openResourceSearch();
  });
  elements.resourceSearch.addEventListener('input', scheduleResourceSearch);
  elements.resourceSearchClear.addEventListener('click', () => {
    elements.resourceSearch.value = '';
    syncResourceControls();
    scheduleResourceSearch();
    elements.resourceSearch.focus();
  });
  elements.resourceSearchFilters.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-resource-search-filter]')) {
      event.preventDefault();
    }
  });
  elements.resourceSearchFilters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-resource-search-filter]');
    if (!button) return;

    const nextPalette = changeResourceFilter(
      state.resourcePalette,
      button.dataset.resourceSearchFilter,
    );
    if (nextPalette === state.resourcePalette) return;

    state.resourcePalette = nextPalette;
    state.selectedSearchCommandKey = null;
    queueCurrentResourceSearch({ immediate: true });
  });
  elements.resourceCreateStart.addEventListener('pointermove', () => {
    if (state.selectedSearchCommandKey === CREATE_SEARCH_COMMAND_KEY) return;
    state.selectedSearchCommandKey = CREATE_SEARCH_COMMAND_KEY;
    renderResourceSearch();
  });
  elements.resourceCreateStart.addEventListener('click', () => {
    state.selectedSearchCommandKey = CREATE_SEARCH_COMMAND_KEY;
    if (state.decompositionAddParentId) {
      void createResourceAndPlace(CARD_TYPES.ACTION);
      return;
    }
    state.resourcePalette = beginResourceCreation(state.resourcePalette);
    renderResourceSearch();
    window.requestAnimationFrame(() => {
      elements.resourceCreateKindButtons.find((button) => !button.disabled)?.focus();
    });
  });
  elements.resourceCreateBack.addEventListener('click', returnToPreviousResourceScreen);
  elements.resourceCreateKinds.addEventListener('click', (event) => {
    const button = event.target.closest('[data-resource-create-kind]');
    if (!button || button.disabled || state.saving) return;
    const kind = button.dataset.resourceCreateKind;
    state.resourcePalette = chooseResourceKind(
      state.resourcePalette,
      kind,
    );
    renderResourceSearch();
    void createResourceAndPlace(kind).then(() => {
      if (state.resourcePalette.screen === RESOURCE_PALETTE_SCREENS.SEARCH) {
        window.requestAnimationFrame(() => elements.resourceSearch.focus());
      }
    });
  });
  elements.resourceCreateKinds.addEventListener('keydown', (event) => {
    const next = findSpatialNeighbor(
      elements.resourceCreateKindButtons,
      document.activeElement,
      event.key,
    );
    if (!next) return;
    event.preventDefault();
    next.focus();
  });
  elements.resourceSearch.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveResourceSelection(event.key === 'ArrowDown' ? 1 : -1);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      activateSelectedSearchCommand();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeResourceSearch();
    }
  });
  elements.upstreamSearch.addEventListener('input', () => {
    state.upstream = changeUpstreamQuery(
      state.upstream,
      elements.upstreamSearch.value,
    );
    renderUpstream();
    elements.upstreamSearchClear.hidden = !state.upstream.query;
  });
  elements.upstreamSearch.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void createUpstreamAction();
      return;
    }
    if (event.key === 'Escape' && state.upstream.query) {
      event.preventDefault();
      state.upstream = changeUpstreamQuery(state.upstream, '');
      renderWorkspace();
    }
  });
  elements.upstreamSearchClear.addEventListener('click', () => {
    state.upstream = changeUpstreamQuery(state.upstream, '');
    renderWorkspace();
    elements.upstreamSearch.focus();
  });
  elements.workspaceSwitch.addEventListener('click', () => {
    setWorkspaceView(
      isUpstreamView()
        ? createWorkspaceView()
        : openUpstreamView(),
    );
  });
  elements.emptyAction.addEventListener('click', openResourceSearch);
  elements.decompositionBack.addEventListener('click', () => {
    closeDecomposition();
  });
  elements.connectionRetry.addEventListener('click', () => {
    void (isUpstreamView() ? loadUpstream() : loadCanvas());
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
      elements.resourceEditorSave.disabled = !canSaveResourceEditor(
        state.resourceEditor,
      );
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
    if (event.target === elements.resourceEditorBackdrop) closeEditor();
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
    await authSession.signOut();
    closeResourceSearch();
    window.clearTimeout(searchTimer);
    window.clearTimeout(placementFeedbackTimer);
    placementFeedbackTimer = null;
    searchAbortController?.abort();
    searchAbortController = null;
    state.resourcePalette = createResourcePaletteState();
    state.resourcePlacement = createResourcePlacementState();
    state.selectedSearchCommandKey = null;
    elements.resourceSearch.value = '';
    renderResourceSearch();
    state.canvas = null;
    state.upstream = createUpstreamState();
    state.connections = [];
    state.connectionEditor = null;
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
    state.loading = false;
    viewportController.reset();
    renderSession();
    renderCanvas();
  }

  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.composer')) {
      closeResourceSearch();
    }
    if (
      state.connectionEditor
      && event.button === 0
      && event.target instanceof Element
      && event.target.closest('[data-canvas-viewport]')
      && !event.target.closest('.canvas-card-position, button, input, textarea, select, a')
    ) {
      closeConnectionEditor();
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
      closeEditor();
      return;
    }
    if (
      isUpstreamView()
      && (event.metaKey || event.ctrlKey)
      && !event.altKey
      && event.code === 'KeyK'
      && !elements.upstreamSearch.disabled
    ) {
      event.preventDefault();
      elements.upstreamSearch.focus();
      return;
    }
    if (
      (event.metaKey || event.ctrlKey)
      && !event.altKey
      && event.code === 'KeyK'
      && !elements.resourceSearch.disabled
    ) {
      event.preventDefault();
      elements.resourceSearch.focus();
      return;
    }
    if (
      state.connectionEditor
      && (event.key === 'Enter' || event.key === 'Escape')
    ) {
      event.preventDefault();
      closeConnectionEditor();
      return;
    }
    const typing = event.target instanceof Element
      && Boolean(event.target.closest('input, textarea, [contenteditable="true"]'));
    if (
      !state.searchOpen
      && state.canvasSelection.selectedIds.size > 0
      && !typing
      && (event.metaKey || event.ctrlKey)
      && !event.altKey
      && event.code === 'KeyA'
    ) {
      event.preventDefault();
      state.canvasSelection = setCanvasSelectionIds(
        state.canvasSelection,
        (state.canvas?.items ?? []).map(({ id }) => id),
      );
      renderCanvasSelectionUi();
      return;
    }
    if (
      !state.searchOpen
      && state.canvasSelection.selectedIds.size > 0
      && !typing
      && event.key === 'Escape'
    ) {
      event.preventDefault();
      clearCanvasSelection();
      return;
    }
    if (event.key === 'Escape') {
      if (state.searchOpen) {
        if (state.resourcePalette.screen === RESOURCE_PALETTE_SCREENS.SEARCH) {
          closeResourceSearch();
        } else {
          returnToPreviousResourceScreen();
        }
        return;
      }
      if (isDecompositionView()) {
        event.preventDefault();
        closeDecomposition();
        return;
      }
      account.close();
      account.focusTrigger();
    }
  });

  elements.canvasSelectionClear.addEventListener('click', clearCanvasSelection);
  elements.canvasSelectionDone.addEventListener('click', clearCanvasSelection);
  elements.canvasActionUndo.addEventListener('click', () => {
    void undoItemRemoval();
  });
  elements.fitCanvas.addEventListener('click', fitCanvasContent);
  elements.toggleMinimap.addEventListener('click', () => {
    setMinimapCollapsed(elements.navigationHud.dataset.collapsed !== 'true');
  });
  setMinimapCollapsed(initialMinimapCollapsed(), { persist: false });

  window.addEventListener('popstate', () => {
    const previousMode = state.workspaceView.mode;
    state.workspaceView = parseWorkspaceView(window.location);
    state.decompositionAddParentId = null;
    clearCanvasSelection();
    closeResourceSearch();
    renderWorkspace();
    if (
      isUpstreamView()
      && !state.upstream.loaded
      && !state.upstream.loading
    ) {
      void loadUpstream();
    } else if (
      !isUpstreamView()
      && !state.canvas
      && state.sessionStatus === 'authenticated'
    ) {
      void loadCanvas();
    }
    if (isDecompositionView()) {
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
    state.error = session.error ?? null;
    state.loading = session.status === 'authenticated';
    viewportController.reset(
      session.status === 'authenticated'
        ? loadCanvasCamera(localStorage, session.user.id)
        : null,
    );
    renderSession();
    renderWorkspace();

    if (session.status === 'authenticated') {
      if (isUpstreamView()) {
        await loadUpstream();
      } else {
        await loadCanvas();
      }
    }
  }

  initialize();
}

