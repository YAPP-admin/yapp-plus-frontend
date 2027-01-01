/** 인증 결과에서 허용된 분석 속성만 추출하고 입력 원문을 남기지 않는지 검증합니다. */
import { expect, it } from 'vitest';
import { createLoginFailedEvent, getCompletedAuthEvents } from './analytics';

it.each([
  [undefined, 'unknown'],
  [{ status: 'AUTHENTICATING' }, 'unknown'],
  [{ status: 'UNAVAILABLE', code: 'NETWORK', retryable: true }, 'unavailable'],
  [{ status: 'ERROR', code: 'INVALID_RESPONSE', retryable: false }, 'error'],
] as const)('미검증 응답 %j의 상세 속성을 생략한다', (result, errorType) => {
  expect(createLoginFailedEvent('apple', result, false)).toStrictEqual({
    name: 'login_failed',
    properties: { method: 'apple', error_type: errorType },
  });
});

it('검증된 오류는 재시도 불가 여부를 보존하고 필드 오류는 제외한다', () => {
  const result = {
    status: 'ERROR',
    code: 'INVALID_RESPONSE',
    retryable: false,
    fieldErrors: [{ field: 'name', code: 'TOO_LONG' }],
  } as const;
  expect(createLoginFailedEvent('apple', result, true)).toStrictEqual({
    name: 'login_failed',
    properties: {
      method: 'apple',
      error_type: 'error',
      error_code: 'INVALID_RESPONSE',
      retryable: false,
    },
  });
});

it('가입 정보 입력이 필요한 직접 로그인만 신규로 분류한다', () => {
  const result = { status: 'SIGNUP_REQUIRED', expiresAt: 123 } as const;
  expect(getCompletedAuthEvents('authenticate', result, 'google')).toEqual([
    { name: 'login_completed', properties: { method: 'google', is_new_user: true } },
  ]);
});

it.each(['REJECTED', null] as const)(
  '가입 심사 상태가 %s이면 승인 대기 요청을 기록하지 않는다',
  (reviewStatus) => {
    const result = { status: 'REVIEW_REQUIRED', userId: 1, reviewStatus } as const;
    expect(getCompletedAuthEvents('signup', result, undefined)).toEqual([
      { name: 'signup_step_completed', properties: { step: 'phone' } },
    ]);
  },
);
