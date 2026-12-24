import type { startInactiveSpan } from '@sentry/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getNativeSession, isVerifiedLoginError, signInWithNative } from './native-auth';

const bridge = vi.hoisted(() => ({
  getSession: vi.fn<() => Promise<unknown>>(),
  signIn: vi.fn<() => Promise<unknown>>(),
}));
const sentry = vi.hoisted(() => ({
  start:
    vi.fn<(options: Parameters<typeof startInactiveSpan>[0]) => { end: (time: number) => void }>(),
}));
vi.mock('@sentry/react', () => ({ getClient: () => ({}), startInactiveSpan: sentry.start }));
vi.mock('@yapp-plus/app-bridge/web', () => ({ getAppBridge: () => bridge }));
afterEach(() => {
  vi.restoreAllMocks();
  bridge.getSession.mockReset();
  bridge.signIn.mockReset();
  sentry.start.mockReset();
});

it('검증된 로그인 오류만 상세 분석에 허용한다', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  bridge.signIn.mockResolvedValueOnce({ status: 'ERROR', code: 'NETWORK', retryable: true });
  const valid = await signInWithNative('google');
  expect(isVerifiedLoginError(valid)).toBe(true);
  bridge.signIn.mockResolvedValueOnce({ status: 'ERROR', code: 'secret', retryable: true });
  const invalid = await signInWithNative('google');
  expect(invalid).toEqual({ status: 'ERROR', code: 'INVALID_RESPONSE', retryable: false });
  expect(isVerifiedLoginError(invalid)).toBe(false);
});

it('일반 브라우저에서는 native RPC를 호출하지 않는다', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Browser');
  expect(await getNativeSession()).toBeUndefined();
  expect(bridge.getSession).not.toHaveBeenCalled();
  expect(sentry.start).not.toHaveBeenCalled();
});

it('WebView에서는 capability 사전 검사 없이 세션 RPC 결과를 반환한다', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  bridge.getSession.mockResolvedValue({ status: 'SIGNED_OUT' });

  expect(await getNativeSession()).toEqual({ status: 'SIGNED_OUT' });
  expect(bridge.getSession).toHaveBeenCalledTimes(1);
});

it('native fallback 결과는 세션 조회 흐름으로 전달한다', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  bridge.getSession.mockResolvedValue(undefined);

  expect(await getNativeSession()).toBeUndefined();
  expect(bridge.getSession).toHaveBeenCalledTimes(1);
});

it('전환 값이 없는 구 앱 세션은 INVALID_RESPONSE로 거부한다', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  const session = {
    accessToken: 'test',
    expiresAt: 123,
    userId: 1,
    sessionId: 's',
    tokenVersion: 1,
  };
  bridge.getSession.mockResolvedValue({ status: 'SIGNED_IN', session });
  expect(await getNativeSession()).toEqual({
    status: 'ERROR',
    code: 'INVALID_RESPONSE',
    retryable: false,
  });
});

it('잘못된 브리지 응답은 세션 없이 INVALID_RESPONSE로 반환한다', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  bridge.getSession.mockResolvedValue({
    status: 'REVIEW_REQUIRED',
    reviewStatus: 'APPROVED',
    userId: 1,
  });
  expect(await getNativeSession()).toEqual({
    status: 'ERROR',
    code: 'INVALID_RESPONSE',
    retryable: false,
  });
});

function throwSentryError(): never {
  throw new Error('Sentry unavailable');
}

it.each(['start', 'end'])(
  'Sentry %s 오류에도 세션 조회를 한 번만 실행하고 응답을 보존한다',
  async (failure) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
    vi.spyOn(performance, 'now').mockReturnValueOnce(10).mockReturnValueOnce(85);

    if (failure === 'start') {
      sentry.start.mockImplementation(throwSentryError);
    } else {
      sentry.start.mockReturnValue({ end: throwSentryError });
    }
    bridge.getSession.mockResolvedValue({ status: 'SIGNED_OUT' });

    await expect(getNativeSession()).resolves.toEqual({ status: 'SIGNED_OUT' });
    expect(bridge.getSession).toHaveBeenCalledTimes(1);
    expect(sentry.start).toHaveBeenCalledTimes(1);
  },
);

it.each(['failure', 'cancelled'] as const)('RPC 예외를 보존하며 %s로 기록한다', async (outcome) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  vi.spyOn(performance, 'now').mockReturnValueOnce(10).mockReturnValueOnce(85);
  const error = new Error('RPC error');
  const controller = new AbortController();
  bridge.getSession.mockImplementationOnce(() => {
    if (outcome === 'cancelled') {
      controller.abort();
    }

    return Promise.reject(error);
  });
  sentry.start.mockReturnValue({ end: vi.fn<() => void>() });

  await expect(getNativeSession('retry', controller.signal)).rejects.toBe(error);
  expect(bridge.getSession).toHaveBeenCalledTimes(1);
  const expectedAttributes: unknown = expect.objectContaining({
    'startup.attempt': 'retry',
    'startup.outcome': outcome,
  });
  expect(sentry.start).toHaveBeenCalledWith(
    expect.objectContaining({ attributes: expectedAttributes }),
  );
});
