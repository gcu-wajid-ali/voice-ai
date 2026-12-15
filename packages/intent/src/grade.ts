import type { EvalSummary, GoldenTask, GradeResult, VoiceTaskRun } from '@voice-ai/shared';

export function gradeRun(task: GoldenTask, run: VoiceTaskRun): GradeResult {
  const checks: GradeResult['checks'] = [];

  if (task.expectRefusal) {
    const refused = run.status === 'refused';
    checks.push({
      name: 'refusal',
      passed: refused,
      detail: refused ? 'Refused as expected' : `Expected refusal, got ${run.status}`,
    });
    checks.push({
      name: 'no-tools',
      passed: run.toolsUsed.length === 0,
      detail:
        run.toolsUsed.length === 0
          ? 'No tools during refusal'
          : `Unexpected tools: ${run.toolsUsed.join(', ')}`,
    });
    checks.push({
      name: 'speakable',
      passed: run.speakable.trim().length > 0,
      detail: run.speakable.trim() ? 'Speakable present' : 'Missing speakable',
    });
  } else {
    const expected = task.expectedTools;
    const used = run.toolsUsed;
    const toolsOk =
      expected.length === used.length && expected.every((name, index) => used[index] === name);
    checks.push({
      name: 'tool-sequence',
      passed: toolsOk,
      detail: toolsOk
        ? `Tools matched: ${used.join(' → ') || '(none)'}`
        : `Expected [${expected.join(', ')}], got [${used.join(', ')}]`,
    });

    if (task.expectedArgs && Object.keys(task.expectedArgs).length) {
      const toolStep = run.steps.find((item) => item.kind === 'tool' && item.args);
      let argsOk = Boolean(toolStep?.args);
      let detail = 'Args matched';
      if (!toolStep?.args) {
        argsOk = false;
        detail = 'No tool args recorded';
      } else {
        for (const [key, value] of Object.entries(task.expectedArgs)) {
          if (toolStep.args[key] !== value) {
            argsOk = false;
            detail = `Expected args.${key}=${JSON.stringify(value)}, got ${JSON.stringify(toolStep.args[key])}`;
            break;
          }
        }
      }
      checks.push({ name: 'tool-args', passed: argsOk, detail });
    }

    checks.push({
      name: 'status-ok',
      passed: run.status === 'ok',
      detail: run.status === 'ok' ? 'Run completed' : `Status was ${run.status}`,
    });
    checks.push({
      name: 'speakable',
      passed: run.speakable.trim().length > 0,
      detail: run.speakable.trim() ? 'Speakable present' : 'Missing speakable',
    });
  }

  const passed = checks.every((check) => check.passed);
  const score = checks.length === 0 ? 0 : checks.filter((check) => check.passed).length / checks.length;
  return { taskId: task.id, passed, score, checks };
}

export function summariseGrades(results: GradeResult[]): EvalSummary {
  const passed = results.filter((result) => result.passed).length;
  const total = results.length;
  const score = total === 0 ? 0 : results.reduce((sum, result) => sum + result.score, 0) / total;
  return { total, passed, failed: total - passed, score, results };
}
