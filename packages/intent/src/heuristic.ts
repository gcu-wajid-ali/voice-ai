import type { IntentResult } from '@voice-ai/shared';
import {
  isFictionalComponent,
  mentionedComponent,
  normalizeIntent,
} from './normalize.js';

export function heuristicIntent(transcript: string): IntentResult {
  const text = transcript.trim();
  const lower = text.toLowerCase();
  const component = mentionedComponent(text);

  let draft: IntentResult;

  if (component && isFictionalComponent(component)) {
    draft = {
      intent: 'refuse',
      confidence: 0.95,
      reason: `"${component}" is not in the design-system catalog. I will not invent an API for it.`,
      planner: 'heuristic',
    };
  } else if (
    /\b(token|tokens|colour|color|spacing|radius|typography)\b/i.test(text) &&
    !/\b(component|button|field|modal|model|badge|switch|progress|alert|accordion|empty|select|tooltip|toast|bread\s*crumbs?|pagination|segmented(\s*control)?|stepper)\b/i.test(text)
  ) {
    const queryMatch = text.match(/\b(color|colour|space|radius|font|motion|seafoam|ink)\b/i);
    const query = (queryMatch?.[1] ?? 'color').toLowerCase();
    draft = {
      intent: 'tokens',
      toolName: 'search_tokens',
      args: { query: query === 'colour' ? 'color' : query },
      confidence: 0.9,
      planner: 'heuristic',
    };
  } else if (/\b(list|available|which components|what components)\b/i.test(lower)) {
    draft = {
      intent: 'list',
      toolName: 'list_components',
      args: {},
      confidence: 0.9,
      planner: 'heuristic',
    };
  } else if (component && /\b(example|usage|snippet|how (do|to) use|show me)\b/i.test(lower)) {
    draft = {
      intent: 'usage',
      toolName: 'generate_usage',
      args: { name: component },
      confidence: 0.92,
      planner: 'heuristic',
    };
  } else if (component && /\b(props?|api|accept|signature|parameters?)\b/i.test(lower)) {
    draft = {
      intent: 'get_api',
      toolName: 'get_component_api',
      args: { name: component },
      confidence: 0.92,
      planner: 'heuristic',
    };
  } else if (component) {
    draft = {
      intent: 'get_api',
      toolName: 'get_component_api',
      args: { name: component },
      confidence: 0.75,
      planner: 'heuristic',
    };
  } else {
    draft = {
      intent: 'unknown',
      confidence: 0.4,
      reason:
        'I could not map that speech to a known design-system tool. Try asking for a component API, usage example, component list, or token search.',
      planner: 'heuristic',
    };
  }

  return normalizeIntent(draft, text, 'heuristic');
}
