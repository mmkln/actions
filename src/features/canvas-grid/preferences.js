const key = id => 'actions:canvas-grid:' + id;

export function loadGridPreferences(storage, id) {
  let saved;
  try {
    if (id) saved = JSON.parse(storage.getItem(key(id)));
  } catch { /* Missing or unavailable storage uses defaults. */ }
  return { visible: saved?.visible !== false, snap: saved?.snap !== false };
}

export function saveGridPreferences(storage, id, settings) {
  try {
    if (id) storage.setItem(key(id), JSON.stringify(settings));
  } catch { /* Keep the session usable without persistent storage. */ }
}
