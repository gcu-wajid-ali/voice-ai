import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heuristicIntent } from './heuristic.js';

test('maps button props speech', () => {
  const intent = heuristicIntent('what props does the button accept');
  assert.equal(intent.toolName, 'get_component_api');
  assert.deepEqual(intent.args, { name: 'Button' });
});

test('refuses fictional component', () => {
  const intent = heuristicIntent('what props does WizardPanel accept');
  assert.equal(intent.intent, 'refuse');
});
