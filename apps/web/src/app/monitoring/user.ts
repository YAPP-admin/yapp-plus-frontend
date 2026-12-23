/** 확정한 인증 cache의 내부 회원 ID만 Sentry에 연결하며 인증 처리에는 개입하지 않습니다. */
import * as Sentry from '@sentry/react';
import { hashKey, type QueryClient } from '@tanstack/react-query';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { isAuthenticationRequiredResult, nativeSessionQueryKey } from '@/features/auth';

const setMonitoringUser = (id: number | null) => {
  try {
    const session = Sentry.getIsolationScope().getSession();
    Sentry.setUser(id === null ? null : { id: String(id) });

    // SDK 세션은 최초 회원 ID를 유지하므로 로그아웃·계정 전환 시 새 세션을 시작합니다.
    if (session?.did && session.did !== String(id)) {
      Sentry.startSession();
    }
  } catch {
    // 모니터링 실패가 인증 cache 반영과 로그인·로그아웃을 방해하지 않게 합니다.
  }
};

/** cache 갱신에 즉시 반응하며 일시 실패는 유지하고 로그아웃·탈퇴·구독 해제 시 식별값을 지웁니다. */
export function bindWebMonitoringUser(client: QueryClient) {
  const sync = () => {
    const result = client.getQueryData<AuthResult>(nativeSessionQueryKey);

    if (result?.status === 'SIGNED_IN') {
      setMonitoringUser(result.session.userId);
    } else if (result?.status === 'REVIEW_REQUIRED') {
      setMonitoringUser(result.userId);
    } else if (
      !result ||
      result.status === 'SIGNED_OUT' ||
      result.status === 'WITHDRAWN' ||
      result.status === 'SIGNUP_REQUIRED' ||
      isAuthenticationRequiredResult(result)
    ) {
      setMonitoringUser(null);
    }
  };
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (
      event.query.queryHash === hashKey(nativeSessionQueryKey) &&
      (event.type === 'removed' || (event.type === 'updated' && event.action.type === 'success'))
    ) {
      sync();
    }
  });
  sync();

  return () => {
    unsubscribe();
    setMonitoringUser(null);
  };
}
