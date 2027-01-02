import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
  focusManager,
  onlineManager,
} from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { Suspense, useLayoutEffect } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AuthResult } from '@yapp-plus/app-bridge';
import {
  NativeAuthSessionProvider,
  nativeSessionQueryKey,
  nativeSessionQueryOptions,
  useNativeAuthSession,
} from './session';
import { applyAuthResult, beginAuthOperation, getStartupAuthRestore } from './operations';

const bridge = vi.hoisted(() => ({
  getNativeSession: vi.fn<() => Promise<AuthResult | undefined>>(),
  isNativeWebView: () => true,
}));
vi.mock('./native-auth', () => bridge);
let client: QueryClient;
let observer: QueryObserver<AuthResult> | undefined;
let unsubscribe: (() => void) | undefined;
beforeEach(() => {
  vi.useFakeTimers();
  client = new QueryClient();
  client.mount();
  focusManager.setFocused(true);
  onlineManager.setOnline(true);
  bridge.getNativeSession.mockReset();
});
afterEach(() => {
  unsubscribe?.();
  observer = undefined;
  client.unmount();
  client.clear();
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  vi.useRealTimers();
});
const observe = () => {
  observer = new QueryObserver(client, nativeSessionQueryOptions(true));
  unsubscribe = observer.subscribe(() => {});

  return vi.advanceTimersByTimeAsync(0);
};

function CompleteSignIn({
  queryClient,
  signedIn,
}: {
  queryClient: QueryClient;
  signedIn: Extract<AuthResult, { status: 'SIGNED_IN' }>;
}) {
  const { phase } = useNativeAuthSession();
  useLayoutEffect(() => {
    if (phase === 'AUTH_REQUIRED') {
      // 화면 반영과 Provider의 캐시 정리 사이에 도착한 새 로그인 결과를 재현합니다.
      applyAuthResult(
        queryClient,
        beginAuthOperation(queryClient, 'authenticate'),
        'authenticate',
        signedIn,
      );
      queryClient.setQueryData(['private-notice'], 'new-account');
    }
  }, [phase, queryClient, signedIn]);

  return <p>{phase}</p>;
}

it.each(['undefined', 'timeout'])(
  '%s 뒤에는 자동 재조회하지 않고 수동 재시도만 실행한다',
  async (failure) => {
    if (failure === 'timeout') {
      bridge.getNativeSession.mockRejectedValueOnce(new Error('timeout'));
    } else {
      bridge.getNativeSession.mockResolvedValueOnce(undefined);
    }
    bridge.getNativeSession.mockResolvedValue({ status: 'SIGNED_OUT' });
    await observe();
    expect(client.getQueryData(nativeSessionQueryKey)).toMatchObject({ status: 'UNAVAILABLE' });
    expect(getStartupAuthRestore(client)).toEqual({ destination: 'pending', hadFailure: true });
    await vi.advanceTimersByTimeAsync(20000);
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(bridge.getNativeSession).toHaveBeenCalledTimes(1);
    await observer?.refetch();
    expect(client.getQueryData(nativeSessionQueryKey)).toEqual({ status: 'SIGNED_OUT' });
    expect(bridge.getNativeSession).toHaveBeenCalledTimes(2);
    expect(bridge.getNativeSession).toHaveBeenNthCalledWith(1, 'initial', expect.any(AbortSignal));
    expect(bridge.getNativeSession).toHaveBeenNthCalledWith(2, 'retry', expect.any(AbortSignal));
    expect(getStartupAuthRestore(client)).toEqual({ destination: 'login', hadFailure: true });
  },
);

it('쿼리를 취소하면 뒤늦은 로그아웃 응답을 최초 목적지로 반영하지 않는다', async () => {
  let resolveResponse!: (result: AuthResult) => void;
  bridge.getNativeSession.mockReturnValueOnce(
    new Promise((resolve) => {
      resolveResponse = resolve;
    }),
  );
  await observe();
  await client.cancelQueries({ queryKey: nativeSessionQueryKey });
  resolveResponse({ status: 'SIGNED_OUT' });
  await vi.advanceTimersByTimeAsync(0);

  expect(client.getQueryData(nativeSessionQueryKey)).toBeUndefined();
  expect(getStartupAuthRestore(client)).toEqual({ destination: 'pending', hadFailure: false });
});

it('정상 세션은 복귀와 온라인 전환에도 다시 조회하지 않는다', async () => {
  bridge.getNativeSession.mockResolvedValue({ status: 'SIGNED_OUT' });
  await observe();
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  await vi.advanceTimersByTimeAsync(10000);
  expect(bridge.getNativeSession).toHaveBeenCalledTimes(1);
});

it('인증 실패 화면 반영 중 새 로그인이 완료되면 새 계정의 업무 캐시를 보존한다', async () => {
  vi.useRealTimers();
  client.setQueryData(nativeSessionQueryKey, {
    status: 'ERROR',
    code: 'AUTH_REQUIRED',
    retryable: false,
  } satisfies AuthResult);
  const signedIn = {
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session: {
      userId: 2,
      sessionId: 'new-session',
      tokenVersion: 1,
      accessToken: 'test',
      expiresAt: 999999,
    },
  } satisfies AuthResult;

  render(
    <QueryClientProvider client={client}>
      <Suspense fallback="로딩 중">
        <NativeAuthSessionProvider>
          <CompleteSignIn queryClient={client} signedIn={signedIn} />
        </NativeAuthSessionProvider>
      </Suspense>
    </QueryClientProvider>,
  );
  expect(await screen.findByText('SIGNED_IN')).toBeInTheDocument();
  expect(client.getQueryData(['private-notice'])).toBe('new-account');
  expect(client.getQueryData(nativeSessionQueryKey)).toEqual(signedIn);
  expect(getStartupAuthRestore(client).destination).toBe('excluded');
});
