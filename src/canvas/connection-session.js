import { MAX_CONNECTIONS_PER_ITEM } from './connections.js';

// A pointer gesture ends on release. A pinned source survives any number of gestures.
// Keep its last requested targets visible until the revision queue has drained.
export function createConnectionSession({
  canStart, getTargets, onStart, onChange, onPreview, onLimit, save,
}) {
  let editor = null;
  let pending = null;
  let preview = null;

  function showPreview(hit) {
    if (!editor && !preview) return;
    const targetId = hit?.targetId;
    const valid = editor && hit?.inside && targetId !== editor.sourceId
      && !editor.selectedTargetIds.has(targetId)
      && editor.selectedTargetIds.size < MAX_CONNECTIONS_PER_ITEM;
    const next = valid && (targetId || !editor.pinned) ? hit : null;
    if (next === preview || (next?.targetId && next.targetId === preview?.targetId)) return;
    preview = next;
    onPreview(next ? { sourceId: editor.sourceId, anchor: editor.anchor, ...next } : null);
  }

  function update(targetId, allowRemoval) {
    if (!editor || !targetId || targetId === editor.sourceId) return;
    const { sourceId, selectedTargetIds } = editor;
    if (selectedTargetIds.has(targetId)) {
      if (!allowRemoval) return;
      selectedTargetIds.delete(targetId);
    } else {
      if (selectedTargetIds.size >= MAX_CONNECTIONS_PER_ITEM) {
        onLimit();
        return;
      }
      selectedTargetIds.add(targetId);
    }
    showPreview(null);
    pending = { sourceId, selectedTargetIds: new Set(selectedTargetIds), pending: true };
    save({ sourceItemId: sourceId, targetItemId: targetId, connected: selectedTargetIds.has(targetId) });
    onChange();
  }

  function close() {
    if (!editor) return;
    showPreview(null);
    editor = null;
    onChange();
  }

  return {
    active: () => Boolean(editor),
    get editor() { return editor; },
    get renderState() { return editor ?? pending; },
    start(sourceId, anchor) {
      if (editor || pending || !canStart(sourceId)) return false;
      onStart();
      editor = { sourceId, anchor, pinned: false, selectedTargetIds: new Set(getTargets(sourceId)) };
      onChange();
      return true;
    },
    pin() {
      if (!editor) return;
      showPreview(null);
      editor.pinned = true;
      onChange();
    },
    preview: showPreview,
    add: id => update(id, false),
    toggle: id => update(id, true),
    close,
    settle() {
      if (!pending) return;
      pending = null;
      if (editor) editor.selectedTargetIds = new Set(getTargets(editor.sourceId));
      onChange();
    },
    reset() {
      pending = null;
      close();
    },
  };
}
