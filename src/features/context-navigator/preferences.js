const PREFIX = 'actions:context-navigator:v1:';
const LEGACY_PREFIX = 'actions:vector-navigator:v1:';

export function preferenceKey({ accountId, canvasId }) {
  if (!accountId || !canvasId) return null;
  return `${PREFIX}${encodeURIComponent(accountId)}:${encodeURIComponent(canvasId)}`;
}

export function loadSlots(storage, context) {
  const key = preferenceKey(context);
  if (!key) return null;
  try {
    const saved = storage?.getItem(key);
    const value = JSON.parse(saved ?? storage?.getItem(LEGACY_PREFIX + key.slice(PREFIX.length)) ?? 'null');
    if (value?.version !== 1 || !Array.isArray(value.slots) || value.slots.length !== 6
      || !value.slots.every(id => id === null || typeof id === 'string')) return null;
    if (saved == null) saveSlots(storage, context, value.slots);
    return value.slots;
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
