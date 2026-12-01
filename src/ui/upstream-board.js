import { UPSTREAM_STAGES } from '../domain/upstream-state.js';

function upstreamCard(action, { draggable }) {
  const card = document.createElement('article');
  card.className = 'upstream-card';
  card.dataset.upstreamActionId = action.id;
  card.draggable = draggable;
  card.tabIndex = 0;
  card.setAttribute('aria-label', action.title);

  const title = document.createElement('strong');
  title.textContent = action.title;
  card.append(title);
  return card;
}

function insertionPosition(container, clientY, draggedActionId) {
  const cards = [...container.querySelectorAll('.upstream-card')]
    .filter((card) => card.dataset.upstreamActionId !== draggedActionId);
  const index = cards.findIndex((card) => {
    const rectangle = card.getBoundingClientRect();
    return clientY < rectangle.top + rectangle.height / 2;
  });
  return index < 0 ? cards.length : index;
}

function showDropIndicator(container, position, draggedActionId) {
  container.querySelector('.upstream-drop-indicator')?.remove();
  const indicator = document.createElement('div');
  indicator.className = 'upstream-drop-indicator';
  indicator.setAttribute('aria-hidden', 'true');

  const cards = [...container.querySelectorAll('.upstream-card')]
    .filter((card) => card.dataset.upstreamActionId !== draggedActionId);
  if (position >= cards.length) {
    container.append(indicator);
  } else {
    cards[position].before(indicator);
  }
}

export function mountUpstreamBoard(root, { onMove }) {
  let draggedActionId = null;
  let dropTarget = null;

  function clearDragUi() {
    root.querySelector('.upstream-drop-indicator')?.remove();
    root.querySelector('.is-dragging')?.classList.remove('is-dragging');
    root.querySelector('.is-drop-target')?.classList.remove('is-drop-target');
    draggedActionId = null;
    dropTarget = null;
  }

  root.addEventListener('dragstart', (event) => {
    if (!(event.target instanceof Element)) return;
    const card = event.target.closest('[data-upstream-action-id]');
    if (!card || card.draggable !== true) return;
    draggedActionId = card.dataset.upstreamActionId;
    card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', draggedActionId);
  });

  root.addEventListener('dragover', (event) => {
    if (!draggedActionId) return;
    if (!(event.target instanceof Element)) return;
    const container = event.target.closest('[data-upstream-stage-items]');
    if (!container) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';

    const column = container.closest('[data-upstream-stage]');
    const stage = column.dataset.upstreamStage;
    const position = insertionPosition(
      container,
      event.clientY,
      draggedActionId,
    );
    root.querySelector('.is-drop-target')?.classList.remove('is-drop-target');
    column.classList.add('is-drop-target');
    root.querySelector('.upstream-drop-indicator')?.remove();
    showDropIndicator(container, position, draggedActionId);
    dropTarget = { stage, position };
  });

  root.addEventListener('drop', (event) => {
    if (!draggedActionId || !dropTarget) return;
    event.preventDefault();
    const actionId = draggedActionId;
    const target = dropTarget;
    clearDragUi();
    onMove({ actionId, ...target });
  });

  root.addEventListener('dragend', clearDragUi);

  return Object.freeze({
    render({ items, query, loading, saving, error }) {
      clearDragUi();
      root.replaceChildren();
      const draggable = !query.trim() && !loading && !saving;

      for (const stage of UPSTREAM_STAGES) {
        const column = document.createElement('section');
        column.className = 'upstream-column';
        column.dataset.upstreamStage = stage.id;

        const heading = document.createElement('h2');
        heading.textContent = stage.label;

        const stageItems = document.createElement('div');
        stageItems.className = 'upstream-column__items';
        stageItems.dataset.upstreamStageItems = '';
        stageItems.append(
          ...items
            .filter(({ upstream_stage: itemStage }) => itemStage === stage.id)
            .sort((left, right) => left.upstream_rank - right.upstream_rank)
            .map((item) => upstreamCard(item, { draggable })),
        );
        column.append(heading, stageItems);
        root.append(column);
      }

      if (loading || error) {
        const status = document.createElement('p');
        status.className = 'upstream__status';
        status.setAttribute('role', 'status');
        status.textContent = loading
          ? 'Loading actions…'
          : error.message || 'Couldn’t load actions.';
        root.append(status);
      }
    },
  });
}
