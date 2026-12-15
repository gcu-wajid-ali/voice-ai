import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradeRun, runVoiceTask, summariseGrades } from '../packages/intent/dist/index.js';

process.env.VOICE_AI_PLANNER ??= 'heuristic';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tasks = JSON.parse(readFileSync(join(root, 'eval/golden/tasks.json'), 'utf8'));

const results = [];
for (const task of tasks) {
  const run = await runVoiceTask({ transcript: task.transcript, planner: 'heuristic' });
  const grade = gradeRun(task, run);
  results.push(grade);
  const mark = grade.passed ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${task.id}  score=${grade.score.toFixed(2)}`);
  for (const check of grade.checks) {
    console.log(`      - ${check.name}: ${check.passed ? 'ok' : 'no'} (${check.detail})`);
  }
}

const summary = summariseGrades(results);
console.log('');
console.log(
  `Eval summary: ${summary.passed}/${summary.total} passed · score=${summary.score.toFixed(2)}`,
);

if (summary.failed > 0) {
  process.exitCode = 1;
}
