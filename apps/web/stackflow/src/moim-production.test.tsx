/** 운영 환경에서 모듈을 로드하여 route 제외와 실제 네이티브 인증 경계를 함께 검증합니다. */
import { Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { NativeAuthSessionProvider, nativeSessionQueryOptions } from '@/features/auth';
import { createStackflowApp, stackflowConfig } from './stack';
import { isAbortable } from './happy-dom-test-utils';

// stack.tsx의 최상위 DEV 조건을 평가하기 전에 운영 환경을 고정합니다.
vi.hoisted(() => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
});

const intervals = new Set<ReturnType<typeof setInterval>>();
const listeners: EventListenerOrEventListenerObject[] = [];
const addInterval = globalThis.setInterval.bind(globalThis);
const addListener = window.addEventListener.bind(window);
beforeEach(() => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  vi.spyOn(globalThis, 'setInterval').mockImplementation((handler, timeout, ...args) => {
    const interval = addInterval(handler, timeout, ...args);
    intervals.add(interval);

    return interval;
  });
  vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
    if (type === 'popstate' && listener) {
      listeners.push(listener);
    }
    addListener(type, listener, options);
  });
});
afterEach(async () => {
  // Stackflow는 dispose를 제공하지 않아 이 테스트가 만든 타이머·history 구독만 정리합니다.
  for (const interval of intervals) {
    clearInterval(interval);
  }
  intervals.clear();

  if ('happyDOM' in window && isAbortable(window.happyDOM)) {
    await window.happyDOM.abort();
  }

  for (const listener of listeners.splice(0)) {
    window.removeEventListener('popstate', listener);
  }
  vi.restoreAllMocks();
});
afterAll(() => vi.unstubAllEnvs());

const SESSION_RESULTS: readonly AuthResult[] = [
  {
    status: 'SIGNED_IN',
    reviewTransition: 'NONE',
    session: {
      userId: 1,
      sessionId: 'test-session',
      tokenVersion: 1,
      accessToken: 'test',
      expiresAt: 9999999999,
    },
  },
  { status: 'SIGNED_OUT' },
  { status: 'UNAVAILABLE', code: 'NETWORK', retryable: true },
];

it.each(SESSION_RESULTS)(
  '운영 $status 상태의 모임 경로는 인증 전환 없이 NotFound로 해석된다',
  async (result) => {
    expect(stackflowConfig.activities.some(({ name }) => name === 'MoimPreview')).toBe(false);

    for (const path of [
      '/impromptus/new',
      '/impromptus/7',
      '/gatherings/7',
      '/gatherings/7/posts/new',
      '/gatherings/7/posts/3',
      '/gatherings/7/posts/3/edit',
      '/dev/moim',
      '/dev/moim/missing',
      '/dev/moim/studies/preview-study',
      '/dev/moim/studies/preview-study/certifications/new',
      '/dev/moim/studies/preview-study/certifications/post-5',
      '/dev/moim/studies/preview-study/certifications/post-5/edit',
      '/dev/moim/studies/preview-study?source=community',
    ]) {
      window.history.replaceState({}, '', path);
      const client = new QueryClient();
      client.setQueryData(nativeSessionQueryOptions(true).queryKey, result);
      const { Stack } = createStackflowApp({ reducedMotion: true, queryClient: client });
      const view = render(
        <QueryClientProvider client={client}>
          <Suspense fallback="준비 중">
            <NativeAuthSessionProvider>
              <Stack />
            </NativeAuthSessionProvider>
          </Suspense>
        </QueryClientProvider>,
      );

      try {
        expect(
          await screen.findByRole(
            'heading',
            { name: '페이지를 찾을 수 없어요' },
            { timeout: 10000 },
          ),
        ).toBeVisible();
        expect(window.location.pathname + window.location.search).toBe(path);
        expect(screen.queryByRole('radiogroup', { name: '검수 예시' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '구글로 계속하기' })).not.toBeInTheDocument();
      } finally {
        view.unmount();
        client.clear();
      }
    }
  },
);
