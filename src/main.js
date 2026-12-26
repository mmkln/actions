import './styles.css';
import './ui/connection-controls.css';
import './ui/card-resize.css';
import './features/canvas-creation/styles.css';
import './features/resource-palette/resource-palette.css';
import './features/context-navigator/styles.css';
import './features/graph-workspace/styles.css';
import './features/orbital-map/styles.css';
import './features/requirements/styles.css';
import './features/action-workspace/styles.css';
import './canvas/membrane/theme.css';
import './canvas/membrane/nodes.css';
import './features/guest-landing/styles.css';
import './ui/entry.css';
import { createGlassRenderer } from './canvas/membrane/glass-renderer.js';
import { createBoardWithContextNavigator } from './features/context-navigator/board-adapter.js';

import { mountApp } from './app.js';
import { resolveActionsApiUrl } from './config.js';
import { createApiClient } from './data/api-client.js';
import { createActionsApi } from './data/actions-api.js';
import { createAuthSession } from './data/auth-session.js';
import { createResourceCatalogApi } from './data/resource-catalog-api.js';
import { createThemeController } from './data/theme-controller.js';
import { createUpstreamApi } from './data/upstream-api.js';
import { createActionGraphApi } from './data/action-graph-api.js';
import { createRequirementGraphApi } from './data/requirement-graph-api.js';


const root = document.querySelector('#app');
if (!root) {
  throw new Error('App root was not found');
}

const apiBaseUrl = resolveActionsApiUrl({
  configuredUrl: import.meta.env.VITE_ACTIONS_API_URL,
  hostname: window.location.hostname,
});

const authSession = createAuthSession({
  apiBaseUrl,
  authMode: import.meta.env.VITE_ACTIONS_AUTH_MODE ?? 'sso',
});
const apiClient = createApiClient({ apiBaseUrl, authSession });
const api = createActionsApi({ request: apiClient.request });
const catalogApi = createResourceCatalogApi({ request: apiClient.request });
const upstreamApi = createUpstreamApi({ request: apiClient.request });
const actionGraphApi = createActionGraphApi({ request: apiClient.request });
const themeController = createThemeController();

mountApp(root, {
  api,
  catalogApi,
  upstreamApi,
  actionGraphApi,
  requirementGraphApi: createRequirementGraphApi({ request: apiClient.request }),
  authSession,
  themeController,
  createBoard: createBoardWithContextNavigator,
  createGlassRenderer: import.meta.env.VITE_CANVAS_RENDERER === 'classic'
    ? null : createGlassRenderer,
});

