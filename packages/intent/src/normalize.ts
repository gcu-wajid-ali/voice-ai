import type { IntentKind, IntentResult, PlannerMode } from '@voice-ai/shared';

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
  'Select',
  'Toast',
  'Tooltip',
  'Accordion',
  'EmptyState',
  'Breadcrumbs',
  'Pagination',
  'SegmentedControl',
  'Stepper',
] as const;

const FICTIONAL = ['WizardPanel', 'QuantumTable', 'NeonDock'] as const;

/** Common Web Speech mishearings → catalog names */
const STT_ALIASES: Record<string, string> = {
  model: 'Modal',
  models: 'Modal',
  modal: 'Modal',
  'text field': 'TextField',
  textfield: 'TextField',
  'progress bar': 'ProgressBar',
  progressbar: 'ProgressBar',
  'search field': 'SearchField',
  listitem: 'ListItem',
  'list item': 'ListItem',
  'icon button': 'IconButton',
  'empty state': 'EmptyState',
  emptystate: 'EmptyState',
  breadcrumb: 'Breadcrumbs',
  'bread crumb': 'Breadcrumbs',
  'bread crumbs': 'Breadcrumbs',
  'segmented control': 'SegmentedControl',
};

const COMPONENT_PATTERN =
  /\b(Button|TextField|Badge|Card|Switch|ProgressBar|Modal|Alert|IconButton|TextArea|SearchField|Chip|Checkbox|Radio|Avatar|Spinner|Skeleton|Divider|ListItem|Tabs|Slider|Select|Toast|Tooltip|Accordion|EmptyState|Breadcrumbs|Pagination|SegmentedControl|Stepper|WizardPanel|QuantumTable|NeonDock)\b/i;

export function capitaliseComponent(name: string): string {
  const known = KNOWN.find((item) => item.toLowerCase() === name.toLowerCase());
  if (known) return known;
  const fictional = FICTIONAL.find((item) => item.toLowerCase() === name.toLowerCase());
  if (fictional) return fictional;
  return name;
}

export function resolveComponentName(raw: string | undefined): string | undefined {
  if (!raw?.trim()) return undefined;
  const cleaned = raw.trim().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const alias = STT_ALIASES[cleaned.toLowerCase()];
  if (alias) return alias;
  return capitaliseComponent(cleaned);
}

export function mentionedComponent(transcript: string): string | undefined {
  const lower = transcript.toLowerCase();

  // Prefer explicit STT aliases (e.g. "model" → Modal) before generic patterns.
  for (const [alias, name] of Object.entries(STT_ALIASES)) {
    const re = new RegExp(`\\b${alias.replace(/\s+/g, '\\s+')}\\b`, 'i');
    if (re.test(lower)) return name;
  }

  const match = transcript.match(COMPONENT_PATTERN);
  return match ? capitaliseComponent(match[1]) : undefined;
}

export function isFictionalComponent(name: string): boolean {
  return FICTIONAL.some((item) => item.toLowerCase() === name.toLowerCase());
}

/**
 * Make intent + toolName + args consistent. Fixes common LLM / STT mistakes.
 */
export function normalizeIntent(
  raw: IntentResult,
  transcript: string,
  planner: PlannerMode,
): IntentResult {
  const componentFromSpeech = mentionedComponent(transcript);
  const argName =
    resolveComponentName(
      typeof raw.args?.name === 'string' ? raw.args.name : undefined,
    ) ?? componentFromSpeech;

  let intent = raw.intent;
  let toolName = raw.toolName;
  let args = { ...(raw.args ?? {}) };
  let reason = raw.reason;

  // Speech clearly asks for usage/example → generate_usage
  if (/\b(example|usage|snippet|how (do|to) use|show me)\b/i.test(transcript) && argName) {
    if (isFictionalComponent(argName)) {
      return {
        intent: 'refuse',
        confidence: Math.max(raw.confidence, 0.9),
        reason: `"${argName}" is not in the design-system catalog. I will not invent an API for it.`,
        planner,
      };
    }
    intent = 'usage';
    toolName = 'generate_usage';
    args = { name: argName };
  }

  // Speech clearly asks for props/API
  if (
    intent !== 'usage' &&
    /\b(props?|api|accept|signature|parameters?)\b/i.test(transcript) &&
    argName
  ) {
    if (isFictionalComponent(argName)) {
      return {
        intent: 'refuse',
        confidence: Math.max(raw.confidence, 0.9),
        reason: `"${argName}" is not in the design-system catalog. I will not invent an API for it.`,
        planner,
      };
    }
    intent = 'get_api';
    toolName = 'get_component_api';
    args = { name: argName };
  }

  // Align tool with intent
  if (intent === 'usage') toolName = 'generate_usage';
  if (intent === 'get_api') toolName = 'get_component_api';
  if (intent === 'list') {
    toolName = 'list_components';
    const query =
      typeof args.query === 'string'
        ? args.query
        : typeof args.name === 'string'
          ? args.name
          : undefined;
    args = query ? { query } : {};
  }
  if (intent === 'tokens') {
    toolName = 'search_tokens';
    const query =
      typeof args.query === 'string'
        ? args.query
        : 'color';
    args = { query: query === 'colour' ? 'color' : query };
  }
  if (intent === 'refuse') {
    toolName = undefined;
    args = {};
  }

  // Repair mismatched LLM output (e.g. get_api + list_components)
  if (toolName === 'list_components' && intent !== 'list') {
    if (argName && /\b(example|usage|show me)\b/i.test(transcript)) {
      intent = 'usage';
      toolName = 'generate_usage';
      args = { name: argName };
    } else if (argName) {
      intent = 'get_api';
      toolName = 'get_component_api';
      args = { name: argName };
    } else {
      intent = 'list';
      args = {};
    }
  }

  if (
    (toolName === 'get_component_api' || toolName === 'generate_usage') &&
    argName
  ) {
    if (isFictionalComponent(argName)) {
      return {
        intent: 'refuse',
        confidence: Math.max(raw.confidence, 0.9),
        reason: `"${argName}" is not in the design-system catalog. I will not invent an API for it.`,
        planner,
      };
    }
    args = { name: argName };
  }

  // If still unknown but we can recover from speech, do it
  if ((intent === 'unknown' || !toolName) && argName) {
    if (isFictionalComponent(argName)) {
      return {
        intent: 'refuse',
        confidence: 0.9,
        reason: `"${argName}" is not in the design-system catalog. I will not invent an API for it.`,
        planner,
      };
    }
    if (/\b(example|usage|snippet|show me)\b/i.test(transcript)) {
      intent = 'usage';
      toolName = 'generate_usage';
      args = { name: argName };
      reason = `Mapped STT “${argName}” usage request`;
    } else {
      intent = 'get_api';
      toolName = 'get_component_api';
      args = { name: argName };
      reason = `Mapped STT component “${argName}”`;
    }
  }

  return {
    intent: intent as IntentKind,
    toolName,
    args: Object.keys(args).length ? args : undefined,
    confidence: raw.confidence,
    reason,
    planner,
  };
}
