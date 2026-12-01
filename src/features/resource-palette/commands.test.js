import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CHOOSE_RESOURCE_TYPE_COMMAND_KEY,
  buildResourcePaletteCommands,
  moveResourceCommandSelection,
  normalizeResourceCommandSelection,
} from './commands.js';

const resources = [
  { kind: 'action', resource_id: 'one' },
  { kind: 'thought', resource_id: 'two' },
];

test('builds one command list from placeable results and the create action', () => {
  const commands = buildResourcePaletteCommands({
    results: resources,
    isAdded: (resource) => resource.resource_id === 'one',
    canCreate: true,
  });

  assert.deepEqual(commands.map(({ key }) => key), [
    'thought:two',
    CHOOSE_RESOURCE_TYPE_COMMAND_KEY,
  ]);
});

test('normalizes and wraps keyboard selection', () => {
  const commands = buildResourcePaletteCommands({
    results: resources,
    isAdded: () => false,
    canCreate: true,
  });

  assert.equal(normalizeResourceCommandSelection(commands, 'missing'), 'action:one');
  assert.equal(
    moveResourceCommandSelection(commands, 'action:one', -1),
    CHOOSE_RESOURCE_TYPE_COMMAND_KEY,
  );
  assert.equal(
    moveResourceCommandSelection(commands, CHOOSE_RESOURCE_TYPE_COMMAND_KEY, 1),
    'action:one',
  );
});
