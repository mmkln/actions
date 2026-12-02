import {
  UPSTREAM_STAGES,
  matchesUpstreamQuery,
} from '../domain/upstream-state.js';

function upstreamCard(action, { draggable }) {
  const card = document.createElement('article');
  card.className = 'upstream-card';
  card.dataset.upstreamActionId = action.id;
  card.draggable = draggable;
  card.tabIndex = 0;
  card.setAttribute('role', 'listitem');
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

function autoScrollList(container, clientY) {
  const rectangle = container.getBoundingClientRect();
  const edge = 56;
  const speed = 14;

  if (clientY < rectangle.top + edge) {
    container.scrollTop -= speed;
  } else if (clientY > rectangle.bottom - edge) {
    container.scrollTop += speed;
  }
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

export function upstreamDropPosition(
  actions,
  visibleActions,
  visiblePosition,
  draggedActionId,
) {
  const remainingActions = actions.filter(({ id }) => id !== draggedActionId);
  const remainingVisibleActions = visibleActions.filter(
    ({ id }) => id !== draggedActionId,
  );
  const nextVisibleAction = remainingVisibleActions[visiblePosition];

  if (nextVisibleAction) {
    return remainingActions.findIndex(({ id }) => id === nextVisibleAction.id);
  }

  const previousVisibleAction = remainingVisibleActions[visiblePosition - 1];
  if (!previousVisibleAction) return remainingActions.length;

  return (
    remainingActions.findIndex(({ id }) => id === previousVisibleAction.id) + 1
  );
}

export function mountUpstreamBoard(root, { onMove }) {
  let draggedActionId = null;
  let dropTarget = null;
  const scrollTopByStage = new Map();
  const actionsByStage = new Map();
  const visibleActionsByStage = new Map();

  function rememberScrollPositions() {
    for (const list of root.querySelectorAll('[data-upstream-stage-items]')) {
      const column = list.closest('[data-upstream-stage]');
      if (!column) continue;
      scrollTopByStage.set(column.dataset.upstreamStage, list.scrollTop);
    }
  }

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
    autoScrollList(container, event.clientY);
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
    const position = upstreamDropPosition(
      actionsByStage.get(target.stage) ?? [],
      visibleActionsByStage.get(target.stage) ?? [],
      target.position,
      actionId,
    );
    clearDragUi();
    onMove({ actionId, stage: target.stage, position });
  });

  root.addEventListener('dragend', clearDragUi);

  return Object.freeze({
    render({ items, query = '', loading, saving, error }) {
      rememberScrollPositions();
      clearDragUi();
      root.replaceChildren();
      actionsByStage.clear();
      visibleActionsByStage.clear();
      const draggable = !loading && !saving;

      for (const stage of UPSTREAM_STAGES) {
        const actions = items
          .filter(({ upstream_stage: itemStage }) => itemStage === stage.id)
          .sort((left, right) => left.upstream_rank - right.upstream_rank);
        const visibleActions = actions.filter((action) => (
          matchesUpstreamQuery(action, query)
        ));
        actionsByStage.set(stage.id, actions);
        visibleActionsByStage.set(stage.id, visibleActions);

        const column = document.createElement('section');
        column.className = 'upstream-column';
        column.dataset.upstreamStage = stage.id;

        const header = document.createElement('header');
        header.className = 'upstream-column__header';

        const heading = document.createElement('h2');
        heading.textContent = stage.label;

        const count = document.createElement('span');
        count.className = 'upstream-column__count';
        count.textContent = actions.length;
        count.setAttribute('aria-label', `${actions.length} actions`);
        header.append(heading, count);

        const stageItems = document.createElement('div');
        stageItems.className = 'upstream-column__items';
        stageItems.dataset.upstreamStageItems = '';
        stageItems.tabIndex = 0;
        stageItems.setAttribute('role', 'list');
        stageItems.setAttribute('aria-label', `${stage.label} actions`);
        stageItems.append(
          ...visibleActions.map((item) => upstreamCard(item, { draggable })),
        );
        column.append(header, stageItems);
        root.append(column);
        stageItems.scrollTop = scrollTopByStage.get(stage.id) ?? 0;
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
