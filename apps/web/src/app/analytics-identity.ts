/** 인증 cache의 확정 결과를 SDK 식별로 연결하며 인증 상태 자체는 변경하지 않습니다. */
import type { QueryClient } from '@tanstack/react-query';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { nativeSessionQueryKey, isAuthenticationRequiredResult } from '@/features/auth';
import { analyticsClient, isAnalyticsInitialized } from './analytics';

/** QueryClient 생성 시 한 번 연결합니다. 구독은 해당 cache와 수명을 공유합니다. */
export function connectAnalyticsIdentity(client: QueryClient): void {
  if (!isAnalyticsInitialized()) {
    return;
  }

  let stopped = false;
  const synchronize = () => {
    if (stopped) {
      return;
    }
    const result = client.getQueryData<AuthResult>(nativeSessionQueryKey);
    let userId: string | null = null;

    if (result?.status === 'SIGNED_IN') {
      userId = String(result.session.userId);
    } else if (result?.status === 'REVIEW_REQUIRED') {
      userId = String(result.userId);
    }
    const signedOut =
      result?.status === 'SIGNED_OUT' ||
      result?.status === 'WITHDRAWN' ||
      result?.status === 'SIGNUP_REQUIRED' ||
      isAuthenticationRequiredResult(result);

    // 복구 대기·일시 오류·취소는 확정한 계정 경계가 아닙니다.
    if (!userId && !signedOut) {
      return;
    }

    try {
      const previous: unknown = analyticsClient.get_property('$user_id');

      if (previous && previous !== userId) {
        analyticsClient.reset(true);
        analyticsClient.register({ environment: 'production' });
      }

      if (userId && previous !== userId) {
        analyticsClient.identify(userId);
      }
    } catch {
      // 식별 실패 뒤 이전 회원으로 전송하지 않으며 제품 인증은 계속 진행합니다.
      stopped = true;

      try {
        analyticsClient.opt_out_capturing();
      } catch {
        // SDK 저장소 실패도 인증 결과를 덮어쓰지 않습니다.
      }
    }
  };

  client.getQueryCache().subscribe((event) => {
    if (
      event.type === 'updated' &&
      event.action.type === 'success' &&
      event.query === client.getQueryCache().find({ queryKey: nativeSessionQueryKey, exact: true })
    ) {
      synchronize();
    }
  });
  synchronize();
}
