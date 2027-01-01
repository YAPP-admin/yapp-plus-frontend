/** 개발 진단의 활성 경계와 최초 실행 결과의 저장·오류 격리를 검증합니다. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createStartupTracker } from './startup';

const mocks = vi.hoisted(() => ({
  variant: 'dev',
  write: vi.fn<(data: string) => void>(),
  construct: vi.fn<(...args: unknown[]) => void>(),
}));

vi.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        get appVariant() {
          return mocks.variant;
        },
      },
    },
  },
}));
vi.mock('expo-file-system', () => ({
  File: class {
    constructor(...args: unknown[]) {
      mocks.construct(...args);
    }
    write(data: string) {
      mocks.write(data);
    }
  },
  Paths: { cache: 'cache' },
}));

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.variant = 'dev';
  vi.stubGlobal('__DEV__', true);
  vi.stubEnv('EXPO_PUBLIC_PERF_TEST', 'true');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  { development: false, variant: 'dev', option: 'true' },
  { development: true, variant: 'production', option: 'true' },
  { development: true, variant: 'dev', option: 'false' },
  { development: true, variant: 'dev', option: undefined },
])('활성 조건이 맞지 않으면 파일을 만들지 않습니다 %#', async (input) => {
  vi.stubGlobal('__DEV__', input.development);
  mocks.variant = input.variant;
  vi.stubEnv('EXPO_PUBLIC_PERF_TEST', input.option);
  const { localStartupRecorder, isLocalPerformanceEnabled } = await import('./local-startup');
  expect(isLocalPerformanceEnabled).toBe(false);
  localStartupRecorder.recordTiming({
    name: 'login.ready.duration',
    startSeconds: 1,
    endSeconds: 2,
    attempt: 'initial',
  });
  localStartupRecorder.finish();
  await vi.runAllTimersAsync();
  expect(mocks.construct).not.toHaveBeenCalled();
  expect(mocks.write).not.toHaveBeenCalled();
});

it('기존 관찰 종료 후 구간과 상태만 한 번 기록합니다', async () => {
  const { localStartupRecorder, isLocalPerformanceEnabled } = await import('./local-startup');
  expect(isLocalPerformanceEnabled).toBe(true);
  let now = 650;
  const tracker = createStartupTracker({
    runtimeStart: 100,
    timeOrigin: 1_700_000_000_000,
    now: () => now,
    publishDocument: vi.fn<(id: string | null) => void>(),
    reportTiming: (timing) => localStartupRecorder.recordTiming(timing),
    logStartupStatus: (status) => localStartupRecorder.recordStatus(status),
    onInitialDisplayReady: vi.fn<() => void>(),
    onStartupObservationEnd: () => localStartupRecorder.finish(),
  });
  tracker.observeStart();
  tracker.startDocument('https://example.invalid/private', false);
  const documentId = tracker.getPendingDocument();
  expect(documentId).toBeDefined();
  if (!documentId) {
    throw new Error('문서가 준비되지 않았습니다.');
  }
  tracker.completeDocument(documentId);
  now = 1000;
  tracker.reportReady({ documentId, screen: 'login' }, true);
  expect(mocks.write).not.toHaveBeenCalled();
  localStartupRecorder.finish();
  await vi.runAllTimersAsync();
  expect(mocks.construct).toHaveBeenCalledExactlyOnceWith('cache', 'yapp-startup-measurement.json');
  expect(mocks.write).toHaveBeenCalledOnce();
  const parsed: unknown = JSON.parse(mocks.write.mock.calls[0]?.[0] ?? 'null');
  expect(parsed).toEqual({
    version: 1,
    timings: [
      {
        name: 'webview.start_delay',
        durationMs: expect.closeTo(550, 2) as unknown,
        attempt: 'initial',
      },
      {
        name: 'login.ready.duration',
        durationMs: expect.closeTo(900, 2) as unknown,
        attempt: 'initial',
      },
    ],
    statuses: [],
  });
  expect(JSON.stringify(parsed)).not.toContain('example.invalid');
});

it('실패와 시계 누락을 보존하고 유효하지 않은 시간은 제외합니다', async () => {
  const { localStartupRecorder } = await import('./local-startup');
  localStartupRecorder.recordStatus({
    stage: 'document',
    outcome: 'clock_missing',
    attempt: 'initial',
  });
  localStartupRecorder.recordStatus({ stage: 'home', outcome: 'timeout', attempt: 'retry' });
  localStartupRecorder.recordTiming({
    name: 'home.ready.duration',
    startSeconds: 3,
    endSeconds: 2,
    attempt: 'retry',
  });
  localStartupRecorder.finish();
  await vi.runAllTimersAsync();
  expect(JSON.parse(mocks.write.mock.calls[0]?.[0] ?? 'null')).toEqual({
    version: 1,
    timings: [],
    statuses: [
      { stage: 'document', outcome: 'clock_missing', attempt: 'initial' },
      { stage: 'home', outcome: 'timeout', attempt: 'retry' },
    ],
  });
});

it('예약과 저장 오류가 최초 실행에 전파되지 않습니다', async () => {
  const { createLocalStartupRecorder } = await import('./local-startup');
  const schedulerFailure = createLocalStartupRecorder({
    enabled: true,
    defer: () => {
      throw new Error('예약 오류');
    },
    write: vi.fn<() => void>(),
  });
  expect(() => schedulerFailure.finish()).not.toThrow();
  const writerFailure = createLocalStartupRecorder({
    enabled: true,
    defer: (task) => task(),
    write: () => {
      throw new Error('저장 오류');
    },
  });
  expect(() => writerFailure.finish()).not.toThrow();
  const asyncFailure = createLocalStartupRecorder({
    enabled: true,
    defer: (task) => task(),
    write: () => Promise.reject(new Error('비동기 저장 오류')),
  });
  expect(() => asyncFailure.finish()).not.toThrow();
  await Promise.resolve();
});
