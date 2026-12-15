import { CARD_TYPE_CONFIG } from './card-types.js';

export function resourceKey(kind, resourceId) {
  return `${kind}:${resourceId}`;
}

function referenceKey({ kind, resource_id: resourceId }) {
  return resourceKey(kind, resourceId);
}

export function createResourceHydrationState() {
  return {
    resources: new Map(),
    pendingKeys: new Set(),
  };
}

export function beginResourceHydration(state, references) {
  const currentKeys = new Set(references.map(referenceKey));
  const resources = new Map(
    [...state.resources].filter(([key]) => currentKeys.has(key)),
  );
  const pendingKeys = new Set(
    [...currentKeys].filter((key) => !resources.has(key)),
  );

  return { resources, pendingKeys };
}

export function completeResourceHydration(state, references, payload) {
  const resolvedResources = new Map(
    (payload.results ?? []).map((resource) => [
      resourceKey(resource.kind, resource.resource_id),
      resource,
    ]),
  );
  const unavailableSources = new Set(payload.unavailable_sources ?? []);
  const resources = new Map();

  references.forEach((reference) => {
    const key = referenceKey(reference);
    const resolved = resolvedResources.get(key);
    if (resolved) {
      const current = state.resources.get(key);
      resources.set(key, reference.kind === 'thought' && current?.version > resolved.version
        ? current : resolved);
      return;
    }

    const source = CARD_TYPE_CONFIG[reference.kind]?.source;
    if (unavailableSources.has(source) && state.resources.has(key)) {
      resources.set(key, state.resources.get(key));
    }
  });

  return {
    resources,
    pendingKeys: new Set(),
  };
}

export function failResourceHydration(state) {
  return {
    resources: state.resources,
    pendingKeys: new Set(),
  };
}

export function getHydratedResource(state, kind, resourceId) {
  return state.resources.get(resourceKey(kind, resourceId)) ?? null;
}

export function isResourceHydrating(state, kind, resourceId) {
  return state.pendingKeys.has(resourceKey(kind, resourceId));
}

export function upsertHydratedResource(state, resource) {
  const resources = new Map(state.resources);
  const pendingKeys = new Set(state.pendingKeys);
  const key = resourceKey(resource.kind, resource.resource_id);

  const current = resources.get(key);
  // Text and knowledge-kind edits return a lightweight reference without edges.
  if (resource.kind === 'thought' && current?.connections && !resource.connections) {
    resource = { ...resource, connections: current.connections };
  }
  resources.set(key, resource);
  pendingKeys.delete(key);
  return { resources, pendingKeys };
}

export function removeHydratedResource(state, kind, resourceId) {
  const resources = new Map(state.resources);
  const pendingKeys = new Set(state.pendingKeys);
  const key = resourceKey(kind, resourceId);

  resources.delete(key);
  pendingKeys.delete(key);
  return { resources, pendingKeys };
}
