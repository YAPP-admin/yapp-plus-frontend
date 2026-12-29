/** 비식별 실행 기록 한 묶음만 검증·집계합니다. */
import { readFileSync } from 'node:fs';
import { parseTrial, summarizeTrials, type Scenario, type Trial } from './results.ts';

const scenarios: readonly string[] = [
  'login-ready',
  'login-relaunch',
  'home-ready',
  'home-relaunch',
];

function isScenario(value: string): value is Scenario {
  return scenarios.includes(value);
}

function run(args: string[]) {
  const [scenario, file] = args;
  if (args.length !== 2 || !scenario || !isScenario(scenario) || !file) {
    throw new Error('시나리오와 실행 기록 경로를 지정하세요.');
  }
  const text = readFileSync(file, 'utf8').trim();
  if (!text) {
    throw new Error('실행 기록이 비어 있습니다.');
  }
  const trials: Trial[] = [];
  const sequences = new Set<number>();
  for (const line of text.split('\n')) {
    const value: unknown = JSON.parse(line);
    const trial = parseTrial(value);
    if (!trial || sequences.has(trial.sequence)) {
      throw new Error('실행 기록이 유효하지 않습니다.');
    }
    sequences.add(trial.sequence);
    trials.push(trial);
  }
  process.stdout.write(`${JSON.stringify(summarizeTrials(trials, scenario), null, 2)}\n`);
}

try {
  run(process.argv.slice(2));
} catch {
  // 경로나 잘못된 입력의 원문을 출력하지 않습니다.
  process.stderr.write('시나리오와 실행 기록을 확인하세요.\n');
  process.exitCode = 1;
}
