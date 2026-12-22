/** RN 실행 안에서 WebView 문서 세대와 준비 판정을 관리합니다. SDK와 화면에는 의존하지 않습니다. */
import type { AppBridgeState, ScreenReadyInput, StartupIssueInput } from '@yapp-plus/app-bridge';

export const STARTUP_LIMIT_MS = 30_000;

type Attempt = 'initial' | 'retry' | 'reload';
type Stage = 'document' | StartupIssueInput['stage'];
type StartupStatusReason =
  | 'failure'
  | 'cancelled'
  | 'excluded'
  | 'interrupted'
  | 'timeout'
  | 'clock_missing';
type DocumentState =
  | { phase: 'waiting' }
  | { phase: 'loading'; id: string; url: string; progressComplete: boolean; loadFinished: boolean }
  | { phase: 'ready-pending'; id: string }
  | { phase: 'ended' };
type TimingName = 'webview.start_delay' | 'home.ready.duration' | 'login.ready.duration';

/** 전송용 Unix 초와 기존 실행에서의 시도 구분입니다. */
export type StartupTiming = {
  name: TimingName;
  startSeconds: number;
  endSeconds: number;
  attempt: Attempt;
};

/** 시도 구분, 단계, 실패·중단 사유만 로그로 전달합니다. */
export type StartupStatusLog = { stage: Stage; outcome: StartupStatusReason; attempt: Attempt };

type Options = {
  now: () => number;
  runtimeStart: number | undefined;
  timeOrigin: number;
  publishDocument: (id: string | null) => void;
  reportTiming: (timing: StartupTiming) => void;
  logStartupStatus: (entry: StartupStatusLog) => void;
  onInitialDisplayReady: () => void;
  onStartupObservationEnd: () => void;
};

const isTime = (time: number | undefined): time is number =>
  time !== undefined && Number.isFinite(time) && time >= 0;

/** 최초 실행은 런타임당 하나이며 첫 시도가 성공했을 때만 표시 준비를 알립니다. */
export function createStartupTracker(options: Options) {
  const { runtimeStart, timeOrigin, now, publishDocument } = options;
  let document: DocumentState = { phase: 'waiting' };
  let attempt: Attempt = 'initial';
  let nextDocument = 0;
  let deadline: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stage: Stage = 'document';
  const failures = new Set<Stage>();
  const hasClock = isTime(runtimeStart) && Number.isFinite(timeOrigin) && timeOrigin > 0;

  function logStartupStatus(outcome: StartupStatusReason) {
    options.logStartupStatus({ outcome, stage, attempt });
  }

  function setDocument(next: DocumentState) {
    document = next;
    publishDocument(next.phase === 'ready-pending' ? next.id : null);
  }

  function recordStartupTiming(name: TimingName, end: number) {
    if (hasClock && end > runtimeStart && isTime(end)) {
      options.reportTiming({
        name,
        startSeconds: (timeOrigin + runtimeStart) / 1000,
        endSeconds: (timeOrigin + end) / 1000,
        attempt,
      });
    }
  }

  function endStartupObservation(reportResult: () => void) {
    clearTimeout(timer);
    setDocument({ phase: 'ended' });
    try {
      reportResult();
    } finally {
      options.onStartupObservationEnd();
    }
  }

  function checkDeadline(at: number): boolean {
    if (document.phase === 'ended') {
      return false;
    }
    if (deadline !== undefined && at >= deadline) {
      endStartupObservation(() => logStartupStatus('timeout'));
      return false;
    }
    return true;
  }

  function canAcceptSignal(id: string, active: boolean, at: number): boolean {
    return checkDeadline(at) && document.phase === 'ready-pending' && document.id === id && active;
  }

  function markFailure() {
    if (!failures.has(stage)) {
      failures.add(stage);
      logStartupStatus('failure');
    }
    attempt = 'retry';
  }

  return {
    observeStart() {
      if (deadline !== undefined || document.phase === 'ended') {
        return;
      }
      const at = now();
      deadline = (isTime(runtimeStart) ? runtimeStart : at) + STARTUP_LIMIT_MS;
      if (!hasClock) {
        logStartupStatus('clock_missing');
      }
      if (checkDeadline(at)) {
        timer = setTimeout(() => checkDeadline(now()), Math.ceil(deadline - at));
      }
    },
    startDocument(url: string, reload: boolean) {
      const at = now();
      if (!checkDeadline(at)) {
        return;
      }
      if (
        attempt === 'initial' &&
        nextDocument > 0 &&
        (reload || document.phase === 'ready-pending' || document.phase === 'waiting')
      ) {
        attempt = 'reload';
      }
      stage = 'document';
      setDocument({
        phase: 'loading',
        id: String(++nextDocument),
        url,
        progressComplete: false,
        loadFinished: false,
      });
      if (nextDocument === 1) {
        recordStartupTiming('webview.start_delay', at);
      }
    },
    getPendingDocument: () => (document.phase === 'loading' ? document.id : null),
    observeIOSDocumentLoad(event: 'progress-complete' | 'finished') {
      if (document.phase !== 'loading') {
        return undefined;
      }
      // Fabric는 History 이벤트와 실제 완료를 같은 navigationType으로 전달할 수 있습니다.
      // 네이티브 진행률 100%와 로딩 완료를 같은 문서 세대에서 모두 받아야 합니다.
      if (event === 'progress-complete') {
        document.progressComplete = true;
      } else {
        document.loadFinished = true;
      }
      return document.progressComplete && document.loadFinished ? document.id : undefined;
    },
    completeDocument(id: string) {
      if (checkDeadline(now()) && document.phase === 'loading' && document.id === id) {
        stage = 'auth';
        setDocument({ phase: 'ready-pending', id });
      }
    },
    detachDocument() {
      if (document.phase === 'loading' || document.phase === 'ready-pending') {
        setDocument({ phase: 'waiting' });
      }
    },
    failDocument(httpUrl?: string) {
      if (
        !checkDeadline(now()) ||
        (document.phase !== 'loading' && document.phase !== 'ready-pending')
      ) {
        return;
      }
      if (httpUrl !== undefined && (document.phase !== 'loading' || httpUrl !== document.url)) {
        return;
      }
      stage = 'document';
      setDocument({ phase: 'waiting' });
      markFailure();
    },
    markRetry() {
      if (document.phase !== 'ended') {
        attempt = 'retry';
      }
    },
    onAppState(state: AppBridgeState['appLifecycleState']) {
      if (state === 'background' && checkDeadline(now())) {
        endStartupObservation(() => logStartupStatus('interrupted'));
      }
    },
    reportIssue(input: StartupIssueInput, active: boolean) {
      if (!canAcceptSignal(input.documentId, active, now())) {
        return;
      }
      stage = input.stage;
      if (input.outcome === 'failure') {
        markFailure();
      } else {
        endStartupObservation(() => logStartupStatus(input.outcome));
      }
    },
    reportReady(input: ScreenReadyInput, active: boolean) {
      const at = now();
      if (!canAcceptSignal(input.documentId, active, at)) {
        return;
      }
      stage = input.screen;
      endStartupObservation(() => {
        recordStartupTiming(
          input.screen === 'home' ? 'home.ready.duration' : 'login.ready.duration',
          at,
        );
        if (attempt === 'initial') {
          options.onInitialDisplayReady();
        }
      });
    },
  };
}
