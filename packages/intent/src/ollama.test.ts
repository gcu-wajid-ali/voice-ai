import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseIntentJson } from './ollama.js';

test('parseIntentJson accepts model JSON', () => {
  const parsed = parseIntentJson(
    '{"intent":"get_api","toolName":"get_component_api","args":{"name":"Button"},"confidence":0.9}',
  );
  assert.equal(parsed?.toolName, 'get_component_api');
  assert.deepEqual(parsed?.args, { name: 'Button' });
});
