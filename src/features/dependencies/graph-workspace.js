import { createRows, el, icon, mapMarkup } from './view.js';
import { setupSearch } from './search.js';
import { writeRelation, relationError } from './relations.js';
import { createRelationMenu } from './relation-menu.js';

// A visit owns its DOM, camera, observer, and read requests. No graph cache
// survives leaving the page (other workspaces can change actions).
export function createGraphWorkspace({ host, api, navigate, onExit, onActionCreated, resolvePlacement, setCompleted }, definition) {
  const { createMap, project, renderPanel, labels, selectionKey, relations } = definition;
  let visit;
  let route;
  let pendingWrite;
  function deactivate() {
    visit?.destroy();
    visit = null;
  }

  function mount() {
    const historyKey = route.mode;
    host.classList.toggle('is-membrane', !!definition.cards);
    host.dataset.graph = historyKey;
    host.setAttribute('aria-label', labels.map);
    host.innerHTML = mapMarkup(labels, definition.cards);
    const get = (key) => host.querySelector('#dep-' + key);
    const details = get('details');
    const toggle = get('toggle-details');
    const empty = get('empty');
    const previous = get('prev');
    const legend = get('legend');
    const notice = get('notice');
    const busy = () => saving || !!request || disposed || !model;
    const map = createMap(get, select, scheduleRemember, {
      busy, defaultKind: relations.defaultKind, open: (draft) => menu.open(draft),
    });
    const menu = createRelationMenu({ get, map, current: () => model, select, change, busy, relations });
    let inverse;
    get('dismiss').onclick = () => {
      notice.hidden = true;
      inverse = null;
    };
    get('undo').onclick = async () => {
      if (!inverse || busy()) return;
      try {
        await change(inverse, true);
      } catch (e) {
        notice.querySelector('span').textContent = relationError(e);
      }
    };
    const search = labels.search && setupSearch(get, () => ({ model, rows }), labels.notFound);
    let model, rows, selected, request, timer;
    let saving = false;
    let disposed = false;

    function showDetails(visible) {
      details.hidden = !visible;
      toggle.setAttribute('aria-expanded', String(visible));
      toggle.title = visible ? 'Сховати деталі' : 'Показати деталі';
      toggle.setAttribute('aria-label', toggle.title);
    }
    showDetails(false);
    toggle.onclick = () => showDetails(details.hidden);
    get('back').onclick = onExit;
    get('retry').onclick = () => load({ force: true });
    if (get('fit')) {
      get('fit').onclick = map.fit;
      get('plus').onclick = () => map.zoom(1.25);
      get('minus').onclick = () => map.zoom(0.8);
    }
    if (previous) previous.onclick = () => {
      remember();
      history.back();
    };
    for (const [type, label] of Object.entries(labels.states ?? {})) {
      const item = el('span', label);
      item.prepend(icon(type));
      get('states').append(item);
    }

    function remember() {
      clearTimeout(timer);
      if (disposed || !selected) return;
      const snapshot = { id: selected, camera: map.snapshot() };
      history.replaceState({ ...history.state, [historyKey]: snapshot }, '');
    }

    function scheduleRemember(camera) {
      const saved = history.state?.[historyKey];
      if (saved?.id === selected && Object.keys(camera).every((key) => camera[key] === saved.camera?.[key]))
        return;
      clearTimeout(timer);
      timer = setTimeout(remember, 160);
    }

    function show(id, mode, camera) {
      selected = id;
      if (previous) previous.hidden = !history.state?.[historyKey + 'Back'];
      const info = model.inspect(id);
      menu.close();
      search?.close();
      renderPanel(details, model, info, rows, menu.open, toggleCompletion);
      map.show(model, info, camera, mode, route[selectionKey]);
    }

    function select(id, mode) {
      if (id !== route[selectionKey] || mode === 'branch' || mode === 'focus') {
        remember();
        route = navigate(id, { replace: false });
      }
      show(id, mode);
    }

    function restore(camera) {
      clearTimeout(timer);
      const saved = history.state?.[historyKey];
      if (route[selectionKey] && !model.nodes.has(route[selectionKey])) {
        route = navigate(null, { replace: true });
      }
      if (!model.order.length) {
        message(...labels.empty);
        return;
      }
      empty.hidden = true;
      const fallback = model.nodes.has(selected) ? selected : model.initial;
      const id = route[selectionKey] ?? (model.nodes.has(saved?.id) ? saved.id : fallback);
      show(id, 'reveal', camera ?? (saved?.id === id ? saved.camera : null));
    }

    function message(title, description = '', retry = false) {
      selected = null;
      menu.close();
      map.clear();
      search?.close();
      details.replaceChildren();
      empty.hidden = false;
      empty.querySelector('h1').textContent = title;
      empty.querySelector('p').textContent = description;
      get('retry').hidden = !retry;
    }

    async function load({ force = false, saved = false } = {}) {
      if (request || (model && !force)) return;
      request = new AbortController();
      if (!model) message('Завантаження карти…');
      try {
        // A write started on a previous visit may still be settling.
        if (pendingWrite) await pendingWrite.catch(() => {});
        if (disposed) return;
        if ('legacyItemId' in route) {
          const legacy = route;
          const id = legacy.legacyItemId && await resolvePlacement(legacy.legacyItemId);
          if (disposed) return;
          if (route === legacy) route = navigate(id, { replace: true });
        }
        const payload = await api.getGraph({ signal: request.signal });
        if (disposed) return;
        model = project(payload);
        rows = createRows({ model, map, select, get });
        request = null;
        restore(selected ? map.snapshot() : null);
      } catch (error) {
        if (disposed) return;
        model = rows = null;
        message(
          saved ? 'Зміни збережено, але карту не оновлено' : 'Не вдалося завантажити карту',
          'Перевірте з’єднання і повторіть завантаження.',
          true,
        );
      } finally {
        request = null;
      }
    }

    async function toggleCompletion(node) {
      if (busy() || !setCompleted) return;
      saving = true;
      let saved = false;
      inverse = null;
      get('undo').hidden = true;
      notice.hidden = true;
      try {
        pendingWrite = setCompleted(node.action);
        await pendingWrite;
        saved = true;
      } catch (error) {
        if (disposed) return;
        notice.hidden = false;
        notice.querySelector('span').textContent = error.status === 409
          ? 'Дію вже змінено. Перевірте актуальний стан.'
          : 'Не вдалося змінити стан дії. Спробуйте ще раз.';
        if (error.status !== 409) return;
      } finally {
        pendingWrite = null;
        saving = false;
      }
      if (!disposed) await load({ force: true, saved });
    }

    async function change(command, undo = false) {
      if (busy()) return;
      saving = true;
      let saved = false,
        pair;
      try {
        pendingWrite = writeRelation(api, command);
        const reverse = await pendingWrite;
        const linked = command.operation === 'linked';
        if (linked) onActionCreated?.();
        if (command.operation === 'linked' || command.operation === 'add') pair = reverse.edge;
        if (disposed) return;
        saved = true;
        inverse = undo ? null : reverse;
        notice.hidden = undo;
        notice.querySelector('span').textContent = linked
          ? 'Дію створено. Скасувати лише зв’язок?'
          : command.operation === 'remove'
            ? 'Зв’язок видалено'
            : command.operation === 'edit'
              ? 'Зв’язок змінено'
              : 'Зв’язок додано';
        get('undo').hidden = false;
        get('undo').textContent = linked ? 'Від’єднати' : 'Скасувати';
      } catch (error) {
        if (error.status !== 404) throw error;
        inverse = null;
        notice.hidden = true;
      } finally {
        pendingWrite = null;
        saving = false;
      }
      if (!disposed) {
        menu.close();
        await load({ force: true, saved });
        if (pair && !disposed && model && definition.revealPair) map.revealPair(pair.from, pair.to);
      }
    }

    function handleKeyDown(event) {
      if (event.defaultPrevented) return false;
      if (event.key === 'Escape' && (map.cancelDrag() || (!saving && menu.close(true)))) {
        event.preventDefault();
        return true;
      }
      if (!get('overlay').hidden || event.target.closest?.('input,textarea')) return false;
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.code === 'KeyZ' && inverse) {
        event.preventDefault();
        if (!event.repeat) get('undo').click();
        return true;
      }
      if (event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return false;
      if (event.key === 'Escape' && legend?.open) {
        legend.open = false;
        legend.querySelector('summary').focus();
      } else if (event.key === 'Escape' && !event.repeat && history.state?.[historyKey + 'Back']) {
        remember();
        history.back();
      } else if (selected && search && event.key === '/') {
        search.focus();
      } else if (selected && map.zoom && ['+', '=', '-', '0'].includes(event.key)) {
        if (event.key === '0') map.fit();
        else map.zoom(event.key === '-' ? 0.8 : 1.25);
      } else return false;
      event.preventDefault();
      return true;
    }

    return {
      load,
      handleKeyDown,
      restore() {
        if (model) restore();
      },
      destroy() {
        disposed = true;
        request?.abort();
        clearTimeout(timer);
        menu.destroy();
        map.destroy();
        host.replaceChildren();
        host.classList.remove('is-membrane');
      },
    };
  }

  return {
    activate(view) {
      route = view;
    },
    update(view) {
      if (view === route) return;
      route = view;
      visit?.restore();
    },
    ensureLoaded(options) {
      visit ??= mount();
      return visit.load(options);
    },
    handleKeyDown(event) {
      return visit?.handleKeyDown(event);
    },
    deactivate,
    destroy: deactivate,
  };
}
