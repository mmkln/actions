import { icon } from '../../ui/icons.js';
import { applyTicketLayout, membraneStubView } from '../../ui/membrane-node.js';

// The menu lives in screen coordinates. Only placement uses world coordinates.
export function screenRect(plan, viewport, camera) {
  const { position, geometry } = plan;
  const bounds = viewport.getBoundingClientRect();
  return {
    left: bounds.left + camera.x + position.x * camera.scale,
    top: bounds.top + camera.y + position.y * camera.scale,
    width: geometry.width * camera.scale,
    height: geometry.height * camera.scale,
  };
}

export function setDraftAppearance(element, appearance) {
  element.dataset.lens = appearance?.shape ?? 'card';
  if (appearance) element.dataset.layout = appearance.layout;
  if (appearance?.accent) element.dataset.accent = appearance.accent;
}

export function paintOutline(element, geometry) {
  if (geometry.appearance?.shape === 'text') return;
  const { pathData, width, height } = geometry;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'creation-outline');
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = pathData
    ? '<path d="' + pathData + '"/>'
    : '<rect width="100%" height="100%" rx="14"/>';
  element.prepend(svg);
}

export function showPreview(layer, choice, plan, viewport, camera) {
  layer.querySelector('.creation-ghost')?.remove();
  if (!plan) return;
  const ghost = document.createElement('div');
  ghost.className = 'creation-ghost';
  ghost.dataset.kind = choice.knowledgeKind || choice.kind;
  setDraftAppearance(ghost, plan.geometry.appearance);
  ghost.setAttribute('aria-hidden', 'true');
  const box = screenRect(plan, viewport, camera);
  for (const [key, value] of Object.entries(box)) ghost.style[key] = value + 'px';
  paintOutline(ghost, plan.geometry);
  if (plan.geometry.ticket) {
    applyTicketLayout(ghost, camera.scale, camera.scale);
    ghost.insertAdjacentHTML('beforeend', membraneStubView(plan.geometry.appearance));
  }
  if (choice.kind === 'thought') ghost.insertAdjacentHTML('beforeend', icon(choice.icon));
  else ghost.append('+');
  layer.prepend(ghost);
}
