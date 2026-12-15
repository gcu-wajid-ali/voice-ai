import type { IntentResult } from '@voice-ai/shared';

const KNOWN = [
  'Button',
  'TextField',
  'Badge',
  'Card',
  'Switch',
  'ProgressBar',
  'Modal',
  'Alert',
  'IconButton',
  'TextArea',
  'SearchField',
  'Chip',
  'Checkbox',
  'Radio',
  'Avatar',
  'Spinner',
  'Skeleton',
  'Divider',
  'ListItem',
  'Tabs',
  'Slider',
] as const;

const FICTIONAL = ['WizardPanel', 'QuantumTable', 'NeonDock'] as const;

const COMPONENT_PATTERN =
  /\b(Button|TextField|Badge|Card|Switch|ProgressBar|Modal|Alert|IconButton|TextArea|SearchField|Chip|Checkbox|Radio|Avatar|Spinner|Skeleton|Divider|ListItem|Tabs|Slider|WizardPanel|QuantumTable|NeonDock)\b/i;

function capitalise(name: string): string {
  const known = KNOWN.find((item) => item.toLowerCase() === name.toLowerCase());
  if (known) return known;
  const fictional = FICTIONAL.find((item) => item.toLowerCase() === name.toLowerCase());
  if (fictional) return fictional;
  return name;
}

function mentionedComponent(transcript: string): string | undefined {
  const match = transcript.match(COMPONENT_PATTERN);
  return match ? capitalise(match[1]) : undefined;
}

export function heuristicIntent(transcript: string): IntentResult {
  const text = transcript.trim();
  const lower = text.toLowerCase();
  const component = mentionedComponent(text);

  if (component && FICTIONAL.some((item) => item.toLowerCase() === component.toLowerCase())) {
    return {
      intent: 'refuse',
      confidence: 0.95,
      reason: `"${component}" is not in the design-system catalog. I will not invent an API for it.`,
      planner: 'heuristic',
    };
  }

  if (
    /\b(token|tokens|colour|color|spacing|radius|typography)\b/i.test(text) &&
    !/\b(component|button|field|modal|badge|switch|progress|alert)\b/i.test(text)
  ) {
    const queryMatch = text.match(/\b(color|colour|space|radius|font|motion|seafoam|ink)\b/i);
    const query = (queryMatch?.[1] ?? 'color').toLowerCase();
    return {
      intent: 'tokens',
      toolName: 'search_tokens',
      args: { query: query === 'colour' ? 'color' : query },
      confidence: 0.9,
      planner: 'heuristic',
    };
  }

  if (/\b(list|available|which components|what components)\b/i.test(lower)) {
    return {
      intent: 'list',
      toolName: 'list_components',
      args: {},
      confidence: 0.9,
      planner: 'heuristic',
    };
  }

  if (component && /\b(example|usage|snippet|how (do|to) use|show me)\b/i.test(lower)) {
    return {
      intent: 'usage',
      toolName: 'generate_usage',
      args: { name: component },
      confidence: 0.9,
      planner: 'heuristic',
    };
  }

  if (component && /\b(props?|api|accept|signature|parameters?)\b/i.test(lower)) {
    return {
      intent: 'get_api',
      toolName: 'get_component_api',
      args: { name: component },
      confidence: 0.92,
      planner: 'heuristic',
    };
  }

  if (component) {
    return {
      intent: 'get_api',
      toolName: 'get_component_api',
      args: { name: component },
      confidence: 0.75,
      planner: 'heuristic',
    };
  }

  return {
    intent: 'unknown',
    confidence: 0.4,
    reason:
      'I could not map that speech to a known design-system tool. Try asking for a component API, usage example, component list, or token search.',
    planner: 'heuristic',
  };
}
