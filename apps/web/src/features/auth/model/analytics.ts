/** 인증 이벤트의 허용 속성과 전송 주입을 소유합니다. SDK는 app 레이어가 연결합니다. */
import type { AuthResult } from '@yapp-plus/app-bridge';
import type { AuthOperationKind } from './operations';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';

/** 입력 원문 없이 인증 흐름에 필요한 고정 분류만 전달합니다. */
export type AuthAnalyticsEvent =
  | { name: 'login_completed'; properties: { method: 'google' | 'apple'; is_new_user: boolean } }
  | {
      name: 'login_failed';
      properties: { method: 'google' | 'apple'; error_type: 'unavailable' | 'error' | 'unknown' };
    }
  | { name: 'signup_step_completed'; properties: { step: 'name' | 'phone' } }
  | { name: 'support_contact_clicked'; properties: { source_screen: 'login' | 'login_error' } }
  | { name: 'signup_requested' | 'logged_out' | 'account_deleted'; properties?: never };

const observers = new WeakMap<QueryClient, (event: AuthAnalyticsEvent) => void>();

/** 앱 생성 시 연결합니다. QueryClient별로 격리하며 미설정 환경에서는 전송하지 않습니다. */
export function configureAuthAnalytics(
  client: QueryClient,
  capture: (event: AuthAnalyticsEvent) => void,
): void {
  observers.set(client, capture);
}

/** 분석 실패가 인증 결과나 화면 동작을 바꾸지 않도록 격리합니다. */
export function captureAuthEvent(client: QueryClient, event: AuthAnalyticsEvent): void {
  try {
    observers.get(client)?.(event);
  } catch {
    // 분석 전송을 기다리거나 제품 오류로 전파하지 않습니다.
  }
}

/** 실제 사용자 handler에서 호출하며 렌더·상태 변경만으로 이벤트를 생성하지 않습니다. */
export function useAuthAnalytics() {
  const client = useQueryClient();
  return (event: AuthAnalyticsEvent) => captureAuthEvent(client, event);
}

/** 오류 안내가 사용하는 인증 결과를 원문 없는 분석 분류로 변환합니다. */
export function getLoginFailureType(
  result: AuthResult | undefined,
): 'unavailable' | 'error' | 'unknown' {
  if (result?.status === 'UNAVAILABLE') {
    return 'unavailable';
  }
  if (result?.status === 'ERROR') {
    return 'error';
  }
  return 'unknown';
}

/** 세대 검증을 통과한 직접 인증 결과만 이벤트로 변환합니다. 복원·갱신은 호출하지 않습니다. */
export function getCompletedAuthEvents(
  kind: AuthOperationKind,
  result: AuthResult | undefined,
  input: unknown,
): AuthAnalyticsEvent[] {
  if (kind === 'authenticate' && (input === 'google' || input === 'apple')) {
    const status = result?.status;
    if (status !== 'SIGNUP_REQUIRED' && status !== 'SIGNED_IN' && status !== 'REVIEW_REQUIRED') {
      return [];
    }
    return [
      {
        name: 'login_completed',
        properties: { method: input, is_new_user: status === 'SIGNUP_REQUIRED' },
      },
    ];
  }

  if (
    kind !== 'signup' ||
    (result?.status !== 'SIGNED_IN' && result?.status !== 'REVIEW_REQUIRED')
  ) {
    return [];
  }
  const events: AuthAnalyticsEvent[] = [
    { name: 'signup_step_completed', properties: { step: 'phone' } },
  ];
  if (result.status === 'REVIEW_REQUIRED' && result.reviewStatus === 'PENDING') {
    events.push({ name: 'signup_requested' });
  }
  return events;
}
