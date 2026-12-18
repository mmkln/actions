import { createActionGraph } from '../../domain/action-graph/model.js';
import { projectDependencies } from './projection.js';
import { createMap } from './map.js';
import { renderDetails } from './details.js';
import { createRows, el, icon, markup, states } from './view.js';
import { setupSearch } from './search.js';
import { writeRelation, relationError } from './relations.js';
import { createRelationMenu, relationList } from './relation-menu.js';

// A visit owns its DOM, camera, observer, and read requests. No graph cache
// survives leaving the page (other workspaces can change actions).
export function createDependenciesWorkspace({ host, api, navigate, onExit, onActionCreated }) {
  let visit;
  let route;
  let pendingWrite;
  function deactivate() {
    visit?.destroy();
    visit = null;
  }

  function mount() {
    host.innerHTML = markup;
    const get = (key) => host.querySelector('#dep-' + key);
    const details = get('details');
    const toggle = get('toggle-details');
    const empty = get('empty');
    const previous = get('prev');
    const legend = get('legend');
    const notice = get('notice');
    const catalog = get('unlinked');
    const busy = () => saving || !!request || disposed || !model;
    const map = createMap(get, select, scheduleRemember, { busy, open: (draft) => menu.open(draft) });
    const menu = createRelationMenu({ get, map, current: () => model, select, change, busy });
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
    const search = setupSearch(get, () => ({ model, rows }));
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
    get('fit').onclick = map.fit;
    get('plus').onclick = () => map.zoom(1.25);
    get('minus').onclick = () => map.zoom(0.8);
    previous.onclick = () => {
      remember();
      history.back();
    };
    for (const [type, label] of Object.entries(states)) {
      const item = el('span', label);
      item.prepend(icon(type));
      get('states').append(item);
    }

    function remember() {
      clearTimeout(timer);
      if (disposed || !selected) return;
      const dependencies = { id: selected, camera: map.snapshot() };
      history.replaceState({ ...history.state, dependencies }, '');
    }

    function scheduleRemember(camera) {
      const saved = history.state?.dependencies;
      if (saved?.id === selected && Object.keys(camera).every((key) => camera[key] === saved.camera?.[key]))
        return;
      clearTimeout(timer);
      timer = setTimeout(remember, 160);
    }

    function show(id, mode, camera) {
      selected = id;
      previous.hidden = !history.state?.dependenciesBack;
      const info = model.inspect(id);
      menu.close();
      catalog.hidden = !model.unlinked.length;
      catalog.querySelector('b').textContent = model.unlinked.length;
      catalog.setAttribute('aria-label', 'Незв’язані дії: ' + model.unlinked.length);
      const editor = relationList(info.node, rows.name, menu.open);
      search.close();
      renderDetails(details, model, info, rows, editor);
      map.show(model, info, camera, mode);
    }

    function select(id, mode) {
      if (id !== route.actionId || mode === 'branch' || mode === 'focus') {
        remember();
        route = navigate(id, { replace: false });
      }
      show(id, mode);
    }

    function restore(camera) {
      clearTimeout(timer);
      const saved = history.state?.dependencies;
      if (route.actionId && !model.nodes.has(route.actionId)) {
        route = navigate(null, { replace: true });
      }
      if (!model.order.length) {
        message('Поки немає дій', 'Створіть дію на канвасі або в Upstream.');
        return;
      }
      empty.hidden = true;
      const fallback = model.nodes.has(selected) ? selected : model.initial;
      const id = route.actionId ?? (model.nodes.has(saved?.id) ? saved.id : fallback);
      show(id, 'reveal', camera ?? (saved?.id === id ? saved.camera : null));
    }

    function message(title, description = '', retry = false) {
      selected = null;
      menu.close();
      map.clear();
      search.close();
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
        const payload = await api.getGraph({ signal: request.signal });
        if (disposed) return;
        model = projectDependencies(createActionGraph(payload));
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
        if (pair && !disposed && model) map.revealPair(pair.from, pair.to);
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
      if (event.key === 'Escape' && legend.open) {
        legend.open = false;
        legend.querySelector('summary').focus();
      } else if (event.key === 'Escape' && !event.repeat && !previous.hidden) {
        previous.click();
      } else if (selected && event.key === '/') {
        search.focus();
      } else if (selected && ['+', '=', '-', '0'].includes(event.key)) {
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
