/** 인증 cache의 계정 전환·로그아웃과 모니터링 장애 격리를 검증합니다. */
import * as Sentry from '@sentry/react';
import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { nativeSessionQueryKey } from '@/features/auth';
import { bindWebMonitoringUser } from './user';

vi.mock('@sentry/react', async (original) => ({
  ...(await original<typeof Sentry>()),
  setUser: vi.fn<typeof Sentry.setUser>(),
}));

const signedIn = (userId: number): AuthResult => ({
  status: 'SIGNED_IN',
  reviewTransition: 'NONE',
  session: {
    userId,
    sessionId: 'private-session',
    accessToken: 'private-token',
    expiresAt: 999999,
    tokenVersion: 1,
  },
});

it('복원·계정 전환·승인 대기에는 내부 ID만 연결하고 일시 실패는 유지하며 해제 시 지운다', () => {
  const client = new QueryClient();
  const apply = (result: AuthResult) => client.setQueryData(nativeSessionQueryKey, result);
  apply(signedIn(1));
  const stop = bindWebMonitoringUser(client);
  expect(Sentry.setUser).toHaveBeenLastCalledWith({ id: '1' });
  apply(signedIn(2));
  expect(Sentry.setUser).toHaveBeenLastCalledWith({ id: '2' });
  const calls = vi.mocked(Sentry.setUser).mock.calls.length;
  apply({ status: 'UNAVAILABLE', code: 'TIMEOUT', retryable: true });
  expect(Sentry.setUser).toHaveBeenCalledTimes(calls);
  apply({ status: 'SIGNED_OUT' });
  expect(Sentry.setUser).toHaveBeenLastCalledWith(null);
  apply({ status: 'REVIEW_REQUIRED', userId: 3, reviewStatus: 'PENDING' });
  expect(Sentry.setUser).toHaveBeenLastCalledWith({ id: '3' });
  apply({ status: 'ERROR', code: 'AUTH_REQUIRED', retryable: false });
  expect(Sentry.setUser).toHaveBeenLastCalledWith(null);
  apply(signedIn(4));
  apply({ status: 'WITHDRAWN' });
  expect(Sentry.setUser).toHaveBeenLastCalledWith(null);
  vi.mocked(Sentry.setUser).mockImplementationOnce(() => {
    throw new Error('SDK 실패');
  });
  expect(() => apply(signedIn(5))).not.toThrow();
  client.removeQueries({ queryKey: nativeSessionQueryKey });
  expect(Sentry.setUser).toHaveBeenLastCalledWith(null);
  stop();
  expect(Sentry.setUser).toHaveBeenLastCalledWith(null);
  const stoppedCalls = vi.mocked(Sentry.setUser).mock.calls.length;
  apply(signedIn(6));
  expect(Sentry.setUser).toHaveBeenCalledTimes(stoppedCalls);
  client.clear();
});
