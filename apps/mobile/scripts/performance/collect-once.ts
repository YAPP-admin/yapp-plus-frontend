/** 전용 iOS Simulator에서 단일 시작 시도를 수집합니다. */
import { execFile, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { clearPreviousMeasurement, readMeasurementFile } from './capture-file.ts';
import { collectTrial } from './collect-trial.ts';
import { bundleId, parseOptions, verifyEnvironment, type Options } from './collector-preflight.ts';
import { shouldStopTrials, type ScreenReason } from './results.ts';
import { readFailedScreenStep } from './screen-diagnostic.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const mobileRoot = join(root, 'apps/mobile');
const temporaryRoot = join(root, '.context/tmp');
const phaseMessages = {
  input: '기기·시나리오·포트 인자를 확인하세요.',
  development: 'Doppler 개발 설정을 확인하세요.',
  device: '실행 중인 테스트 Simulator를 확인하세요.',
  app: '설치된 Dev 앱을 확인하세요.',
  metro: '현재 작업 공간의 Dev Metro와 번들 출처를 확인하세요.',
  metroConfig: 'Metro의 개발 설정이 설치된 앱과 일치하는지 확인하세요.',
  maestro: 'Maestro CLI 설치와 실행 환경을 확인하세요.',
  cache: '앱 계측 캐시 경로를 확인하세요.',
  lock: '수집 잠금을 확보하지 못했습니다. 다른 실행과 캐시 권한을 확인하세요.',
  output: '결과 저장 경로를 준비하지 못했습니다.',
  stop: '기존 앱 프로세스를 종료하지 못했습니다.',
  clear: '이전 계측 파일을 정리하지 못했습니다.',
  save: '실행 결과를 저장하지 못했습니다.',
  run: '화면 실행 결과를 처리하지 못했습니다.',
  cleanup: '임시 진단 자료 또는 잠금을 정리하지 못했습니다.',
} as const;
let phase: keyof typeof phaseMessages = 'input';
const execute = promisify(execFile);

async function stopApp(device: string): Promise<void> {
  try {
    await execute('xcrun', ['simctl', 'terminate', device, bundleId], {
      encoding: 'utf8',
      timeout: 30_000,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      typeof error.code === 'number' &&
      'stderr' in error &&
      typeof error.stderr === 'string' &&
      /found nothing to terminate|not running|no such process/iu.test(error.stderr)
    ) {
      return;
    }
    throw new Error('기존 앱 프로세스를 종료하지 못했습니다.', { cause: error });
  }
}

/** Maestro 원문을 출력하지 않고 종료·시간 초과만 화면 결과에 반영합니다. */
function runScreen(options: Options, debug: string, signal: AbortSignal): Promise<ScreenReason> {
  if (signal.aborted) {
    return Promise.resolve('interrupted');
  }
  const metro = `http://localhost:${options.port}`;
  const launch = `${bundleId}://expo-development-client/?url=${encodeURIComponent(metro)}&disableOnboarding=1&disableFab=1`;
  return new Promise((resolveResult) => {
    const child = spawn(
      'maestro',
      [
        '--device',
        options.device,
        'test',
        '--debug-output',
        debug,
        '--test-output-dir',
        debug,
        '-e',
        `METRO_LAUNCH_URL=${launch}`,
        join(mobileRoot, '.maestro', `${options.scenario}.yml`),
      ],
      { stdio: 'ignore', detached: true },
    );
    let settled = false;
    let cancelled: 'timeout' | 'interrupted' | undefined;
    let killTimer: NodeJS.Timeout | undefined;
    const kill = (reason: NodeJS.Signals) => {
      try {
        if (child.pid) {
          process.kill(-child.pid, reason);
        }
      } catch {
        /* 이미 종료된 프로세스입니다. */
      }
    };
    const abort = (reason: 'timeout' | 'interrupted') => {
      if (settled || cancelled) {
        return;
      }
      cancelled = reason;
      kill('SIGTERM');
      killTimer = setTimeout(() => kill('SIGKILL'), 5_000);
      killTimer.unref();
    };
    const onInterrupt = () => abort('interrupted');
    const timeout = setTimeout(() => abort('timeout'), 120_000);
    const finish = (result: ScreenReason) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      if (cancelled) {
        kill('SIGKILL');
      }
      if (killTimer) {
        clearTimeout(killTimer);
      }
      signal.removeEventListener('abort', onInterrupt);
      resolveResult(cancelled ?? result);
    };
    signal.addEventListener('abort', onInterrupt, { once: true });
    child.once('error', () => finish('execution_error'));
    child.once('close', (code) => finish(code === 0 ? 'passed' : 'failed'));
    if (signal.aborted) {
      onInterrupt();
    }
  });
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const cache = await verifyEnvironment(options, (next) => {
    phase = next;
  });
  const lock = join(cache, 'yapp-startup-collector.lock');
  phase = 'lock';
  mkdirSync(lock, { mode: 0o700 });
  let debug: string;
  let directory: string;
  try {
    phase = 'output';
    const outputRoot = join(temporaryRoot, 'performance');
    mkdirSync(outputRoot, { recursive: true, mode: 0o700 });
    directory = mkdtempSync(join(outputRoot, 'trial-'));
    writeFileSync(
      join(directory, 'metadata.json'),
      `${JSON.stringify({ scenario: options.scenario })}\n`,
      { flag: 'wx', mode: 0o600 },
    );
    debug = mkdtempSync(join(temporaryRoot, 'maestro-trial-'));
  } catch (error) {
    try {
      rmdirSync(lock);
    } catch {
      process.stderr.write(`수집 오류: ${phaseMessages.cleanup}\n`);
    }
    throw error;
  }
  const controller = new AbortController();
  let interrupted: NodeJS.Signals | undefined;
  const interrupt = () => {
    if (!interrupted) {
      interrupted = 'SIGINT';
      controller.abort();
    }
  };
  const terminate = () => {
    if (!interrupted) {
      interrupted = 'SIGTERM';
      controller.abort();
    }
  };
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  const stoppedBeforeStart = new Error('시작 전 중단');
  let failed = false;
  let cancelledBeforeStart = false;
  let cleanupFailed = false;
  try {
    const trial = await collectTrial({
      stopApp: async () => {
        phase = 'stop';
        if (controller.signal.aborted) {
          throw stoppedBeforeStart;
        }
        await stopApp(options.device);
      },
      clearMeasurement: () => {
        phase = 'clear';
        if (controller.signal.aborted) {
          throw stoppedBeforeStart;
        }
        return clearPreviousMeasurement(cache);
      },
      runScreen: () => {
        phase = 'run';
        return runScreen(options, debug, controller.signal);
      },
      readScreenStep: () => readFailedScreenStep(debug),
      readMeasurement: () => readMeasurementFile(cache),
      wasInterrupted: () => controller.signal.aborted,
      persist: (value) => {
        phase = 'save';
        writeFileSync(join(directory, 'results.jsonl'), `${JSON.stringify(value)}\n`, {
          flag: 'wx',
          mode: 0o600,
        });
        return Promise.resolve();
      },
    });
    process.stdout.write(`결과: ${relative(root, directory)}\n`);
    process.stdout.write(`화면: ${trial.screen}, 계측: ${trial.measurementStatus}\n`);
    if (trial.screen === 'failed') {
      process.stdout.write(
        `화면 사유: ${trial.screenReason ?? 'unknown'}, 단계: ${trial.screenStep ?? 'unknown'}\n`,
      );
      if (trial.screenReason === 'failed' && trial.screenStep === 'unknown') {
        process.stderr.write(
          '화면 실패 단계를 확인할 수 없습니다. 전용 기기에서 Flow를 확인하세요.\n',
        );
      }
    }
    if (interrupted) {
      process.exitCode = interrupted === 'SIGINT' ? 130 : 143;
    } else if (shouldStopTrials(trial, options.scenario)) {
      process.stderr.write('화면 검사 실패 또는 필수 계측 누락·관찰 실패로 실행을 중단합니다.\n');
      process.exitCode = 1;
    }
  } catch (error) {
    failed = true;
    cancelledBeforeStart = error === stoppedBeforeStart;
  } finally {
    try {
      rmSync(debug, { recursive: true, force: true });
    } catch {
      cleanupFailed = true;
    }
    try {
      rmdirSync(lock);
    } catch {
      cleanupFailed = true;
    }
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
  }
  if (cleanupFailed) {
    process.stderr.write(`수집 오류: ${phaseMessages.cleanup}\n`);
    if (!failed && !interrupted) {
      process.exitCode = 1;
    }
  }
  if (failed) {
    if (cancelledBeforeStart && interrupted) {
      process.stderr.write('실행 시작 전에 중단되어 결과를 저장하지 않았습니다.\n');
      process.exitCode = interrupted === 'SIGINT' ? 130 : 143;
      return;
    }
    if (interrupted) {
      process.stderr.write('수집 오류와 함께 중단 신호를 받았습니다.\n');
    }
    throw new Error('수집 실패');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => {
    // 입력·외부 명령 원문에는 인증 정보가 있을 수 있습니다.
    process.stderr.write(`수집 오류: ${phaseMessages[phase]}\n`);
    process.exitCode = 1;
  });
}
