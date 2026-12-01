import assert from 'node:assert/strict';
import test from 'node:test';

import {
  changeDecompositionStepQuery,
  closeDecompositionStepPicker,
  completeDecompositionStepAction,
  createDecompositionStepPickerState,
  openDecompositionStepPicker,
} from './state.js';

test('the same decomposition keeps its picker session while another starts clean', () => {
  const queried = changeDecompositionStepQuery(
    openDecompositionStepPicker(createDecompositionStepPickerState(), 'root-1'),
    'launch',
  );
  const reopened = openDecompositionStepPicker(
    closeDecompositionStepPicker(queried),
    'root-1',
  );
  const other = openDecompositionStepPicker(reopened, 'root-2');

  assert.equal(reopened.query, 'launch');
  assert.equal(other.query, '');
  assert.equal(other.parentId, 'root-2');
});

test('successful placement clears the query without closing the picker', () => {
  const state = completeDecompositionStepAction(
    changeDecompositionStepQuery(
      openDecompositionStepPicker(createDecompositionStepPickerState(), 'root-1'),
      'launch',
    ),
    'action:a-1',
  );

  assert.equal(state.open, true);
  assert.equal(state.query, '');
  assert.equal(state.recentKey, 'action:a-1');
});
