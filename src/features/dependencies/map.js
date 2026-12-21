import * as DependencyLayout from './layout.js';
import { backdrop, circle, dial, gold, socket, link, edgePath, labels } from './renderer.js';
import { bindHandle, edgeAt, handlePosition } from './gestures.js';

export function createMap(get, onSelect, onViewChange, interactions) {
  const port = get('port');
  let draft, tween, hoveredEdge;
  const canvas = get('surface').querySelector('canvas');
  const container = get('nodes');
  const ctx = canvas.getContext('2d');
  const buttons = new Map();
  const tip = get('action-label');
  const camera = { zoom: 1, x: 0, y: 0, branch: null };
  let model, layout, info, focus, sky, points, frame, revealId;
  // Scene coordinates are CSS pixels at the current zoom, relative to the map centre.
  // origin is the translation actually drawn, even if another frame is pending.
  let scene = null,
    recoverView = false;
  const origin = { x: 0, y: 0 };
  const phone = matchMedia('(max-width: 599px)');
  const compact = () => phone.matches;
  const minZoom = 0.1,
    maxZoom = 12;
  const snapshot = () => ({
    ...camera,
    layout: 'orbital',
    width: canvas.clientWidth,
    height: canvas.clientHeight,
  });
  function restore(view) {
    if (view?.layout !== 'orbital' || ![view.x, view.y, view.zoom].every(Number.isFinite)) return fit();
    // A desktop camera restored into a phone viewport can hide the selection.
    if (canvas.clientWidth < view.width || canvas.clientHeight < view.height) return fit();
    const owner = model.nodes.get(view.branch);
    if (
      view.branch &&
      (!owner?.children.length || (owner.id !== info.node.id && owner.id !== info.node.parent))
    )
      return fit();

    Object.assign(camera, {
      zoom: Math.min(maxZoom, Math.max(minZoom, view.zoom)),
      x: view.x,
      y: view.y,
      branch: view.branch || null,
    });
    recoverView = true;
    revealId = null;
    render();
  }
  function viewport(h) {
    const top = Math.min(compact() ? 58 : 64, h / 3);
    return { top, bottom: h - top, mid: h / 2 };
  }
  const mini = get('overview');
  let projection, flight, highlight, miniView, miniDrag;
  function fullZoom(w, h) {
    if (!projection || !w || !h) return 1;
    const { top, bottom } = viewport(h);
    return Math.max(minZoom, Math.min(maxZoom, DependencyLayout.fitZoom(projection, w, bottom - top)));
  }

  function showingWholeMap() {
    return !camera.branch && !camera.x && !camera.y && camera.zoom === fullZoom(canvas.clientWidth, canvas.clientHeight);
  }

  function focusView(n, mode) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      { top, bottom } = viewport(h);
    const ids =
      mode === 'branch'
        ? model.branchIds(n.id)
        : [n.id, n.parent, ...n.incoming.map((e) => e.from), ...n.outgoing.map((e) => e.to)];
    const labelSpace = mode === 'branch' ? (scene?.style.limit || 133) + 50 : 0;
    const target = DependencyLayout.frameView(projection.world, ids, w, bottom - top, minZoom, labelSpace);
    if (!target) return;
    revealId = highlight = focus = null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) Object.assign(camera, target);
    else flight = { start: performance.now(), from: { ...camera }, target };
    render();
  }

  function advance(now) {
    const { start, from, target } = flight;
    const t = Math.min(1, Math.max(0, (now - start) / 350));
    const ease = t * t * (3 - 2 * t);
    for (const key of ['x', 'y', 'zoom']) camera[key] = from[key] + (target[key] - from[key]) * ease;
    if (t < 1) render();
    else flight = null;
  }

  function overview(world, w, h, top, bottom, ratio) {
    const z = camera.zoom;
    const clipped = () =>
      Array.from(points.values()).some(
        (p) =>
          p.x + origin.x - p.r < 0 ||
          p.x + origin.x + p.r > w ||
          p.y + origin.y - p.r < top ||
          p.y + origin.y + p.r > bottom,
      );
    mini.hidden =
      !!camera.branch || w < 600 || h < 430 || z <= 1.5 * fullZoom(w, h) || (!miniDrag && !clipped());
    if (mini.hidden) {
      miniView = null;
      return;
    }
    const mw = mini.clientWidth,
      mh = mini.clientHeight;
    if (mini.width !== Math.round(mw * ratio) || mini.height !== Math.round(mh * ratio)) {
      mini.width = Math.round(mw * ratio);
      mini.height = Math.round(mh * ratio);
    }
    const c = mini.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, mw, mh);
    const k = Math.min((mw - 12) / (2 * projection.halfWidth), (mh - 12) / (2 * projection.halfHeight));
    c.translate(mw / 2, mh / 2);
    c.strokeStyle = '#748db0';
    c.lineWidth = 0.85;
    c.beginPath();
    for (const p of world.values()) {
      const parent = world.get(model.nodes.get(p.id).parent);
      if (!parent) continue;
      c.moveTo(parent.x * k, parent.y * k);
      c.lineTo(p.x * k, p.y * k);
    }
    c.stroke();
    for (const p of world.values()) {
      const chosen = p.id === info.node.id;
      circle(c, p.x * k, p.y * k, chosen ? 3 : 1.4, null, 0, chosen ? gold : '#b2c5e0');
    }
    const x = (-camera.x * k) / z,
      y = (-camera.y * k) / z,
      dx = (w * k) / (2 * z),
      dy = ((bottom - top) * k) / (2 * z);
    miniView = { k, x, y, dx, dy };
    c.fillStyle = '#ffcc661a';
    c.strokeStyle = gold;
    c.lineWidth = 1.3;
    c.fillRect(x - dx, y - dy, 2 * dx, 2 * dy);
    c.strokeRect(x - dx, y - dy, 2 * dx, 2 * dy);
  }
  function miniPointer(e) {
    const rect = mini.getBoundingClientRect();
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
  }
  function panMini(e) {
    if (!miniView || miniDrag?.id !== e.pointerId) return;
    const p = miniPointer(e);
    camera.x = ((miniDrag.dx - p.x) * camera.zoom) / miniView.k;
    camera.y = ((miniDrag.dy - p.y) * camera.zoom) / miniView.k;
    render();
  }
  mini.addEventListener('pointerdown', (e) => {
    if (!miniView || miniDrag || e.button !== 0) return;
    const p = miniPointer(e),
      { x, y, dx, dy } = miniView;
    const inside = Math.abs(p.x - x) <= dx && Math.abs(p.y - y) <= dy;
    flight = revealId = highlight = null;
    miniDrag = { id: e.pointerId, dx: inside ? p.x - x : 0, dy: inside ? p.y - y : 0 };
    mini.setPointerCapture(e.pointerId);
    panMini(e);
  });
  mini.addEventListener('pointermove', panMini);
  mini.addEventListener('lostpointercapture', () => {
    miniDrag = null;
    render();
  });

  function preview(id) {
    focus = id;
    highlight = null;
    if (id && !compact() && info && model.nodes.has(id)) {
      const hovered = id === info.node.id ? info : model.trace(id);
      const route = info.route(id);
      const visible = new Set([
        ...info.chain,
        ...info.path,
        ...route,
        ...hovered.related,
        ...model.branchIds(id),
      ]);
      for (const edge of hovered.node.outgoing) visible.add(edge.to);
      highlight = { visible, route };
    }
    render();
  }

  function prepareScene(z, branch, style) {
    const center = { x: 0, y: 0 },
      selected = info.node.id;
    const scale = Math.min(1.25, Math.max(0.55, 1.15 * Math.sqrt(z)));
    const base = projection.unit * z;
    center.r = 4;
    points = new Map();
    const geometry = branch ? DependencyLayout.branchPoints(model, branch, 360, 420) : projection.world;
    const steps = new Set([...info.steps, ...info.unlocks]);
    for (const [id, btn] of buttons) btn.hidden = !geometry.has(id);
    for (const p of geometry.values()) {
      const node = model.nodes.get(p.id);
      const hub = node.children.length > 0;
      const arc = p.span * (p.r || 1) * base;
      const target = hub ? (node.parent ? 27 : 55) : 16;
      const r = branch
        ? p.r * Math.min(1.16, Math.sqrt(z))
        : Math.max(
            5,
            Math.min(target * scale, Math.max(arc * 0.39, 9 * z), base * (hub && !node.parent ? 0.72 : 0.38)),
          );
      const old = !branch && tween?.positions.get(p.id);
      const offset = old ? 1 - tween.progress : 0;
      const priority = info.required.has(p.id) ? 3 : info.chain.has(p.id) ? 2 : steps.has(p.id) ? 1 : 0;
      points.set(p.id, {
        ...p,
        x: p.x * z + (old ? (old.x - p.x * z) * offset : 0),
        y: p.y * z + (old ? (old.y - p.y * z) * offset : 0),
        r,
        hit: Math.max(branch ? 44 : 26, 2 * r),
        hub,
        root: hub && !node.parent,
        inside: hub && r >= 39,
        name: node.action.title,
        state: node.state,
        selected: p.id === selected,
        priority,
      });
    }
    const edges = [];
    for (const edge of model.edges) {
      const { from: a, to: b, type } = edge;
      const from = points.get(a),
        to = points.get(b);
      if (!from || !to) continue;
      edges.push({
        edge,
        a,
        b,
        type,
        line: edgePath(from, to, type, points, center),
        hot:
          a === selected ||
          b === selected ||
          info.causes.has(edge) ||
          (type === 'decomposition' && info.path.includes(b)),
        resolved: from.state === 'done',
      });
    }
    edges.sort((a, b) => Number(a.hot) - Number(b.hot));
    style.extentX = projection.halfWidth * z + (style.small ? 30 : 80);
    style.extentY = projection.halfHeight * z + (style.small ? 18 : 37);
    labels(ctx, points, edges, buttons, style, branch, selected, layout.multi && !branch ? center : null);
    get('scale').textContent = Math.round(z * 100) + '%';
    get('minus').disabled = z <= minZoom;
    get('plus').disabled = z >= maxZoom;
    return { info, z, branch, style, center, base, edges };
  }

  function positionScene(w, top, bottom, mid) {
    origin.x = w / 2 + camera.x;
    origin.y = mid + camera.y;
    const p = points.get(revealId);
    revealId = null;
    let shift;
    if (p) {
      shift = DependencyLayout.revealShift(p, origin, w, top, bottom);
    } else if (recoverView) {
      // Only repair an unusable saved view. A manual pan must never snap back.
      const projected = Array.from(points.values(), (v) => ({
        x: v.x + origin.x,
        y: v.y + origin.y,
        r: v.r,
      }));
      shift = DependencyLayout.correction(projected, w, top, bottom);
    }
    recoverView = false;
    if (shift) {
      camera.x += shift.dx;
      camera.y += shift.dy;
      origin.x += shift.dx;
      origin.y += shift.dy;
    }
    container.style.transform = `translate3d(${origin.x}px,${origin.y}px,0)`;
  }

  function showName(w, top, bottom) {
    const p = points.get(focus);
    if (!p) {
      tip.hidden = true;
      return;
    }
    const x = origin.x + p.x,
      y = origin.y + p.y,
      c = p.caption;
    const clipped =
      c &&
      (Math.abs(origin.x + c.cx - w / 2) + c.dx > w / 2 ||
        origin.y + c.cy - c.dy < top ||
        origin.y + c.cy + c.dy > bottom);
    tip.hidden = (!clipped && !p.shortLabel) || x < 0 || x > w || y < 0 || y > bottom + top;
    if (tip.hidden) return;
    if (tip.textContent !== p.name) tip.textContent = p.name;
    const tw = tip.offsetWidth,
      th = tip.offsetHeight,
      gap = p.r + 10;
    tip.style.left = Math.max(8, Math.min(x - tw / 2, w - tw - 8)) + 'px';
    tip.style.top = (y - gap - th >= top ? y - gap - th : y + gap) + 'px';
  }

  function draw(now) {
    frame = null;
    if (!info) return;
    if (flight) advance(now);
    if (tween) {
      scene = null;
      tween.progress = 1 - Math.pow(Math.max(0, 1 - (now - tween.start) / 260), 3);
      if (tween.progress === 1) tween = null;
      else render();
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      ratio = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1));
    if (!w || !h) return;
    const small = compact();
    const branch = camera.branch;
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (!sky || canvas.width !== width || canvas.height !== height) {
      // Without the stylesheet the canvas sizes its parent. Multiplying
      // that intrinsic size by DPR would trigger an endless resize loop.
      if (getComputedStyle(canvas).position !== 'absolute') return;
      canvas.width = width;
      canvas.height = height;
      sky = backdrop(w, h, ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sky, 0, 0, w, h);
    const { top, bottom, mid } = viewport(h);
    const z = camera.zoom;
    // Text size follows the window breakpoint, not the sidebar or camera.
    const fontSize = branch ? 14 : small ? 11 : window.innerWidth < 970 || model.nodes.size > 36 ? 13 : 14;
    const limit = branch ? Math.max(86, w * 0.44 - 45) : small ? 92 : fontSize * 9.5;
    if (
      !scene ||
      scene.info !== info ||
      scene.z !== z ||
      scene.branch !== branch ||
      scene.style.small !== small ||
      scene.style.fontSize !== fontSize ||
      scene.style.limit !== limit
    ) {
      scene = prepareScene(z, branch, { small, fontSize, limit });
    }
    positionScene(w, top, bottom, mid);
    showName(w, top, bottom);
    ctx.save();
    ctx.translate(origin.x, origin.y);
    if (!branch) dial(ctx, scene.center, points, layout, scene.base);
    const owner = points.get(focus) ?? points.get(info.node.id);
    if (!handle.active()) {
      port.hidden = !!draft || !owner;
      if (!port.hidden) {
        const pos = handlePosition(owner, points, port.offsetWidth / 2);
        port.dataset.source = owner.id;
        port.style.left = origin.x + pos.x + 'px';
        port.style.top = origin.y + pos.y + 'px';
      }
    }
    const visible = draft ? null : highlight?.visible ?? (info.node.state === 'locked' ? info.related : null);
    const routeToTarget = highlight?.route.has(info.node.id);
    for (const e of scene.edges) {
      if (draft?.edge === e.edge) continue;
      const dim = visible && (!visible.has(e.a) || !visible.has(e.b));
      const route = highlight && highlight.route.has(e.a) && highlight.route.has(e.b);
      const active = e.hot && (!highlight || e.type !== 'decomposition' || route);
      link(
        ctx,
        e.line,
        e.type,
        active || route || hoveredEdge === e.edge,
        e.resolved,
        dim,
        route || hoveredEdge === e.edge,
      );
    }
    for (const p of points.values()) {
      const dim = visible && !visible.has(p.id);
      const onRoute = info.chain.has(p.id) || (routeToTarget && highlight.route.has(p.id));
      if (scene.highlight !== highlight || scene.visible !== visible) {
        const label = buttons.get(p.id).firstChild;
        label.style.opacity = dim ? (highlight ? '.52' : '.72') : '';
        label.classList.toggle('preview', p.id === focus && !!highlight);
      }
      ctx.globalAlpha = dim ? (highlight ? 0.54 : 0.72) : 1;
      socket(ctx, p, p.id === focus, onRoute, dim);
    }
    ctx.globalAlpha = 1;
    if (draft) {
      const start = points.get(draft.source);
      const end =
        points.get(draft.target) ??
        (draft.point && { x: draft.point.x - origin.x, y: draft.point.y - origin.y, r: 0 });
      if (start && end) {
        const [from, to] = draft.reverse ? [end, start] : [start, end];
        const kind = draft.kind || 'sequence';
        link(ctx, edgePath(from, to, kind, points, scene.center), kind, true, false, false, true);
        circle(ctx, end.x, end.y, end.r + 5, gold, 2);
      }
    }
    scene.highlight = highlight;
    scene.visible = visible;
    ctx.restore();
    overview(projection.world, w, h, top, bottom, ratio);
    if (!flight) onViewChange(snapshot());
  }
  function render() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function fit() {
    flight = focus = highlight = null;
    Object.assign(camera, {
      zoom: fullZoom(canvas.clientWidth, canvas.clientHeight),
      x: 0,
      y: 0,
      branch: null,
    });
    revealId = null;
    render();
  }
  function hit(event, fallback) {
    if (!points) return fallback;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - origin.x,
      y = event.clientY - rect.top - origin.y;
    let nearest = fallback,
      distance = Infinity;
    for (const p of points.values()) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= p.hit / 2 && d < distance) {
        nearest = p.id;
        distance = d;
      }
    }
    return nearest;
  }
  function clear() {
    scene = null;
    recoverView = false;
    model = layout = info = points = focus = revealId = projection = miniDrag = miniView = null;
    mini.hidden = tip.hidden = port.hidden = true;
    draft = tween = hoveredEdge = null;
    buttons.clear();
    container.replaceChildren();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    fit();
  }
  function show(data, selection, view, mode = 'keep') {
    flight = highlight = focus = null;
    const initial = !model;
    if (model !== data) {
      // In overview the dial, not the selected action, anchors a graph update.
      const whole = !initial && showingWholeMap();
      const old = points?.get(selection.node.id);
      hoveredEdge = tween = null;
      scene = null;
      model = data;
      layout = DependencyLayout.layout(model);
      projection = DependencyLayout.worldGeometry(layout, model);
      buttons.clear();
      container.replaceChildren();
      focus = null;
      for (const id of model.order) {
        const n = model.nodes.get(id);
        const btn = document.createElement('button');
        btn.setAttribute('aria-label', n.action.title);
        btn.dataset.actionId = id;
        btn.append(document.createElement('span'));
        btn.addEventListener('click', (e) => {
          // At low zoom two enlarged touch targets can overlap.
          // A direct hit on a circle wins over adjoining labels.
          const nearest = e.detail ? hit(e, id) : id;
          if (nearest !== id) buttons.get(nearest).focus({ preventScroll: true });
          const expand = e.detail === 2 && !compact();
          const mode = model.nodes.get(nearest).children.length ? 'branch' : 'focus';
          onSelect(nearest, expand ? mode : 'keep');
        });
        const hover = (e) => {
          if (flight || pointers.size || e.pointerType === 'touch') return;
          const next = hit(e, id);
          if (next !== focus || (!highlight && !compact())) preview(next);
        };
        btn.addEventListener('pointerenter', hover);
        btn.addEventListener('pointermove', hover);
        btn.addEventListener('pointerleave', (e) => {
          if (e.relatedTarget === port || handle.active()) return;
          focus = highlight = null;
          render();
        });
        btn.addEventListener('focus', () => {
          focus = id;
          if (btn.matches(':focus-visible')) {
            flight = null;
            revealId = id;
            preview(id);
          }
          render();
        });
        btn.addEventListener('keydown', (event) => {
          if (event.key === '+' && !interactions.busy()) {
            event.preventDefault();
            interactions.open({ source: id });
            return;
          }
          if (!event.key.startsWith('Arrow') || !points) return;
          event.preventDefault();
          const next = DependencyLayout.neighbor(points, id, event.key);
          buttons.get(next)?.focus({ preventScroll: true });
        });
        btn.addEventListener('blur', () => {
          focus = highlight = null;
          render();
        });
        buttons.set(id, btn);
        container.append(btn);
      }
      if (initial) fit();
      else if (old && !camera.branch && view) {
        const next = projection.world.get(old.id);
        const dx = whole ? 0 : old.x - next.x * camera.zoom;
        const dy = whole ? 0 : old.y - next.y * camera.zoom;
        view = whole
          ? { ...view, zoom: fullZoom(canvas.clientWidth, canvas.clientHeight) }
          : { ...view, x: view.x + dx, y: view.y + dy };
        if (points.size < 100 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const positions = new Map();
          for (const [id, p] of points) positions.set(id, { x: p.x - dx, y: p.y - dy });
          tween = { positions, start: performance.now(), progress: 0 };
        }
      }
      points = null;
    }
    info = selection;
    if (view) return restore(view);
    const n = selection.node;
    if (!initial && (compact() || camera.branch)) {
      const branch = n.children.length ? n.id : camera.branch ? n.parent : null;
      if (branch !== camera.branch) {
        fit();
        camera.branch = branch;
        if (branch) camera.zoom = 1;
      }
    }
    if (!compact() && !camera.branch && (mode === 'branch' || mode === 'focus')) return focusView(n, mode);
    revealId = initial || mode === 'reveal' || compact() || camera.branch ? n.id : null;
    render();
  }
  function revealPair(from, to) {
    if (showingWholeMap()) return;
    const a = projection.world.get(from),
      b = projection.world.get(to);
    if (!a || !b) return;
    if (
      camera.branch &&
      [from, to].every((id) => id === camera.branch || model.nodes.get(id).parent === camera.branch)
    )
      return;
    const { top, bottom } = viewport(canvas.clientHeight);
    const next = DependencyLayout.pairView(camera, a, b, canvas.clientWidth, bottom - top);
    if (
      camera.branch ||
      Math.abs(next.x - camera.x) > 1 ||
      Math.abs(next.y - camera.y) > 1 ||
      next.zoom !== camera.zoom
    ) {
      tween = null;
      recoverView = false;
      Object.assign(camera, next);
      render();
    }
  }
  function zoom(factor, x, y) {
    flight = highlight = focus = revealId = null;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (x === undefined) {
      const chosen = points?.get(info?.node.id);
      const sx = chosen && chosen.x + origin.x,
        sy = chosen && chosen.y + origin.y;
      x = chosen && sx >= 0 && sx <= w ? sx : w / 2;
      y = chosen && sy >= 0 && sy <= h ? sy : h / 2;
    }
    const next = Math.max(minZoom, Math.min(maxZoom, camera.zoom * factor));
    const change = 1 - next / camera.zoom;
    camera.x += (x - w / 2 - camera.x) * change;
    camera.y += (y - h / 2 - camera.y) * change;
    camera.zoom = next;
    render();
  }
  const surface = canvas.parentElement;
  const pointers = new Map();
  let moved = false;
  function locate(event) {
    const rect = surface.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function anchor(id) {
    const p = points?.get(id);
    return p && { x: p.x + origin.x, y: p.y + origin.y, r: p.r };
  }
  function setDraft(next) {
    draft = next;
    focus = highlight = flight = null;
    render();
  }
  const handle = bindHandle(port, {
    locate,
    preview: setDraft,
    open: interactions.open,
    busy: () => pointers.size || interactions.busy(),
    hit: (e) =>
      hit(e, document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-action-id]')?.dataset.actionId),
  });
  port.onpointerleave = () => {
    if (!handle.active()) preview(null);
  };
  function findEdge(e) {
    if (!scene || e.target.closest('button')) return;
    const p = locate(e);
    return edgeAt(scene.edges, { x: p.x - origin.x, y: p.y - origin.y });
  }
  surface.addEventListener('click', (e) => {
    if (moved || interactions.busy()) return;
    const edge = findEdge(e);
    if (edge) interactions.open({ source: edge.from, target: edge.to, edge, point: locate(e) });
  });
  surface.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (handle.active() || draft) return;
      const bounds = canvas.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - bounds.left, e.clientY - bounds.top);
    },
    { passive: false },
  );
  surface.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || handle.active()) return;
    flight = highlight = revealId = null;
    if (!pointers.size) moved = false;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  surface.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      const next = !pointers.size && !draft && findEdge(e);
      if (hoveredEdge !== next) {
        hoveredEdge = next;
        surface.style.cursor = next ? 'pointer' : '';
        render();
      }
      return;
    }
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    focus = highlight = null;
    moved = true;
    surface.setPointerCapture(e.pointerId);
    surface.classList.add('moving');
    const other = [...pointers.values()].find((p) => p !== prev);
    if (other) {
      const bounds = canvas.getBoundingClientRect();
      const length = Math.hypot(other.x - prev.x, other.y - prev.y);
      if (length > 0)
        zoom(
          Math.hypot(other.x - e.clientX, other.y - e.clientY) / length,
          (other.x + prev.x) / 2 - bounds.left,
          (other.y + prev.y) / 2 - bounds.top,
        );
    }
    camera.x += dx / (other ? 2 : 1);
    camera.y += dy / (other ? 2 : 1);
    prev.x = e.clientX;
    prev.y = e.clientY;
    render();
  });
  function release(e) {
    pointers.delete(e.pointerId);
    if (!pointers.size) surface.classList.remove('moving');
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  surface.addEventListener(
    'click',
    (e) => {
      if (moved && e.detail) e.stopPropagation();
    },
    true,
  );
  // Resizing or collapsing the panel only changes the clipping window.
  // Keep the same world point at its centre, including after a manual pan.
  const observer = new ResizeObserver(render);
  observer.observe(surface);
  function destroy() {
    handle.destroy();
    observer.disconnect();
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    cancelAnimationFrame(frame);
  }
  return {
    show,
    fit,
    zoom,
    snapshot,
    clear,
    preview,
    destroy,
    anchor,
    setDraft,
    revealPair,
    cancelDrag: handle.cancel,
  };
}
