/** 문서별 최초 실행 신호의 유효성, 전송 순서와 종료를 관리합니다. */
import type { ScreenReadyInput, StartupIssueInput } from '@yapp-plus/app-bridge';
import { reportScreenReady, reportStartupIssue } from '@yapp-plus/app-bridge/web';
import { observeStartupDocument } from './observe-startup-document';

type Issue = Omit<StartupIssueInput, 'documentId'>;

/** 현재 화면 후보와 인증·콘텐츠 실패 상태를 담습니다. */
export type ScreenReadyCandidate = {
  screen: ScreenReadyInput['screen'] | null;
  issueStage: Issue['stage'];
  authFailed: boolean;
  contentFailed: boolean;
  outcome?: 'cancelled' | 'excluded';
};

const noop = () => {};

function afterTwoFrames(ready: () => void) {
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(ready);
  });

  return () => cancelAnimationFrame(frame);
}

/** 브리지 입력과 렌더링 조건이 바뀔 때마다 아직 보낼 수 있는 신호를 판정합니다. */
export function createScreenReadyTracker() {
  let documentId: string | null = null;
  let foreground = false;
  let closed = false;
  let candidate: ScreenReadyCandidate | undefined;
  let pushOpened = false;
  let terminalIssue: Issue | undefined;
  let cancelFrame: (() => void) | undefined;
  let stopDocument = noop;
  const failures = new Map<Issue['stage'], Promise<boolean> | null>();

  function close() {
    closed = true;
    cancelFrame?.();
    stopDocument();
  }

  function updateSignal() {
    cancelFrame?.();
    cancelFrame = undefined;

    if (closed || !documentId || !foreground || !candidate) {
      return;
    }

    const id = documentId;
    const pendingFailures: Promise<boolean>[] = [];

    for (const [stage, sent] of failures) {
      const delivery = sent ?? reportStartupIssue({ documentId: id, stage, outcome: 'failure' });
      failures.set(stage, delivery);
      pendingFailures.push(delivery);
    }
    const end =
      terminalIssue ??
      (pushOpened && { stage: candidate.issueStage, outcome: 'excluded' as const });

    if (end) {
      close();
      void reportStartupIssue({ documentId: id, ...end });

      return;
    }
    const screen = candidate.screen;

    if (!screen) {
      return;
    }

    let cancelled = false;
    const sendReady = async () => {
      const delivered = await Promise.all(pendingFailures);

      if (cancelled || closed || delivered.includes(false)) {
        return;
      }
      close();
      await reportScreenReady({ documentId: id, screen });
    };
    const cancel = afterTwoFrames(() => void sendReady());
    cancelFrame = () => {
      cancelled = true;
      cancel();
    };
  }

  stopDocument = observeStartupDocument(({ id, foreground: active, pendingPush }) => {
    if (documentId !== null && documentId !== id) {
      close();

      return;
    }
    const newlyExcluded = pendingPush && !pushOpened;
    pushOpened ||= pendingPush;

    if (documentId !== id || foreground !== active || newlyExcluded) {
      if (foreground && !active) {
        // 비활성 중 Native가 신호를 거절해도 RPC는 응답할 수 있습니다.
        for (const stage of failures.keys()) {
          failures.set(stage, null);
        }
      }
      documentId = id;
      foreground = active;
      updateSignal();
    }
  }, close);

  if (closed) {
    stopDocument();
  }

  return {
    update(next: ScreenReadyCandidate) {
      candidate = next;

      if (next.authFailed && !failures.has('auth')) {
        failures.set('auth', null);
      }

      if (next.contentFailed && !failures.has('home')) {
        failures.set('home', null);
      }

      if (next.outcome && !terminalIssue) {
        terminalIssue = { stage: next.issueStage, outcome: next.outcome };
      }
      updateSignal();
    },
    close,
  };
}
