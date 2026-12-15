export interface TraceStep {
  id: string;
  kind: string;
  label: string;
  detail?: string;
  toolName?: string;
  args?: Record<string, unknown>;
  resultPreview?: string;
  durationMs: number;
  ok: boolean;
}

export interface VoiceTaskRun {
  id: string;
  transcript: string;
  status: 'ok' | 'refused' | 'error';
  planner: 'heuristic' | 'llm';
  intent: {
    intent: string;
    toolName?: string;
    args?: Record<string, unknown>;
    confidence: number;
    reason?: string;
  };
  toolsUsed: string[];
  answer: string;
  speakable: string;
  steps: TraceStep[];
  durationMs: number;
}

export interface EvalSummary {
  total: number;
  passed: number;
  failed: number;
  score: number;
  results: Array<{ taskId: string; passed: boolean; score: number }>;
}

export type VoicePhase = 'idle' | 'listening' | 'processing' | 'speaking';
