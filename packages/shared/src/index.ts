export type TraceKind =
  | 'listen'
  | 'transcript'
  | 'intent'
  | 'tool'
  | 'answer'
  | 'speak'
  | 'refuse'
  | 'error';

export type PlannerMode = 'heuristic' | 'llm';

export type IntentKind = 'get_api' | 'usage' | 'list' | 'tokens' | 'refuse' | 'unknown';

export interface TraceStep {
  id: string;
  kind: TraceKind;
  label: string;
  detail?: string;
  toolName?: string;
  args?: Record<string, unknown>;
  resultPreview?: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  ok: boolean;
}

export interface IntentResult {
  intent: IntentKind;
  toolName?: string;
  args?: Record<string, unknown>;
  confidence: number;
  reason?: string;
  planner: PlannerMode;
}

export interface VoiceTaskRun {
  id: string;
  transcript: string;
  status: 'ok' | 'refused' | 'error';
  planner: PlannerMode;
  intent: IntentResult;
  toolsUsed: string[];
  answer: string;
  speakable: string;
  steps: TraceStep[];
  createdAt: string;
  durationMs: number;
}

export interface GoldenTask {
  id: string;
  transcript: string;
  expectedTools: string[];
  expectedArgs?: Record<string, unknown>;
  expectRefusal: boolean;
}

export interface GradeResult {
  taskId: string;
  passed: boolean;
  score: number;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
}

export interface EvalSummary {
  total: number;
  passed: number;
  failed: number;
  score: number;
  results: GradeResult[];
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
