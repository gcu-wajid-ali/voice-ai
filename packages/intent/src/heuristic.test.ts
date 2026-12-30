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

test('maps Accordion props speech', () => {
  const intent = heuristicIntent('what props does Accordion accept');
  assert.equal(intent.toolName, 'get_component_api');
  assert.deepEqual(intent.args, { name: 'Accordion' });
});

test('maps empty state usage speech', () => {
  const intent = heuristicIntent('show me an empty state usage example');
  assert.equal(intent.toolName, 'generate_usage');
  assert.deepEqual(intent.args, { name: 'EmptyState' });
});

const NAVIGATION_SPEECH = [
  ['what props does the breadcrumb accept', 'get_component_api', 'Breadcrumbs'],
  ['show me a pagination usage example', 'generate_usage', 'Pagination'],
  ['what props does the segmented control accept', 'get_component_api', 'SegmentedControl'],
  ['show me a stepper usage example', 'generate_usage', 'Stepper'],
] as const;

for (const [transcript, toolName, name] of NAVIGATION_SPEECH) {
  test(`maps "${transcript}" to ${name}`, () => {
    const intent = heuristicIntent(transcript);
    assert.equal(intent.toolName, toolName);
    assert.deepEqual(intent.args, { name });
  });
}

test('treats a colour question about pagination as a component question', () => {
  const intent = heuristicIntent('which colour tokens does pagination use');
  assert.equal(intent.toolName, 'get_component_api');
  assert.deepEqual(intent.args, { name: 'Pagination' });
});
