export const CHOOSE_RESOURCE_TYPE_COMMAND_KEY = 'choose-type';

export function buildResourcePaletteCommands({
  results,
  isAdded,
  canCreate,
}) {
  const commands = results
    .filter((resource) => !isAdded(resource))
    .map((resource) => ({
      key: `${resource.kind}:${resource.resource_id}`,
      type: 'place-existing',
      resource,
    }));

  if (canCreate) {
    commands.push({
      key: CHOOSE_RESOURCE_TYPE_COMMAND_KEY,
      type: 'choose-type',
      resource: null,
    });
  }
  return commands;
}

export function normalizeResourceCommandSelection(commands, selectedKey) {
  return commands.some(({ key }) => key === selectedKey)
    ? selectedKey
    : commands[0]?.key ?? null;
}

export function moveResourceCommandSelection(commands, selectedKey, direction) {
  if (!commands.length) return null;
  const currentIndex = commands.findIndex(({ key }) => key === selectedKey);
  const nextIndex = currentIndex < 0
    ? 0
    : (currentIndex + direction + commands.length) % commands.length;
  return commands[nextIndex].key;
}
