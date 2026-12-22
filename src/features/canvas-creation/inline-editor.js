import { CARD_TYPES, CARD_TYPE_CONFIG } from '../../domain/card-types.js';
import { applyTicketLayout, membraneLabelView, membraneStubView } from '../../ui/membrane-node.js';
import { paintOutline, screenRect, setDraftAppearance } from './preview.js';

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function showInlineEditor(layer, choice, {
  viewport, getCamera, setDraftLens, close, plan, save,
}) {
  const emptyPlan = plan(choice.label);
  const editor = document.createElement('div');
  editor.className = 'creation-editor';
  editor.dataset.kind = choice.knowledgeKind || choice.kind;
  editor.innerHTML = `
    <div class="creation-editor__card">
      ${membraneStubView(emptyPlan.geometry.appearance)}
      ${membraneLabelView(emptyPlan.geometry.appearance)}
      <textarea rows="1" autocomplete="off"></textarea>
    </div>
    <div class="creation-editor__tools">
      <button type="button" data-save><kbd>↵</kbd> <span>Save</span></button>
      <button type="button" data-cancel><kbd>Esc</kbd> Cancel</button>
      <div role="alert"></div>
    </div>`;
  layer.append(editor);
  const card = editor.querySelector('.creation-editor__card');
  setDraftAppearance(card, emptyPlan.geometry.appearance);
  const label = card.querySelector('.membrane-label');
  const field = card.querySelector('textarea');
  const tools = editor.querySelector('.creation-editor__tools');
  const saveButton = tools.querySelector('[data-save]');
  const cancelButton = tools.querySelector('[data-cancel]');
  const message = tools.querySelector('[role=alert]');
  field.maxLength = CARD_TYPE_CONFIG[choice.kind].maximumTitleLength;
  field.placeholder = choice.label;
  field.setAttribute('aria-label', 'New ' + choice.label);
  let busy = false;

  function position() {
    const camera = getCamera();
    const title = field.value.trim();
    const insertion = title ? plan(title) : emptyPlan;
    const { geometry, position } = insertion;
    const rect = screenRect(insertion, viewport, camera);
    const { appearance } = geometry;
    const shape = appearance?.shape;
    // A very small card or an off-screen edge still needs a usable text field.
    const scale = clamp(camera.scale, .47, 1);
    const width = Math.min(innerWidth - 24, Math.max(appearance?.material ? 128 : 168, geometry.width * scale));
    const height = Math.min(innerHeight - 108, Math.max(62, geometry.height * scale));
    const x = clamp(rect.left + rect.width / 2 - width / 2, 12, innerWidth - width - 12);
    const y = clamp(rect.top + rect.height / 2 - height / 2, 12, innerHeight - height - 12);
    const useGlass = appearance?.material && Math.abs(width - rect.width) < 1
      && Math.abs(height - rect.height) < 1 && Math.abs(x - rect.left) < 1 && Math.abs(y - rect.top) < 1;
    setDraftLens(useGlass ? { ...geometry, ...position, id: 'creation-preview' } : null);
    card.querySelector('.creation-outline')?.remove();
    if (!useGlass) paintOutline(card, geometry);
    if (geometry.ticket) applyTicketLayout(card, width / geometry.width, height / geometry.height);
    Object.assign(card.style, {
      left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px',
      fontSize: (appearance ? 30 * scale : clamp(21 * scale, 15, 21)) + 'px',
    });
    field.style.height = 'auto';
    field.style.height = Math.min(field.scrollHeight + 1,
      height - (label?.offsetHeight ?? 0) - (shape === 'ellipse' ? height * .32 : 14)) + 'px';
    const toolsHeight = tools.offsetHeight;
    const below = y + height + 8;
    tools.style.left = clamp(x + width / 2 - tools.offsetWidth / 2, 8, innerWidth - tools.offsetWidth - 8) + 'px';
    tools.style.top = (below + toolsHeight < innerHeight - 8 ? below : Math.max(8, y - toolsHeight - 8)) + 'px';
  }

  function setStatus({ busy: saving = false, retry = false, error = '' } = {}) {
    busy = saving;
    field.readOnly = saving || retry;
    saveButton.disabled = saving || !field.value.trim();
    saveButton.querySelector('span').textContent = saving ? 'Saving…' : retry ? 'Retry' : 'Save';
    cancelButton.disabled = saving;
    message.textContent = error;
    position();
    if (!busy) field.focus({ preventScroll: true });
  }

  field.addEventListener('input', () => setStatus());
  saveButton.addEventListener('click', () => save(field.value));
  cancelButton.addEventListener('click', () => close());
  setStatus();
  return {
    setStatus, position,
    keydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'Enter' && event.target === field) {
        if (event.shiftKey && choice.kind === CARD_TYPES.THOUGHT) return;
        event.preventDefault();
        if (!busy) save(field.value);
      } else if (event.key === 'Tab') {
        event.preventDefault();
        const controls = [field, saveButton, cancelButton].filter(el => !el.disabled);
        const next = controls.indexOf(event.target) + (event.shiftKey ? -1 : 1);
        controls[(next + controls.length) % controls.length].focus({ preventScroll: true });
      }
    },
  };
}
