import { openActionView } from '../../domain/workspace-view.js';
import { actionGraph, actionLabels } from '../action-graph/definition.js';
import { createGraphWorkspace } from '../graph-workspace/controller.js';
import { createCardMap } from './card-map.js';
import { visibleActions } from './scope.js';

export function createActionWorkspace({ resolvePlacement, createGlassRenderer, themeController, ...options }) {
  return createGraphWorkspace(options, {
    ...actionGraph,
    labels: { ...actionLabels, map: 'Структура дії' },
    presentation: {
      id: 'cards',
      className: 'is-membrane',
      markup: () => ({
        surfaceClass: 'canvas-dot-grid',
        layers: '<canvas id="dep-glass" class="glass-canvas" aria-hidden="true"></canvas>',
      }),
      mount({ get, select, remember, interactions }) {
        return createCardMap(get, select, remember, interactions, { createGlassRenderer, themeController });
      },
    },
    async resolveRoute(route) {
      if (!route.legacyItemId) return route;
      const id = await resolvePlacement(route.legacyItemId);
      return id ? openActionView(id) : route;
    },
    resolveScope(model, { rootActionId }) {
      const visible = visibleActions(model, rootActionId);
      return visible
        ? { visible, rootActionId, fallbackId: rootActionId }
        : { error: ['Дію не знайдено', 'Поверніться на канвас і відкрийте іншу дію.'] };
    },
    toView(id, mode, route, scope) {
      // Only drilling down or following a link outside the branch changes the root.
      const enter = mode === 'branch' || !scope.visible.has(id);
      return openActionView(enter ? id : route.rootActionId, id);
    },
  });
}
