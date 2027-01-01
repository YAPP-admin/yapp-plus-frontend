/** 실행 기록의 신뢰 경계와 유효 표본 집계를 검증합니다. */
import { describe, expect, it } from 'vitest';
import {
  nearestRank,
  parseMeasurement,
  parseScreenDiagnostic,
  parseTrial,
  shouldStopTrials,
  summarizeTrials,
  type Trial,
} from './results';

describe('계측 파일', () => {
  it('허용된 값만 보존하고 추가된 민감 필드를 제거한다', () => {
    expect(
      parseMeasurement({
        version: 1,
        user: 'secret',
        timings: [
          { name: 'login.ready.duration', durationMs: 123, attempt: 'initial', token: 'secret' },
        ],
        statuses: [{ stage: 'auth', outcome: 'failure', attempt: 'initial', response: 'secret' }],
      }),
    ).toEqual({
      version: 1,
      timings: [{ name: 'login.ready.duration', durationMs: 123, attempt: 'initial' }],
      statuses: [{ stage: 'auth', outcome: 'failure', attempt: 'initial' }],
    });
  });

  it.each([0, -1, NaN, Infinity, '12'])('유효하지 않은 시간 %s를 거부한다', (durationMs) => {
    expect(
      parseMeasurement({
        version: 1,
        timings: [{ name: 'home.ready.duration', durationMs, attempt: 'initial' }],
        statuses: [],
      }),
    ).toBeNull();
  });

  it('알 수 없는 버전과 지표·시도·결과를 거부한다', () => {
    expect(parseMeasurement({ version: 2, timings: [], statuses: [] })).toBeNull();
    expect(
      parseMeasurement({
        version: 1,
        timings: [{ name: 'unknown', durationMs: 1, attempt: 'initial' }],
        statuses: [],
      }),
    ).toBeNull();
    expect(
      parseMeasurement({
        version: 1,
        timings: [
          { name: 'webview.start_delay', durationMs: 1, attempt: 'initial' },
          { name: 'webview.start_delay', durationMs: 2, attempt: 'initial' },
        ],
        statuses: [],
      }),
    ).toBeNull();
    expect(
      parseMeasurement({
        version: 1,
        timings: [],
        statuses: [{ stage: 'auth', outcome: 'unknown', attempt: 'retry' }],
      }),
    ).toBeNull();
  });
});

describe('실행 기록 경계', () => {
  it('허용된 필드만 보존하고 진단 값도 검증한다', () => {
    const result = parseTrial({
      sequence: 1,
      screen: 'passed',
      measurementStatus: 'received',
      screenReason: 'passed',
      screenStep: 'home_ready',
      secret: 'private',
      measurement: {
        version: 1,
        timings: [
          { name: 'home.ready.duration', durationMs: 80, attempt: 'initial', token: 'private' },
        ],
        statuses: [],
      },
    });
    expect(result).toEqual({
      sequence: 1,
      screen: 'passed',
      measurementStatus: 'received',
      screenReason: 'passed',
      screenStep: 'home_ready',
      measurement: {
        version: 1,
        timings: [{ name: 'home.ready.duration', durationMs: 80, attempt: 'initial' }],
        statuses: [],
      },
    });
    expect(JSON.stringify(result)).not.toContain('private');
    expect(parseScreenDiagnostic('failed', 'home_ready')).toEqual({
      reason: 'failed',
      step: 'home_ready',
    });
    expect(parseScreenDiagnostic('private', 'home_ready')).toBeNull();
    expect(
      parseTrial({
        sequence: 1,
        screen: 'failed',
        measurementStatus: 'missing',
        measurement: null,
        screenReason: 'private',
        screenStep: 'home_ready',
      }),
    ).toBeNull();
  });

  it('계측 상태와 값이 불일치하거나 필수 값이 잘못되면 거부한다', () => {
    const result = {
      sequence: 1,
      screen: 'passed',
      measurementStatus: 'received',
      measurement: { version: 1, timings: [], statuses: [] },
    };
    expect(parseTrial({ ...result, measurement: null })).toBeNull();
    expect(parseTrial({ ...result, measurementStatus: 'missing' })).toBeNull();
    expect(parseTrial({ ...result, measurementStatus: 'invalid' })).toBeNull();
    expect(parseTrial({ ...result, sequence: 0 })).toBeNull();
    expect(parseTrial({ ...result, screen: 'unknown' })).toBeNull();
    expect(parseTrial({ ...result, screenReason: 'failed' })).toBeNull();
    expect(parseTrial({ ...result, screenReason: 'failed', screenStep: 'home_ready' })).toBeNull();
    expect(
      parseTrial({ ...result, screen: 'failed', screenReason: 'passed', screenStep: 'home_ready' }),
    ).toBeNull();
    expect(parseTrial({ ...result, measurementStatus: 'missing', measurement: null })).toEqual({
      sequence: 1,
      screen: 'passed',
      measurementStatus: 'missing',
      measurement: null,
    });
  });

  it('시나리오 누락이나 미지원 값은 로그인으로 추정하지 않는다', () => {
    expect(() => {
      Reflect.apply(summarizeTrials, null, [[], undefined]);
    }).toThrow('시나리오');
    expect(() => {
      Reflect.apply(summarizeTrials, null, [[], 'unknown']);
    }).toThrow('시나리오');
  });
});

describe('집계', () => {
  it('표본이 없으면 비우고 nearest-rank 순위를 계산한다', () => {
    expect(nearestRank([], 0.5)).toBeNull();
    expect(nearestRank([5, 1, 4, 2, 3], 0.5)).toBe(3);
    expect(nearestRank([5, 1, 4, 2, 3], 0.75)).toBe(4);
    expect(nearestRank([5, 1, 4, 2, 3], 0.95)).toBe(5);
    expect(nearestRank([NaN], 0.5)).toBeNull();
  });

  it('실패한 화면의 원본은 보존하고 모든 지표의 정상 표본에서 제외한다', () => {
    const trials: Trial[] = [
      {
        sequence: 1,
        screen: 'passed',
        measurementStatus: 'received',
        measurement: {
          version: 1,
          statuses: [],
          timings: [
            { name: 'login.ready.duration', attempt: 'initial', durationMs: 100 },
            { name: 'webview.start_delay', attempt: 'initial', durationMs: 25 },
          ],
        },
      },
      {
        sequence: 2,
        screen: 'failed',
        measurementStatus: 'received',
        measurement: {
          version: 1,
          statuses: [],
          timings: [
            { name: 'login.ready.duration', attempt: 'initial', durationMs: 200 },
            { name: 'webview.start_delay', attempt: 'initial', durationMs: 50 },
          ],
        },
      },
      {
        sequence: 3,
        screen: 'passed',
        measurementStatus: 'received',
        measurement: {
          version: 1,
          statuses: [],
          timings: [{ name: 'login.ready.duration', attempt: 'retry', durationMs: 300 }],
        },
      },
      { sequence: 4, screen: 'failed', measurementStatus: 'missing', measurement: null },
    ];
    const result = summarizeTrials(trials, 'login-ready');
    expect(result).toMatchObject({
      attempted: 4,
      screenFailed: 2,
      failureRate: 0.5,
      received: 3,
      missing: 1,
      invalid: 0,
    });
    expect(
      result.stats.find(
        (entry) => entry.name === 'login.ready.duration' && entry.attempt === 'initial',
      ),
    ).toMatchObject({ count: 1, p50: 100, p95ReferenceOnly: true });
    expect(
      result.stats.find(
        (entry) => entry.name === 'login.ready.duration' && entry.attempt === 'retry',
      ),
    ).toMatchObject({ count: 1, p50: 300 });
    expect(
      result.stats.find(
        (entry) => entry.name === 'webview.start_delay' && entry.attempt === 'initial',
      ),
    ).toMatchObject({ count: 1, p50: 25 });
    expect(trials[1]?.measurement?.timings).toContainEqual({
      name: 'webview.start_delay',
      attempt: 'initial',
      durationMs: 50,
    });
    expect(result.missingByMetric).toEqual([
      { name: 'webview.start_delay', missing: 2 },
      { name: 'login.ready.duration', missing: 2 },
    ]);
  });

  it('같은 시도의 중복 상태는 원본에 남기고 집계에서는 한 번만 센다', () => {
    const duplicate = { stage: 'home', outcome: 'timeout', attempt: 'initial' } as const;
    const trials: Trial[] = [
      {
        sequence: 1,
        screen: 'failed',
        measurementStatus: 'received',
        measurement: { version: 1, timings: [], statuses: [duplicate, duplicate] },
      },
      {
        sequence: 2,
        screen: 'failed',
        measurementStatus: 'received',
        measurement: { version: 1, timings: [], statuses: [duplicate] },
      },
    ];
    expect(summarizeTrials(trials, 'home-ready').statusEvents).toEqual([
      { ...duplicate, count: 2 },
    ]);
    expect(trials[0]?.measurement?.statuses).toHaveLength(2);
  });

  it('화면 실패·결측·관찰 중단·필수 지표 결측은 보존한 뒤 반복을 멈춘다', () => {
    const trial: Trial = {
      sequence: 1,
      screen: 'passed',
      measurementStatus: 'received',
      measurement: {
        version: 1,
        statuses: [],
        timings: [
          { name: 'webview.start_delay', durationMs: 30, attempt: 'initial' },
          { name: 'login.ready.duration', durationMs: 100, attempt: 'initial' },
        ],
      },
    };
    expect(shouldStopTrials(trial, 'login-ready')).toBe(false);
    expect(shouldStopTrials({ ...trial, screen: 'failed' }, 'login-ready')).toBe(true);
    expect(
      shouldStopTrials(
        { ...trial, measurementStatus: 'missing', measurement: null },
        'login-ready',
      ),
    ).toBe(true);
    const webview = { name: 'webview.start_delay', durationMs: 30, attempt: 'initial' } as const;
    const retryReady = { name: 'login.ready.duration', durationMs: 100, attempt: 'retry' } as const;
    const recovered: Trial = {
      ...trial,
      measurement: {
        version: 1,
        timings: [webview, retryReady],
        statuses: [{ stage: 'auth', outcome: 'failure', attempt: 'initial' }],
      },
    };
    expect(shouldStopTrials(recovered, 'login-ready')).toBe(true);
    expect(
      summarizeTrials([recovered], 'login-ready').stats.find(
        (entry) => entry.name === 'webview.start_delay' && entry.attempt === 'initial',
      )?.count,
    ).toBe(0);
    expect(recovered.measurement?.timings).toContainEqual(webview);
    expect(
      shouldStopTrials(
        { ...recovered, measurement: { version: 1, timings: [webview, retryReady], statuses: [] } },
        'login-ready',
      ),
    ).toBe(true);
    expect(
      shouldStopTrials(
        {
          ...trial,
          measurement: {
            version: 1,
            timings: trial.measurement?.timings ?? [],
            statuses: [{ stage: 'auth', outcome: 'failure', attempt: 'initial' }],
          },
        },
        'login-ready',
      ),
    ).toBe(true);
    expect(
      shouldStopTrials(
        { ...trial, measurement: { version: 1, timings: [], statuses: [] } },
        'login-ready',
      ),
    ).toBe(true);
    expect(
      shouldStopTrials(
        {
          ...trial,
          measurement: {
            version: 1,
            timings: trial.measurement?.timings ?? [],
            statuses: [{ stage: 'login', outcome: 'interrupted', attempt: 'initial' }],
          },
        },
        'login-ready',
      ),
    ).toBe(true);
  });

  it('시나리오별 누락과 상태 사유를 시도 구분과 함께 기록한다', () => {
    const trials: Trial[] = [
      {
        sequence: 1,
        screen: 'failed',
        measurementStatus: 'received',
        measurement: {
          version: 1,
          timings: [{ name: 'webview.start_delay', durationMs: 40, attempt: 'initial' }],
          statuses: [{ stage: 'home', outcome: 'timeout', attempt: 'retry' }],
        },
      },
    ];
    expect(summarizeTrials(trials, 'home-relaunch')).toMatchObject({
      missingByMetric: [
        { name: 'webview.start_delay', missing: 0 },
        { name: 'home.ready.duration', missing: 1 },
      ],
      statusEvents: [{ stage: 'home', outcome: 'timeout', attempt: 'retry', count: 1 }],
    });
  });
});
