const PREFIX = 'actions:vector-navigator:v1:';

export function preferenceKey({ accountId, canvasId }) {
  if (!accountId || !canvasId) return null;
  return `${PREFIX}${encodeURIComponent(accountId)}:${encodeURIComponent(canvasId)}`;
}

export function loadSlots(storage, context) {
  const key = preferenceKey(context);
  if (!key) return null;
  try {
    const value = JSON.parse(storage?.getItem(key) ?? 'null');
    return value?.version === 1 && Array.isArray(value.slots) && value.slots.length === 6
      && value.slots.every((id) => id === null || typeof id === 'string')
      ? [...value.slots] : null;
  } catch { return null; }
}

export function saveSlots(storage, context, slots) {
  const key = preferenceKey(context);
  if (!key) return false;
  try {
    storage?.setItem(key, JSON.stringify({ version: 1, slots }));
    return Boolean(storage);
  } catch { return false; }
}
