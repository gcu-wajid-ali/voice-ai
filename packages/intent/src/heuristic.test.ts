import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heuristicIntent } from './heuristic.js';

test('maps button props speech', () => {
  const intent = heuristicIntent('what props does the button accept');
  assert.equal(intent.toolName, 'get_component_api');
  assert.deepEqual(intent.args, { name: 'Button' });
});

test('maps STT model to Modal usage', () => {
  const intent = heuristicIntent('show me model usage example');
  assert.equal(intent.intent, 'usage');
  assert.equal(intent.toolName, 'generate_usage');
  assert.deepEqual(intent.args, { name: 'Modal' });
});

test('refuses fictional component', () => {
  const intent = heuristicIntent('what props does WizardPanel accept');
  assert.equal(intent.intent, 'refuse');
});
