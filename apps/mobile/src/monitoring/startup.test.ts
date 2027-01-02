/** 모의 시계와 문서 세대로 최초 실행 상태 전이를 검증합니다. */
import { afterEach, expect, it, vi } from 'vitest';
import { createStartupTracker, type StartupStatusLog, type StartupTiming } from './startup';

const url = 'https://example.test/';
const timeOrigin = 1_700_000_000_000;

function setup(runtimeStart: number | null = 100, currentTime = 650) {
  vi.useFakeTimers();
  let time = currentTime;
  const reportTiming = vi.fn<(timing: StartupTiming) => void>();
  const logStartupStatus = vi.fn<(entry: StartupStatusLog) => void>();
  const publishDocument = vi.fn<(id: string | null) => void>();
  const onStartupObservationEnd = vi.fn<() => void>();
  const onInitialDisplayReady = vi.fn<() => void>();
  const tracker = createStartupTracker({
    runtimeStart: runtimeStart ?? undefined,
    timeOrigin,
    now: () => time,
    reportTiming,
    logStartupStatus,
    publishDocument,
    onStartupObservationEnd,
    onInitialDisplayReady,
  });
  tracker.observeStart();
  const load = (reload = false) => {
    tracker.startDocument(url, reload);
    const id = tracker.getPendingDocument();
    if (!id) {
      throw new Error('문서가 로드되지 않았습니다.');
    }
    return id;
  };
  return {
    tracker,
    reportTiming,
    logStartupStatus,
    publishDocument,
    onStartupObservationEnd,
    onInitialDisplayReady,
    load,
    setTime: (value: number) => {
      time = value;
    },
  };
}

afterEach(() => vi.useRealTimers());

it('리다이렉트 후 현재 문서만 공개하고 최초 시작과 홈 준비를 한 번씩 측정합니다', () => {
  const {
    load,
    tracker,
    publishDocument,
    reportTiming,
    logStartupStatus,
    setTime,
    onStartupObservationEnd,
    onInitialDisplayReady,
  } = setup();
  const previous = load();
  const current = load();
  tracker.completeDocument(previous);
  expect(publishDocument).not.toHaveBeenCalledWith(previous);
  tracker.completeDocument(current);
  tracker.completeDocument(current);
  expect(publishDocument.mock.calls.filter(([id]) => id === current)).toHaveLength(1);
  tracker.reportIssue({ documentId: previous, stage: 'home', outcome: 'failure' }, true);
  tracker.reportIssue({ documentId: current, stage: 'home', outcome: 'failure' }, false);
  tracker.reportReady({ documentId: previous, screen: 'home' }, true);
  expect(onInitialDisplayReady).not.toHaveBeenCalled();
  expect(logStartupStatus).not.toHaveBeenCalled();
  setTime(2000);
  tracker.reportReady({ documentId: current, screen: 'home' }, true);
  tracker.reportReady({ documentId: current, screen: 'login' }, true);
  tracker.startDocument(url, true);
  expect(onInitialDisplayReady).toHaveBeenCalledOnce();
  expect(onStartupObservationEnd).toHaveBeenCalledOnce();
  expect(reportTiming.mock.calls.flat()).toEqual([
    {
      name: 'webview.start_delay',
      startSeconds: 1700000000.1,
      endSeconds: 1700000000.65,
      attempt: 'initial',
    },
    {
      name: 'home.ready.duration',
      startSeconds: 1700000000.1,
      endSeconds: 1700000002,
      attempt: 'initial',
    },
  ]);
});

it.each(['document', 'home', 'reload'])('%s 복구 완료를 최초 TTFD와 구분합니다', (scenario) => {
  const { tracker, load, reportTiming, logStartupStatus, onInitialDisplayReady } = setup(0);
  let documentId = load();
  if (scenario === 'document') {
    tracker.failDocument(url);
    tracker.completeDocument(documentId);
    documentId = load();
  }
  tracker.completeDocument(documentId);
  if (scenario === 'home') {
    tracker.reportIssue({ stage: 'home', outcome: 'failure', documentId }, true);
    tracker.reportIssue({ stage: 'home', outcome: 'failure', documentId }, true);
  }
  if (scenario === 'reload') {
    const previous = documentId;
    documentId = load(true);
    tracker.reportReady({ screen: 'home', documentId: previous }, true);
    tracker.completeDocument(documentId);
  }
  tracker.reportReady({ screen: 'home', documentId }, true);
  expect(reportTiming).toHaveBeenCalledTimes(2);
  expect(reportTiming).toHaveBeenLastCalledWith(
    expect.objectContaining({
      name: 'home.ready.duration',
      attempt: scenario === 'reload' ? 'reload' : 'retry',
    }),
  );
  expect(logStartupStatus).toHaveBeenCalledTimes(scenario === 'reload' ? 0 : 1);
  expect(onInitialDisplayReady).not.toHaveBeenCalled();
});

it.each([null, Number.NaN, -1, 700, 650])(
  '시계 값 %s에서 유효하지 않은 기간을 기록하지 않습니다',
  (start) => {
    const { tracker, load, reportTiming } = setup(start);
    const documentId = load();
    tracker.completeDocument(documentId);
    tracker.reportReady({ screen: 'login', documentId }, true);
    expect(reportTiming).not.toHaveBeenCalled();
  },
);

it('실제 백그라운드로 전환되면 중단하고 복귀해도 다시 측정하지 않습니다', () => {
  const { tracker, load, logStartupStatus, reportTiming, onInitialDisplayReady } = setup();
  const documentId = load();
  tracker.completeDocument(documentId);
  tracker.onAppState('inactive');
  tracker.reportReady({ screen: 'login', documentId }, false);
  expect(reportTiming).toHaveBeenCalledTimes(1);
  tracker.onAppState('background');
  tracker.onAppState('active');
  tracker.reportReady({ screen: 'login', documentId }, true);
  expect(reportTiming).toHaveBeenCalledTimes(1);
  expect(logStartupStatus).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ outcome: 'interrupted' }),
  );
  expect(onInitialDisplayReady).not.toHaveBeenCalled();
});

it.each([true, false])(
  '타이머 실행 여부(%s)와 무관하게 30초 경계의 신호를 거절합니다',
  (runTimer) => {
    const {
      tracker,
      load,
      setTime,
      reportTiming,
      logStartupStatus,
      onStartupObservationEnd,
      onInitialDisplayReady,
    } = setup();
    const documentId = load();
    tracker.completeDocument(documentId);
    setTime(30100);
    if (runTimer) {
      vi.runAllTimers();
    }
    tracker.reportReady({ screen: 'login', documentId }, true);
    expect(reportTiming).toHaveBeenCalledTimes(1);
    expect(logStartupStatus).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ outcome: 'timeout' }),
    );
    expect(onStartupObservationEnd).toHaveBeenCalledOnce();
    expect(onInitialDisplayReady).not.toHaveBeenCalled();
  },
);

it('iOS에서는 네이티브 진행률과 로딩 완료를 현재 문서에서 모두 받아야 공개한다', () => {
  const { load, tracker, publishDocument } = setup();
  const replaced = load();
  expect(tracker.observeIOSDocumentLoad('progress-complete')).toBeUndefined();
  const current = load();
  expect(tracker.observeIOSDocumentLoad('finished')).toBeUndefined();
  expect(publishDocument).not.toHaveBeenCalledWith(current);
  expect(tracker.observeIOSDocumentLoad('progress-complete')).toBe(current);
  tracker.completeDocument(replaced);
  tracker.completeDocument(current);
  expect(publishDocument).toHaveBeenLastCalledWith(current);
  expect(tracker.observeIOSDocumentLoad('finished')).toBeUndefined();
});
