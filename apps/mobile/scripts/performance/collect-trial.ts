/** 한 번의 화면 검사와 계측 수신을 독립적으로 판정해 기록합니다. */
import {
  parseMeasurement,
  parseTrial,
  type ScreenReason,
  type ScreenStep,
  type Trial,
} from './results.ts';

export type MeasurementRead =
  | { kind: 'missing' }
  | { kind: 'invalid' }
  | { kind: 'received'; value: unknown };

export type TrialDependencies = {
  stopApp(): Promise<void>;
  clearMeasurement(): Promise<void>;
  runScreen(): Promise<ScreenReason>;
  readScreenStep?(): Promise<ScreenStep>;
  readMeasurement(): Promise<MeasurementRead>;
  wasInterrupted?(): boolean;
  persist(trial: Trial): Promise<void>;
};

/** 사전 정리 실패 시 실행하지 않으며 시작된 시도는 화면과 계측 상태를 함께 저장합니다. */
export async function collectTrial(deps: TrialDependencies, sequence = 1): Promise<Trial> {
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error('실행 순서를 확인하세요.');
  }
  await deps.stopApp();
  await deps.clearMeasurement();

  let screenReason: ScreenReason = 'execution_error';
  try {
    screenReason = await deps.runScreen();
  } catch {
    // 화면 실행 실패와 계측 수신은 서로 독립적으로 기록합니다.
  }

  let screenStep: ScreenStep = 'unknown';
  if (screenReason === 'failed' && deps.readScreenStep) {
    try {
      screenStep = await deps.readScreenStep();
    } catch {
      // 확인할 수 없는 화면 단계는 추측하지 않습니다.
    }
  }

  let input: MeasurementRead = { kind: 'invalid' };
  try {
    input = await deps.readMeasurement();
  } catch {
    // 읽기 오류는 파일이 없다는 뜻이 아니므로 무효로 기록합니다.
  }
  if (deps.wasInterrupted?.()) {
    screenReason = 'interrupted';
    screenStep = 'unknown';
  }
  const measurement = input.kind === 'received' ? parseMeasurement(input.value) : null;
  let measurementStatus = 'invalid';
  if (input.kind === 'missing') {
    measurementStatus = 'missing';
  } else if (measurement) {
    measurementStatus = 'received';
  }
  const screen = screenReason === 'passed' ? 'passed' : 'failed';
  const trial = parseTrial({
    sequence,
    screen,
    screenReason,
    screenStep,
    measurementStatus,
    measurement,
  });
  if (!trial) {
    throw new Error('실행 결과를 검증하지 못했습니다.');
  }
  await deps.persist(trial);
  return trial;
}
