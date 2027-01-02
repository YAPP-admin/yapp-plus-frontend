import {
  QueryClient,
  QueryClientProvider,
  MutationObserver,
  MutationCache,
} from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  nativeSignInMutationOptions,
  nativeSignupMutationOptions,
  nativeSignOutMutationOptions,
  nativeWithdrawMutationOptions,
  useNativeSignInMutation,
  type NativeAuthCallbacks,
} from './mutations';
import { nativeSessionQueryKey, nativeSessionQueryOptions } from './session';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';

const bridge = vi.hoisted(() => ({
  signInWithNative: vi.fn<() => Promise<AuthResult | undefined>>(),
  completeNativeSignup: vi.fn<() => Promise<AuthResult | undefined>>(),
  signOutNative: vi.fn<() => Promise<AuthResult | undefined>>(),
  withdrawNative: vi.fn<() => Promise<AuthResult | undefined>>(),
  getNativeSession: vi.fn<() => Promise<AuthResult | undefined>>(),
  isNativeWebView: () => true,
}));
vi.mock('./native-auth', () => bridge);
const signedIn = (tokenVersion = 1): AuthResult => ({
  status: 'SIGNED_IN',
  reviewTransition: 'NONE',
  session: {
    userId: 7,
    sessionId: 'session',
    tokenVersion,
    accessToken: 'test',
    expiresAt: 999999,
  },
});
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};
const login = (qc: QueryClient, callbacks: NativeAuthCallbacks = {}) =>
  new MutationObserver(qc, nativeSignInMutationOptions(qc, callbacks)).mutate({ input: 'google' });
const logout = (qc: QueryClient, callbacks: NativeAuthCallbacks = {}) =>
  new MutationObserver(qc, nativeSignOutMutationOptions(qc, callbacks)).mutate({
    input: undefined,
  });
beforeEach(() => {
  vi.resetAllMocks();
  bridge.signOutNative.mockResolvedValue({ status: 'SIGNED_OUT' });
  bridge.signInWithNative.mockResolvedValue(signedIn());
});

it('직접 로그인 취소는 시작과 취소만 기록하며 분석 오류는 인증을 막지 않는다', async () => {
  const qc = client();
  const events: string[] = [];
  configureAnalyticsCapture(qc, (event) => {
    events.push(event.name);

    throw new Error('capture failure');
  });
  bridge.signInWithNative.mockResolvedValueOnce({ status: 'CANCELLED' });
  await expect(login(qc)).resolves.toEqual({ status: 'CANCELLED' });
  expect(events).toEqual(['login_started', 'login_cancelled']);
});

it.each([
  ['로그인', '성공'],
  ['로그인', '실패'],
  ['가입', '성공'],
] as const)('logout 뒤 이전 %s %s는 cache와 callback에 적용하지 않는다', async (kind, outcome) => {
  const qc = client();
  const pending = deferred<AuthResult>();
  const notify = vi.fn<() => void>();
  const request = kind === '로그인' ? bridge.signInWithNative : bridge.completeNativeSignup;
  request.mockReturnValueOnce(pending.promise);
  const callbacks = { onSignedIn: notify, onFailure: notify };
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(qc, (event) => events.push(event));
  const old = (
    kind === '로그인'
      ? login(qc, callbacks)
      : new MutationObserver(qc, nativeSignupMutationOptions(qc, callbacks)).mutate({
          input: { name: '테스트', phoneNumber: '01012345678' },
        })
  ).catch(() => undefined);
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  await logout(qc);

  if (outcome === '성공') {
    pending.resolve(signedIn());
  } else {
    pending.reject(new Error('late'));
  }
  await old;
  expect(events).toEqual(
    kind === '로그인' ? [{ name: 'login_started', properties: { method: 'google' } }] : [],
  );
  expect(notify).not.toHaveBeenCalled();
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual({ status: 'SIGNED_OUT' });
});

it('logout보다 새 로그인이 먼저 완료되면 이전 logout callback을 차단한다', async () => {
  const qc = client();
  const pending = deferred<AuthResult>();
  const notify = vi.fn<() => void>();
  bridge.signOutNative.mockReturnValueOnce(pending.promise);
  const old = logout(qc, { onSignedOut: notify });
  await vi.waitFor(() => expect(bridge.signOutNative).toHaveBeenCalledTimes(1));
  await login(qc);
  pending.resolve({ status: 'SIGNED_OUT' });
  await old;
  expect(notify).not.toHaveBeenCalled();
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(signedIn());
});

it('응답 완료 뒤 callback 실행이 지연된 사이 logout해도 이전 결과를 폐기한다', async () => {
  const gate = deferred<void>();
  const reached = vi.fn<() => void>();
  const qc = new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: async (_data, variables) => {
        if (
          typeof variables === 'object' &&
          variables !== null &&
          'input' in variables &&
          variables.input === 'google'
        ) {
          reached();
          await gate.promise;
        }
      },
    }),
  });
  const notify = vi.fn<() => void>();
  const old = login(qc, { onSignedIn: notify });
  await vi.waitFor(() => expect(reached).toHaveBeenCalled());
  await logout(qc);
  gate.resolve();
  await old;
  expect(notify).not.toHaveBeenCalled();
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual({ status: 'SIGNED_OUT' });
});

it.each(['logout', 'login'] as const)(
  '%s 확정 뒤 이전 복구 조회가 상태를 덮지 않는다',
  async (action) => {
    const qc = client();
    const pending = deferred<AuthResult>();
    bridge.getNativeSession.mockReturnValueOnce(pending.promise);
    const old = qc.fetchQuery(nativeSessionQueryOptions(true)).catch(() => undefined);
    const result = action === 'logout' ? await logout(qc) : await login(qc);
    pending.resolve(action === 'logout' ? signedIn() : { status: 'SIGNED_OUT' });
    await old;
    expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(result);
  },
);

it('로그인 도중 시작된 조회도 확정 결과를 덮지 않는다', async () => {
  const qc = client();
  const response = deferred<AuthResult>();
  const read = deferred<AuthResult>();
  bridge.signInWithNative.mockReturnValueOnce(response.promise);
  const pending = login(qc);
  await vi.waitFor(() => expect(bridge.signInWithNative).toHaveBeenCalled());
  bridge.getNativeSession.mockReturnValueOnce(read.promise);
  const query = qc.fetchQuery(nativeSessionQueryOptions(true)).catch(() => undefined);
  response.resolve(signedIn());
  await pending;
  read.resolve({ status: 'SIGNED_OUT' });
  await query;
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(signedIn());
});

it('중복 인증을 거절해도 첫 요청은 유지한다', async () => {
  const qc = client();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  configureAnalyticsCapture(qc, capture);
  const response = deferred<AuthResult>();
  bridge.signInWithNative.mockReturnValueOnce(response.promise);
  const notify = vi.fn<() => void>();
  const first = login(qc, { onSignedIn: notify });
  await vi.waitFor(() => expect(bridge.signInWithNative).toHaveBeenCalled());
  await expect(login(qc)).rejects.toThrow('인증이 진행 중');
  response.resolve(signedIn());
  await first;
  expect(notify).toHaveBeenCalledTimes(1);
  expect(bridge.signInWithNative).toHaveBeenCalledTimes(1);
  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    { name: 'login_started', properties: { method: 'google' } },
    { name: 'login_completed', properties: { method: 'google', is_new_user: false } },
  ]);
});

it('연속 재시도에서 변경한 로그인 수단을 각 시도와 완료에 기록한다', async () => {
  const qc = client();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  configureAnalyticsCapture(qc, capture);
  bridge.signInWithNative
    .mockResolvedValueOnce({ status: 'ERROR', code: 'SERVER', retryable: true })
    .mockResolvedValueOnce({ status: 'ERROR', code: 'NETWORK', retryable: true })
    .mockResolvedValueOnce(signedIn());
  await login(qc);
  await login(qc);
  await new MutationObserver(qc, nativeSignInMutationOptions(qc)).mutate({ input: 'apple' });
  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    { name: 'login_started', properties: { method: 'google' } },
    { name: 'login_started', properties: { method: 'google' } },
    { name: 'login_started', properties: { method: 'apple' } },
    { name: 'login_completed', properties: { method: 'apple', is_new_user: false } },
  ]);
});

it('logout 진행 상태는 mutation이 소유하고 실패해도 세션과 계정 cache를 유지한다', async () => {
  const qc = client();
  qc.setQueryData(nativeSessionQueryKey, signedIn());
  qc.setQueryData(['member-fixture'], { name: '기존 데이터' });
  const response = deferred<AuthResult>();
  const notify = vi.fn<() => void>();
  bridge.signOutNative.mockReturnValueOnce(response.promise);
  const pending = logout(qc, { onFailure: notify }).catch(() => undefined);
  await vi.waitFor(() => expect(bridge.signOutNative).toHaveBeenCalled());
  expect(qc.isMutating({ mutationKey: ['native-auth', 'logout'] })).toBe(1);
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(signedIn());
  response.reject(new Error('timeout'));
  await pending;
  expect(notify).toHaveBeenCalledTimes(1);
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(signedIn());
  expect(qc.getQueryData(['member-fixture'])).toEqual({ name: '기존 데이터' });
  expect(qc.isMutating()).toBe(0);
});

it('취소는 callback이나 현재 세션을 변경하지 않는다', async () => {
  const qc = client();
  qc.setQueryData(nativeSessionQueryKey, signedIn());
  const notify = vi.fn<() => void>();
  bridge.withdrawNative.mockResolvedValue({ status: 'CANCELLED' });
  await new MutationObserver(
    qc,
    nativeWithdrawMutationOptions(qc, { onFailure: notify, onWithdrawn: notify }),
  ).mutate({ input: undefined });
  expect(notify).not.toHaveBeenCalled();
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(signedIn());
});

it.each(['SERVER', 'NETWORK', 'STORAGE'] as const)(
  'logout %s 결과를 세션 유지 또는 로컬 삭제 복구로 구분한다',
  async (code) => {
    const qc = client();
    qc.setQueryData(nativeSessionQueryKey, signedIn());
    const result: AuthResult = { status: 'ERROR', code, retryable: true };
    bridge.signOutNative.mockResolvedValue(result);
    const failure = vi.fn<() => void>();
    await logout(qc, { onFailure: failure });
    expect(failure).toHaveBeenCalledOnce();
    expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(
      code === 'STORAGE' ? result : signedIn(),
    );
  },
);

it('다른 QueryClient의 작업은 서로 무효화하지 않는다', async () => {
  const qc = client();
  const response = deferred<AuthResult>();
  const notify = vi.fn<() => void>();
  bridge.signInWithNative.mockReturnValueOnce(response.promise);
  const pending = login(qc, { onSignedIn: notify });
  await logout(client());
  response.resolve(signedIn());
  await pending;
  expect(notify).toHaveBeenCalledTimes(1);
});

it('unmount 후 성공은 cache에만 반영하고 화면 callback은 호출하지 않는다', async () => {
  const qc = client();
  const response = deferred<AuthResult>();
  const notify = vi.fn<() => void>();
  bridge.signInWithNative.mockReturnValueOnce(response.promise);
  const { result, unmount } = renderHook(() => useNativeSignInMutation({ onSignedIn: notify }), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: qc }, children),
  });
  act(() => result.current.mutate('google'));
  await vi.waitFor(() => expect(bridge.signInWithNative).toHaveBeenCalled());
  unmount();
  response.resolve(signedIn());
  await vi.waitFor(() => expect(qc.isMutating()).toBe(0));
  expect(notify).not.toHaveBeenCalled();
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(signedIn());
});

it('onMutate 이후 무효화된 작업은 RPC를 시작하지 않는다', async () => {
  const qc = client();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  configureAnalyticsCapture(qc, capture);
  const gate = deferred<void>();
  const options = nativeSignInMutationOptions(qc);
  const started = vi.fn<() => void>();
  const mutation = new MutationObserver(qc, {
    ...options,
    onMutate: async (variables, context) => {
      const operation = await options.onMutate?.(variables, context);

      if (!operation) {
        throw new Error('인증 작업 문맥이 필요합니다');
      }
      started();
      await gate.promise;

      return operation;
    },
  });
  const pending = mutation.mutate({ input: 'google' });
  await vi.waitFor(() => expect(started).toHaveBeenCalled());
  await logout(qc);
  gate.resolve();
  await pending;
  expect(bridge.signInWithNative).not.toHaveBeenCalled();
  expect(capture).not.toHaveBeenCalled();
});

it('로그아웃 후 연속 로그인은 최신 호출의 화면 callback만 실행한다', async () => {
  const qc = client();
  const first = deferred<AuthResult>();
  const second = deferred<AuthResult>();
  const notify = vi.fn<() => void>();
  bridge.signInWithNative.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  const { result } = renderHook(() => useNativeSignInMutation({ onSignedIn: notify }), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: qc }, children),
  });

  act(() => result.current.mutate('google'));
  await vi.waitFor(() => expect(bridge.signInWithNative).toHaveBeenCalledTimes(1));
  await logout(qc);
  act(() => result.current.mutate('google'));
  await vi.waitFor(() => expect(bridge.signInWithNative).toHaveBeenCalledTimes(2));

  await act(async () => {
    second.resolve(signedIn());
    await vi.waitFor(() => expect(notify).toHaveBeenCalledTimes(1));
    first.resolve(signedIn());
    await vi.waitFor(() => expect(qc.isMutating()).toBe(0));
  });
  expect(notify).toHaveBeenCalledTimes(1);
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual(signedIn());
});

it('신규 가입 승인 대기에서만 전화번호 완료 직후 가입 요청을 기록한다', async () => {
  const qc = client();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(qc, (event) => events.push(event));
  const review = { status: 'REVIEW_REQUIRED', userId: 7, reviewStatus: 'PENDING' } as const;
  const signup = () =>
    new MutationObserver(qc, nativeSignupMutationOptions(qc)).mutate({
      input: { name: '테스트', phoneNumber: '01012345678' },
    });
  bridge.completeNativeSignup
    .mockResolvedValueOnce({ status: 'ERROR', code: 'INVALID_INPUT', retryable: false })
    .mockResolvedValueOnce(review);
  await signup();
  expect(events).toEqual([]);
  await signup();
  await logout(qc);
  bridge.signInWithNative.mockResolvedValueOnce(review);
  await login(qc);
  expect(events).toEqual([
    { name: 'signup_step_completed', properties: { step: 'phone' } },
    { name: 'signup_requested' },
    { name: 'login_started', properties: { method: 'google' } },
    { name: 'login_completed', properties: { method: 'google', is_new_user: false } },
  ]);
});

it('가입 즉시 로그인되면 전화번호 완료만 기록한다', async () => {
  const qc = client();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(qc, (event) => events.push(event));
  bridge.completeNativeSignup.mockResolvedValueOnce(signedIn());
  await new MutationObserver(qc, nativeSignupMutationOptions(qc)).mutate({
    input: { name: '테스트', phoneNumber: '01012345678' },
  });
  expect(events).toEqual([{ name: 'signup_step_completed', properties: { step: 'phone' } }]);
});

it('탈퇴 성공은 식별 초기화 전에 기록하고 전송 실패에도 세션을 정리한다', async () => {
  const qc = client();
  qc.setQueryData(nativeSessionQueryKey, signedIn());
  const events: [AnalyticsEvent, string | undefined][] = [];
  configureAnalyticsCapture(qc, (event) => {
    events.push([event, qc.getQueryData<AuthResult>(nativeSessionQueryKey)?.status]);

    throw new Error('전송 실패');
  });
  bridge.withdrawNative.mockResolvedValueOnce({ status: 'WITHDRAWN' });
  await new MutationObserver(qc, nativeWithdrawMutationOptions(qc)).mutate({ input: undefined });
  expect(events).toEqual([[{ name: 'account_deleted' }, 'SIGNED_IN']]);
  expect(qc.getQueryData(nativeSessionQueryKey)).toEqual({ status: 'WITHDRAWN' });
});

it('로그아웃으로 무효화된 탈퇴 응답은 기록하지 않는다', async () => {
  const qc = client();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  configureAnalyticsCapture(qc, capture);
  const response = deferred<AuthResult>();
  bridge.withdrawNative.mockReturnValueOnce(response.promise);
  const pending = new MutationObserver(qc, nativeWithdrawMutationOptions(qc)).mutate({
    input: undefined,
  });
  await vi.waitFor(() => expect(bridge.withdrawNative).toHaveBeenCalled());
  await logout(qc);
  response.resolve({ status: 'WITHDRAWN' });
  await pending;
  expect(capture).not.toHaveBeenCalled();
});

it('화면을 떠난 뒤 도착한 로그인 오류는 실패 안내와 실패 기록에서 제외한다', async () => {
  const qc = client();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(qc, (event) => events.push(event));
  const response = deferred<AuthResult>();
  bridge.signInWithNative.mockReturnValueOnce(response.promise);
  const onFailure = vi.fn<() => void>();
  const { result, unmount } = renderHook(() => useNativeSignInMutation({ onFailure }), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: qc }, children),
  });
  act(() => result.current.mutate('apple'));
  await vi.waitFor(() => expect(bridge.signInWithNative).toHaveBeenCalled());
  unmount();
  response.reject(new Error('통신 실패'));
  await vi.waitFor(() => expect(qc.isMutating()).toBe(0));
  expect(onFailure).not.toHaveBeenCalled();
  expect(events).toEqual([{ name: 'login_started', properties: { method: 'apple' } }]);
});
