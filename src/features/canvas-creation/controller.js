import { getResourceCreationOptions } from '../../domain/resource-creation.js';
import { createAndPlaceResource } from '../resource-creation/use-cases.js';
import { showCreationMenu } from './context-menu.js';
import { showInlineEditor } from './inline-editor.js';
import { showPreview } from './preview.js';

export function createCanvasCreation({
  viewport, catalogApi, plan, getCamera, setDraftLens, place, onChange, onCreated, addExisting,
}) {
  let session = null;

  function reset() {
    if (!session) return;
    window.removeEventListener('resize', resize);
    session.layer.remove();
    session = null;
    setDraftLens(null);
    onChange();
  }

  function close({ restoreFocus = true } = {}) {
    if (!session || session.saving) return;
    reset();
    if (restoreFocus) viewport.focus({ preventScroll: true });
  }

  function resize() {
    session?.view.position();
  }

  function open(anchor) {
    const layer = document.createElement('div');
    layer.className = 'canvas-creation';
    viewport.after(layer);
    const current = { layer, saving: false, resource: null };
    session = current;
    onChange();
    window.addEventListener('resize', resize);
    layer.addEventListener('contextmenu', event => {
      if (!event.target.closest('textarea')) event.preventDefault();
    });
    layer.addEventListener('click', event => {
      if (event.target === layer && !current.resource) close();
    });

    function layout(choice, title = choice.label) {
      return plan({
        kind: choice.kind, knowledge_kind: choice.knowledgeKind, title,
      }, anchor);
    }

    async function save(choice, title) {
      if (current.saving || session !== current) return;
      const proposal = getResourceCreationOptions({ title }).find(o => o.kind === choice.kind);
      if (!proposal?.canCreate) return;
      current.saving = true;
      current.view.setStatus({ busy: true });
      try {
        await createAndPlaceResource({
          catalogApi, proposal: { ...proposal, knowledgeKind: choice.knowledgeKind },
          resource: current.resource,
          onCreated(resource) {
            current.resource = resource;
            if (session === current) onCreated();
          },
          place: resource => session === current ? place(resource, anchor) : null,
        });
        if (session === current) {
          current.saving = false;
          close();
        }
      } catch (error) {
        if (session !== current) return;
        current.saving = false;
        current.view.setStatus({
          retry: Boolean(current.resource),
          error: current.resource
            ? 'Created, but not placed. Retry or find it in search.'
            : error.message,
        });
      }
    }

    function choose(choice) {
      if (!choice.kind) {
        close({ restoreFocus: false });
        addExisting(anchor);
        return;
      }
      layer.replaceChildren();
      current.view = showInlineEditor(layer, choice, {
        viewport, getCamera, setDraftLens, close,
        plan: title => layout(choice, title),
        save: title => save(choice, title),
      });
    }

    current.view = showCreationMenu(layer, anchor, {
      close, choose,
      preview: choice => showPreview(layer, choice, choice.kind && layout(choice), viewport, getCamera()),
    });
  }

  return {
    open, close, reset, isOpen: () => Boolean(session),
    handleKeyDown(event) {
      if (!session) return false;
      if (!event.isComposing) session.view.keydown(event);
      return true;
    },
  };
}
