/** 인증 이벤트의 허용 속성과 전송 주입을 소유합니다. SDK는 app 레이어가 연결합니다. */
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import type { AuthErrorCode, AuthProvider, AuthResult } from '@yapp-plus/app-bridge';
import type { AuthOperationKind } from './operations';
import type { QueryClient } from '@tanstack/react-query';

type LoginFailureProperties = { method: AuthProvider } & (
  | { error_type: 'error'; error_code: AuthErrorCode; retryable: boolean }
  | { error_type: 'unavailable' | 'error' | 'unknown'; error_code?: never; retryable?: never }
);

/** 문의 링크가 제공되는 두 화면만 출처로 허용합니다. */
export type SupportSource = 'login' | 'login_error';

/** 입력 원문 없이 인증 흐름에 필요한 고정 분류만 전달합니다. */
export type AuthAnalyticsEvent =
  | { name: 'login_started' | 'login_cancelled'; properties: { method: AuthProvider } }
  | { name: 'login_completed'; properties: { method: AuthProvider; is_new_user: boolean } }
  | { name: 'login_failed'; properties: LoginFailureProperties }
  | { name: 'signup_step_completed'; properties: { step: 'name' | 'phone' } }
  | { name: 'support_contact_clicked'; properties: { source_screen: SupportSource } }
  | { name: 'signup_requested' | 'logged_out' | 'account_deleted'; properties?: never };

/** 인증 슬라이스의 허용 이벤트만 공통 전송 경계로 전달합니다. */
export function captureAuthEvent(client: QueryClient, event: AuthAnalyticsEvent): void {
  captureAnalyticsEvent(client, event);
}

/** 여러 인증 작업이 공유하는 입력에서 직접 로그인 수단을 구분합니다. */
export const isLoginMethod = (input: unknown): input is AuthProvider =>
  input === 'apple' || input === 'google';

/** 중복 요청과 세대 검사를 통과한 RPC 시작에 사용합니다. */
export const createLoginStartedEvent = (method: AuthProvider): AuthAnalyticsEvent => ({
  name: 'login_started',
  properties: { method },
});

/** 현재 요청에 대한 브리지의 취소 응답만 기록합니다. */
export const createLoginCancelledEvent = (method: AuthProvider): AuthAnalyticsEvent => ({
  name: 'login_cancelled',
  properties: { method },
});

/** 브리지 검증을 통과한 오류만 상세 코드와 재시도 여부를 함께 기록합니다. */
export function createLoginFailedEvent(
  method: AuthProvider,
  result: AuthResult | undefined,
  verified: boolean,
): AuthAnalyticsEvent | null {
  if (result?.status === 'ERROR') {
    if (result.code === 'BUSY') {
      return null;
    }

    return {
      name: 'login_failed',
      properties: verified
        ? { method, error_type: 'error', error_code: result.code, retryable: result.retryable }
        : { method, error_type: 'error' },
    };
  }

  if (result && result.status !== 'UNAVAILABLE' && result.status !== 'AUTHENTICATING') {
    return null;
  }

  return {
    name: 'login_failed',
    properties: {
      method,
      error_type: result?.status === 'UNAVAILABLE' ? 'unavailable' : 'unknown',
    },
  };
}

/** 검증을 통과한 단계 이름만 포함하고 폼 입력은 전달하지 않습니다. */
export const createSignupStepCompletedEvent = (step: 'name' | 'phone'): AuthAnalyticsEvent => ({
  name: 'signup_step_completed',
  properties: { step },
});

/** 문의 링크가 활성화된 화면을 분석 계약의 출처로 변환합니다. */
export const createSupportContactClickedEvent = (source: SupportSource): AuthAnalyticsEvent => ({
  name: 'support_contact_clicked',
  properties: { source_screen: source },
});

export const loggedOutEvent = { name: 'logged_out' } satisfies AuthAnalyticsEvent;
export const accountDeletedEvent = { name: 'account_deleted' } satisfies AuthAnalyticsEvent;

/** 세대 검증을 통과한 직접 인증 결과만 이벤트로 변환합니다. 복원·갱신은 호출하지 않습니다. */
export function getCompletedAuthEvents(
  kind: AuthOperationKind,
  result: AuthResult | undefined,
  input: unknown,
): AuthAnalyticsEvent[] {
  if (kind === 'authenticate' && isLoginMethod(input)) {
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
  const events: AuthAnalyticsEvent[] = [createSignupStepCompletedEvent('phone')];

  if (result.status === 'REVIEW_REQUIRED' && result.reviewStatus === 'PENDING') {
    events.push({ name: 'signup_requested' });
  }

  return events;
}
