/** WebView의 네이티브 세션 복원 시간을 기존 웹 Sentry에 기록합니다. */
import { getClient, startInactiveSpan } from '@sentry/react';

/** 문서에서 실제로 실행한 세션 복원 호출을 구분합니다. */
export type StartupAuthAttempt = 'initial' | 'retry';

/** 세션 복원 RPC의 결과 분류이며 화면 준비 판정과 별개입니다. */
export type StartupAuthOutcome = 'success' | 'failure' | 'cancelled' | 'unsupported';

/** 같은 웹 시계에서 얻은 시작·종료 시각과 고정된 분류값으로 span을 전송합니다. */
export function recordStartupAuthTiming(
  startMs: number,
  endMs: number,
  attempt: StartupAuthAttempt,
  outcome: StartupAuthOutcome,
) {
  const originMs = performance.timeOrigin;

  if (
    !Number.isFinite(originMs) ||
    originMs <= 0 ||
    !Number.isFinite(startMs) ||
    startMs < 0 ||
    !Number.isFinite(endMs) ||
    endMs <= startMs
  ) {
    return;
  }

  try {
    if (!getClient()) {
      return;
    }
    startInactiveSpan({
      name: 'bridge.auth.duration',
      op: 'bridge.rpc',
      parentSpan: null,
      startTime: (originMs + startMs) / 1000,
      attributes: {
        'startup.stage': 'auth',
        'startup.attempt': attempt,
        'startup.outcome': outcome,
      },
    }).end((originMs + endMs) / 1000);
  } catch {
    // Sentry 장애가 인증 결과나 예외를 바꾸지 않게 합니다.
  }
}
