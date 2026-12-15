import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toSpeakable } from './index.js';

test('speakable summary for component API', () => {
  const speakable = toSpeakable({
    status: 'ok',
    toolName: 'get_component_api',
    answer: JSON.stringify({
      name: 'Button',
      props: [{ name: 'variant' }, { name: 'size' }, { name: 'loading' }],
    }),
  });
  assert.match(speakable, /Button accepts variant, size, loading/i);
});

test('speakable refusal', () => {
  const speakable = toSpeakable({
    status: 'refused',
    answer: 'WizardPanel is not in the catalog.',
  });
  assert.match(speakable, /WizardPanel/i);
});
