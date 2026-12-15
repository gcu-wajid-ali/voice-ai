import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradeRun, runVoiceTask, summariseGrades } from '@voice-ai/intent';
import type { EvalSummary, GoldenTask } from '@voice-ai/shared';

export function loadGoldenTasks(): GoldenTask[] {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../../../eval/golden/tasks.json');
  return JSON.parse(readFileSync(root, 'utf8')) as GoldenTask[];
}

export async function runGoldenEval(): Promise<EvalSummary> {
  const tasks = loadGoldenTasks();
  const results = [];
  for (const task of tasks) {
    const run = await runVoiceTask({ transcript: task.transcript, planner: 'heuristic' });
    results.push(gradeRun(task, run));
  }
  return summariseGrades(results);
}
