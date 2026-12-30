import { z } from 'zod';
import type { IntentKind, IntentResult, PlannerMode } from '@voice-ai/shared';

export interface OllamaConfig {
  host: string;
  model: string;
}

const IntentSchema = z.object({
  intent: z.enum(['get_api', 'usage', 'list', 'tokens', 'refuse', 'unknown']),
  toolName: z
    .enum(['list_components', 'get_component_api', 'generate_usage', 'search_tokens', 'refuse'])
    .optional(),
  args: z.record(z.unknown()).optional(),
  confidence: z.number().min(0).max(1).optional(),
  reason: z.string().optional(),
});

export function getOllamaConfig(): OllamaConfig {
  return {
    host: (process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434').replace(/\/$/, ''),
    model: process.env.OLLAMA_MODEL ?? 'llama3.2',
  };
}

export async function isOllamaAvailable(config = getOllamaConfig()): Promise<boolean> {
  try {
    const response = await fetch(`${config.host}/api/tags`, {
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export type PlannerSetting = 'auto' | PlannerMode;

export function getPlannerSetting(): PlannerSetting {
  const raw = (process.env.VOICE_AI_PLANNER ?? process.env.AGENT_PLANNER ?? 'auto')
    .trim()
    .toLowerCase();
  if (raw === 'llm' || raw === 'heuristic' || raw === 'auto') return raw;
  return 'auto';
}

export async function resolvePlannerMode(
  preferred?: PlannerSetting,
): Promise<{ mode: PlannerMode; reason: string }> {
  const setting = preferred ?? getPlannerSetting();
  if (setting === 'heuristic') {
    return { mode: 'heuristic', reason: 'VOICE_AI_PLANNER=heuristic' };
  }
  if (setting === 'llm') {
    const up = await isOllamaAvailable();
    if (!up) {
      throw new Error(
        'VOICE_AI_PLANNER=llm but Ollama is not reachable. Start Ollama or set VOICE_AI_PLANNER=heuristic.',
      );
    }
    return { mode: 'llm', reason: 'VOICE_AI_PLANNER=llm' };
  }
  const up = await isOllamaAvailable();
  if (up) return { mode: 'llm', reason: 'Ollama available (auto)' };
  return { mode: 'heuristic', reason: 'Ollama unavailable — heuristic fallback' };
}

const SYSTEM = `You extract voice-command intent for a design-system assistant.
Return ONLY JSON with keys: intent, toolName, args, confidence, reason.
intents: get_api | usage | list | tokens | refuse | unknown
tools: list_components | get_component_api | generate_usage | search_tokens | refuse

Catalog components: Button, TextField, Badge, Card, Switch, ProgressBar, Modal, Alert, Select, Toast, Tooltip, Accordion, EmptyState, Breadcrumbs, Pagination, SegmentedControl, Stepper.

Speech-to-text often mishears names. Map:
- "model" / "models" → Modal
- "text field" → TextField
- "progress bar" → ProgressBar
- "bread crumbs" / "breadcrumb" → Breadcrumbs
- "segmented control" → SegmentedControl

Examples:
- "show me a modal usage example" → {"intent":"usage","toolName":"generate_usage","args":{"name":"Modal"},"confidence":0.95}
- "show me model usage example" → {"intent":"usage","toolName":"generate_usage","args":{"name":"Modal"},"confidence":0.9}
- "what props does the Button accept" → {"intent":"get_api","toolName":"get_component_api","args":{"name":"Button"},"confidence":0.95}
- "list the available components" → {"intent":"list","toolName":"list_components","args":{},"confidence":0.95}
- "search colour tokens" → {"intent":"tokens","toolName":"search_tokens","args":{"query":"color"},"confidence":0.9}
- "what props does WizardPanel accept" → {"intent":"refuse","reason":"WizardPanel is not in the catalog","confidence":0.95}

Rules:
- intent and toolName MUST agree (usage↔generate_usage, get_api↔get_component_api, list↔list_components, tokens↔search_tokens).
- list_components args must be {} or {"query":"..."}. Never pass {"name":"Button"} to list_components.
- Unknown / fictional components (WizardPanel, QuantumTable, NeonDock) => intent refuse.
- Never invent component APIs.`;

export function parseIntentJson(text: string): IntentResult | null {
  const trimmed = text.trim();
  const candidates = [trimmed];
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.push(fenced[1].trim());
  const embedded = trimmed.match(/\{[\s\S]*\}/);
  if (embedded?.[0]) candidates.push(embedded[0]);

  for (const candidate of candidates) {
    try {
      const parsed = IntentSchema.parse(JSON.parse(candidate));
      return {
        intent: parsed.intent as IntentKind,
        toolName: parsed.toolName,
        args: parsed.args,
        confidence: parsed.confidence ?? 0.7,
        reason: parsed.reason,
        planner: 'llm',
      };
    } catch {
      // try next
    }
  }
  return null;
}

export async function llmIntent(transcript: string): Promise<IntentResult> {
  const config = getOllamaConfig();
  const response = await fetch(`${config.host}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model,
      stream: false,
      format: 'json',
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: transcript },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Ollama chat failed (${response.status}): ${body}`);
  }

  const data = (await response.json()) as { message?: { content?: string } };
  const parsed = parseIntentJson(data.message?.content ?? '');
  if (!parsed) {
    throw new Error('Ollama returned intent JSON that failed validation');
  }
  return parsed;
}
