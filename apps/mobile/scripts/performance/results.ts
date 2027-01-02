/** 개발용 실행 기록을 검증하고 유효한 구간별 통계를 계산합니다. */

const metricNames = ['webview.start_delay', 'home.ready.duration', 'login.ready.duration'] as const;
const attempts = ['initial', 'retry', 'reload'] as const;
const scenarios = ['login-ready', 'login-relaunch', 'home-ready', 'home-relaunch'] as const;
const stages = ['document', 'auth', 'home', 'login'] as const;
const outcomes = [
  'failure',
  'cancelled',
  'excluded',
  'interrupted',
  'timeout',
  'clock_missing',
] as const;

export type Scenario = (typeof scenarios)[number];
type MetricName = (typeof metricNames)[number];
type Attempt = (typeof attempts)[number];
type Stage = (typeof stages)[number];
type Outcome = (typeof outcomes)[number];
const screenReasons = ['passed', 'failed', 'timeout', 'interrupted', 'execution_error'] as const;
const screenSteps = [
  'stop',
  'open',
  'home_ready',
  'login_ready',
  'apple_button',
  'unexpected_login',
  'error_alert',
  'network_error',
  'unknown',
] as const;

/** Maestro의 출력에서 고정된 분류값만 보존합니다. */
export type ScreenReason = (typeof screenReasons)[number];
export type ScreenStep = (typeof screenSteps)[number];

/** 앱이 한 관찰 주기에서 생성한 측정 결과입니다. */
export type Measurement = {
  version: 1;
  timings: { name: MetricName; durationMs: number; attempt: Attempt }[];
  statuses: { stage: Stage; outcome: Outcome; attempt: Attempt }[];
};

/** 화면 검증 및 새 계측 파일 판정은 독립적으로 기록합니다. */
export type Trial = {
  sequence: number;
  screen: 'passed' | 'failed';
  screenReason?: ScreenReason;
  screenStep?: ScreenStep;
} & (
  | { measurementStatus: 'received'; measurement: Measurement }
  | { measurementStatus: 'missing' | 'invalid'; measurement: null }
);

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.some((candidate) => candidate === value);
}

/** 저장된 고정 화면 진단값을 검증합니다. */
export function parseScreenDiagnostic(reason: unknown, step: unknown) {
  if (!member(screenReasons, reason) || !member(screenSteps, step)) {
    return null;
  }
  return { reason, step };
}

/** 알 수 없는 필드는 저장하지 않고 허용된 필드와 값만 새 객체로 반환합니다. */
export function parseMeasurement(value: unknown): Measurement | null {
  if (
    !record(value) ||
    value.version !== 1 ||
    !Array.isArray(value.timings) ||
    !Array.isArray(value.statuses)
  ) {
    return null;
  }
  const timings: Measurement['timings'] = [];
  const statuses: Measurement['statuses'] = [];
  const timingKeys = new Set<string>();
  for (const item of value.timings) {
    if (
      !record(item) ||
      !member(metricNames, item.name) ||
      !member(attempts, item.attempt) ||
      typeof item.durationMs !== 'number' ||
      !Number.isFinite(item.durationMs) ||
      item.durationMs <= 0
    ) {
      return null;
    }
    const key = `${item.name}:${item.attempt}`;
    if (timingKeys.has(key)) {
      return null;
    }
    timingKeys.add(key);
    timings.push({ name: item.name, durationMs: item.durationMs, attempt: item.attempt });
  }
  for (const item of value.statuses) {
    if (
      !record(item) ||
      !member(stages, item.stage) ||
      !member(outcomes, item.outcome) ||
      !member(attempts, item.attempt)
    ) {
      return null;
    }
    statuses.push({ stage: item.stage, outcome: item.outcome, attempt: item.attempt });
  }
  return { version: 1, timings, statuses };
}

/** 외부 실행 기록의 상태와 측정값을 함께 검증하고 허용된 값만 반환합니다. */
export function parseTrial(value: unknown): Trial | null {
  if (
    !record(value) ||
    typeof value.sequence !== 'number' ||
    !Number.isSafeInteger(value.sequence) ||
    value.sequence < 1 ||
    !member(['passed', 'failed'] as const, value.screen) ||
    !member(['received', 'missing', 'invalid'] as const, value.measurementStatus)
  ) {
    return null;
  }
  const diagnostic =
    value.screenReason === undefined && value.screenStep === undefined
      ? undefined
      : parseScreenDiagnostic(value.screenReason, value.screenStep);
  if (
    diagnostic === null ||
    (diagnostic && (diagnostic.reason === 'passed') !== (value.screen === 'passed'))
  ) {
    return null;
  }
  const common = {
    sequence: value.sequence,
    screen: value.screen,
    ...(diagnostic && { screenReason: diagnostic.reason, screenStep: diagnostic.step }),
  };
  if (value.measurementStatus === 'received') {
    const measurement = parseMeasurement(value.measurement);
    return measurement ? { ...common, measurementStatus: 'received', measurement } : null;
  }
  return value.measurement === null
    ? { ...common, measurementStatus: value.measurementStatus, measurement: null }
    : null;
}

function assertScenario(value: Scenario): void {
  if (!member(scenarios, value)) {
    throw new Error('측정 시나리오를 확인하세요.');
  }
}

/** 최근접 순위 백분위수입니다. 빈 표본은 null로 반환합니다. */
export function nearestRank(values: number[], percentile: number): number | null {
  if (
    !values.length ||
    percentile <= 0 ||
    percentile > 1 ||
    values.some((n) => !Number.isFinite(n))
  ) {
    return null;
  }
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * percentile) - 1] ?? null;
}

/** 검증된 기록만 받으며 각 지표의 최초 시도와 다른 시도를 별도 집계합니다. 외부 입력은 parseTrial을 거칩니다. */
export function summarizeTrials(trials: Trial[], scenario: Scenario) {
  assertScenario(scenario);
  const stats = metricNames.flatMap((name) =>
    attempts.map((attempt) => {
      const values = trials.flatMap((trial) =>
        (trial.measurement?.timings ?? [])
          .filter(
            (timing) =>
              timing.name === name &&
              timing.attempt === attempt &&
              trial.screen === 'passed' &&
              trial.measurementStatus === 'received' &&
              (attempt !== 'initial' ||
                !trial.measurement?.statuses.some((status) => status.attempt === 'initial')),
          )
          .map((timing) => timing.durationMs),
      );
      return {
        name,
        attempt,
        count: values.length,
        mean: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
        min: values.length ? Math.min(...values) : null,
        max: values.length ? Math.max(...values) : null,
        p50: nearestRank(values, 0.5),
        p75: nearestRank(values, 0.75),
        p95: nearestRank(values, 0.95),
        p95ReferenceOnly: values.length < 30,
      };
    }),
  );
  const failed = trials.filter((trial) => trial.screen === 'failed').length;
  const readyName = scenario.startsWith('home-') ? 'home.ready.duration' : 'login.ready.duration';
  const requiredMetrics = ['webview.start_delay', readyName];
  const missingByMetric = requiredMetrics.map((name) => ({
    name,
    missing: trials.filter(
      (trial) =>
        !trial.measurement?.timings.some(
          (timing) => timing.name === name && timing.attempt === 'initial',
        ),
    ).length,
  }));
  const statusEvents = stages
    .flatMap((stage) =>
      outcomes.flatMap((outcome) =>
        attempts.map((attempt) => ({
          stage,
          outcome,
          attempt,
          count: trials.filter((trial) =>
            trial.measurement?.statuses.some(
              (status) =>
                status.stage === stage && status.outcome === outcome && status.attempt === attempt,
            ),
          ).length,
        })),
      ),
    )
    .filter((status) => status.count > 0);
  return {
    attempted: trials.length,
    screenFailed: failed,
    failureRate: trials.length ? failed / trials.length : null,
    received: trials.filter((trial) => trial.measurementStatus === 'received').length,
    missing: trials.filter((trial) => trial.measurementStatus === 'missing').length,
    invalid: trials.filter((trial) => trial.measurementStatus === 'invalid').length,
    screenDiagnostics: trials
      .filter((trial) => trial.screen === 'failed')
      .map((trial) => ({
        sequence: trial.sequence,
        reason: trial.screenReason ?? 'unknown',
        step: trial.screenStep ?? 'unknown',
      })),
    missingByMetric,
    statusEvents,
    stats,
  };
}

/** 화면 실패나 누락·중단을 관측하면 결과 보존 후 반복을 멈춥니다. */
export function shouldStopTrials(trial: Trial, scenario: Scenario): boolean {
  assertScenario(scenario);
  if (trial.screen !== 'passed' || trial.measurementStatus !== 'received' || !trial.measurement) {
    return true;
  }
  if (
    trial.measurement.statuses.some(
      (status) =>
        status.attempt === 'initial' ||
        ['cancelled', 'excluded', 'interrupted', 'timeout', 'clock_missing'].includes(
          status.outcome,
        ),
    )
  ) {
    return true;
  }
  const ready = scenario.startsWith('home-') ? 'home.ready.duration' : 'login.ready.duration';
  return (
    !trial.measurement.timings.some(
      (timing) => timing.name === 'webview.start_delay' && timing.attempt === 'initial',
    ) ||
    !trial.measurement.timings.some(
      (timing) => timing.name === ready && timing.attempt === 'initial',
    )
  );
}
