import { McpHost, defaultToolsCommand } from '@voice-ai/mcp-host';
import {
  createId,
  type PlannerMode,
  type TraceStep,
  type VoiceTaskRun,
} from '@voice-ai/shared';
import { toSpeakable } from '@voice-ai/tts-script';
import { heuristicIntent } from './heuristic.js';
import { llmIntent, resolvePlannerMode, type PlannerSetting } from './ollama.js';

function preview(text: string, max = 280): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.length > max ? `${compact.slice(0, max)}…` : compact;
}

function step(
  kind: TraceStep['kind'],
  label: string,
  started: number,
  extra: Partial<TraceStep> = {},
): TraceStep {
  const ended = Date.now();
  return {
    id: createId('step'),
    kind,
    label,
    startedAt: new Date(started).toISOString(),
    endedAt: new Date(ended).toISOString(),
    durationMs: ended - started,
    ok: extra.ok ?? true,
    ...extra,
  };
}

export interface RunVoiceTaskOptions {
  transcript: string;
  host?: McpHost;
  planner?: PlannerSetting;
}

export async function runVoiceTask(options: RunVoiceTaskOptions): Promise<VoiceTaskRun> {
  const startedAt = Date.now();
  const runId = createId('voice');
  const steps: TraceStep[] = [];
  const toolsUsed: string[] = [];
  const ownedHost = !options.host;
  const host = options.host ?? new McpHost(defaultToolsCommand());
  let planner: PlannerMode = 'heuristic';

  steps.push(
    step('transcript', 'Received transcript', startedAt, {
      detail: options.transcript,
    }),
  );

  try {
    const resolved = await resolvePlannerMode(options.planner);
    planner = resolved.mode;

    const intentStarted = Date.now();
    let intent =
      planner === 'llm'
        ? await llmIntent(options.transcript).catch(() => heuristicIntent(options.transcript))
        : heuristicIntent(options.transcript);

    // If LLM path fell back inside catch to heuristic, mark planner honestly when mode was llm but result says heuristic
    if (planner === 'llm' && intent.planner === 'heuristic') {
      steps.push(
        step('intent', 'LLM intent failed — heuristic fallback', intentStarted, {
          detail: JSON.stringify(intent),
        }),
      );
    } else {
      intent = { ...intent, planner };
      steps.push(
        step('intent', `Extract intent (${planner})`, intentStarted, {
          detail: `${resolved.reason} → ${JSON.stringify(intent)}`,
        }),
      );
    }

    if (intent.intent === 'refuse' || intent.intent === 'unknown' || !intent.toolName) {
      const answer =
        intent.reason ||
        'I could not map that speech to a design-system tool.';
      const speakable = toSpeakable({ status: 'refused', answer });
      steps.push(step('refuse', 'Refuse or unknown intent', Date.now(), { detail: answer }));
      steps.push(step('speak', 'Speakable reply ready', Date.now(), { detail: speakable }));
      return {
        id: runId,
        transcript: options.transcript,
        status: 'refused',
        planner: intent.planner,
        intent,
        toolsUsed,
        answer,
        speakable,
        steps,
        createdAt: new Date(startedAt).toISOString(),
        durationMs: Date.now() - startedAt,
      };
    }

    if (intent.toolName === 'refuse') {
      const answer = intent.reason || 'Request refused.';
      const speakable = toSpeakable({ status: 'refused', answer });
      steps.push(step('refuse', 'Intent tool refuse', Date.now(), { detail: answer }));
      steps.push(step('speak', 'Speakable reply ready', Date.now(), { detail: speakable }));
      return {
        id: runId,
        transcript: options.transcript,
        status: 'refused',
        planner: intent.planner,
        intent,
        toolsUsed,
        answer,
        speakable,
        steps,
        createdAt: new Date(startedAt).toISOString(),
        durationMs: Date.now() - startedAt,
      };
    }

    await host.connect();
    const toolStarted = Date.now();
    toolsUsed.push(intent.toolName);
    const result = await host.callTool(intent.toolName, intent.args ?? {});
    steps.push(
      step('tool', `Call ${intent.toolName}`, toolStarted, {
        toolName: intent.toolName,
        args: intent.args,
        resultPreview: preview(result.text),
        ok: result.ok,
      }),
    );

    if (!result.ok) {
      const answer = `Tool ${intent.toolName} failed: ${preview(result.text, 400)}`;
      const speakable = toSpeakable({ status: 'error', answer });
      steps.push(step('error', 'Tool failure', Date.now(), { detail: answer, ok: false }));
      return {
        id: runId,
        transcript: options.transcript,
        status: 'error',
        planner: intent.planner,
        intent,
        toolsUsed,
        answer,
        speakable,
        steps,
        createdAt: new Date(startedAt).toISOString(),
        durationMs: Date.now() - startedAt,
      };
    }

    const answer = result.text;
    const speakable = toSpeakable({
      status: 'ok',
      intent: intent.intent,
      toolName: intent.toolName,
      answer,
    });
    steps.push(step('answer', 'Grounded answer', Date.now(), { detail: preview(answer, 400) }));
    steps.push(step('speak', 'Speakable reply ready', Date.now(), { detail: speakable }));

    return {
      id: runId,
      transcript: options.transcript,
      status: 'ok',
      planner: intent.planner,
      intent,
      toolsUsed,
      answer,
      speakable,
      steps,
      createdAt: new Date(startedAt).toISOString(),
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const speakable = toSpeakable({ status: 'error', answer: message });
    steps.push(step('error', 'Voice task failed', Date.now(), { detail: message, ok: false }));
    return {
      id: runId,
      transcript: options.transcript,
      status: 'error',
      planner,
      intent: {
        intent: 'unknown',
        confidence: 0,
        reason: message,
        planner,
      },
      toolsUsed,
      answer: message,
      speakable,
      steps,
      createdAt: new Date(startedAt).toISOString(),
      durationMs: Date.now() - startedAt,
    };
  } finally {
    if (ownedHost) {
      await host.close().catch(() => undefined);
    }
  }
}
