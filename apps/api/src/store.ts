import type { EvalSummary, VoiceTaskRun } from '@voice-ai/shared';

const runs = new Map<string, VoiceTaskRun>();
let lastEval: EvalSummary | null = null;

export const store = {
  saveRun(run: VoiceTaskRun): void {
    runs.set(run.id, run);
  },
  getRun(id: string): VoiceTaskRun | undefined {
    return runs.get(id);
  },
  listRuns(): VoiceTaskRun[] {
    return [...runs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  saveEval(summary: EvalSummary): void {
    lastEval = summary;
  },
  getEval(): EvalSummary | null {
    return lastEval;
  },
};
