/** Stackflow 통합 테스트에서 브리지와 화면을 구성하고 각 사례의 전역 상태를 정리합니다. */
import { SnackbarProvider } from '@yapp-plus/ui';
import { seedPlugin } from '@seed-design/stackflow';
import type * as SeedStackflow from '@seed-design/stackflow';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { Suspense, type ComponentPropsWithRef, type ComponentType } from 'react';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import { NativeAuthSessionProvider, nativeSessionQueryOptions } from '@/features/auth';
import { TeamAttendancePhotoDraftProvider } from '@/pages/team-attendance-upload';
import { handleGalleryAccessError } from '@/features/team-attendance';
import { apiBaseUrl, server } from '@/mocks/server';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { http, HttpResponse } from 'msw';
import { createStackflowApp } from './stack';
import { isAbortable } from './happy-dom-test-utils';
import type { AuthResult, NotificationOpen } from '@yapp-plus/app-bridge';
import type * as WebBridge from '@yapp-plus/app-bridge/web';

const photoBridge = vi.hoisted(() => ({ pick: vi.fn<typeof WebBridge.pickAttendancePhoto>() }));
const extraInteraction = vi.hoisted(() => ({ render: vi.fn<() => void>() }));
vi.mock('@seed-design/stackflow', async (importOriginal) => {
  const original = await importOriginal<typeof SeedStackflow>();
  const GlobalInteraction: ComponentType<
    ComponentPropsWithRef<typeof original.Primitive.GlobalInteraction>
  > = ({ ref, ...props }) => {
    extraInteraction.render();

    return <original.Primitive.GlobalInteraction {...props} ref={ref} />;
  };

  return {
    ...original,
    seedPlugin: vi.fn<typeof original.seedPlugin>(original.seedPlugin),
    Primitive: {
      ...original.Primitive,

      // seedPlugin 내부 구현은 유지하고 앱이 추가하는 공개 컴포넌트만 추적합니다.
      GlobalInteraction,
    },
  };
});
const startupBridge = vi.hoisted(() => ({
  native: false,
  throwStore: false,
  documentId: 'first' as string | null,
  listeners: new Set<() => void>(),
  signIn: vi.fn<() => Promise<AuthResult>>(),
  notificationOpen: null as NotificationOpen | null,
  getSession: vi.fn<() => Promise<AuthResult>>(),
  reportReady: vi.fn<typeof WebBridge.reportScreenReady>(),
  reportIssue: vi.fn<typeof WebBridge.reportStartupIssue>(),
}));
vi.mock('@yapp-plus/app-bridge/web', async (importOriginal) => {
  const original = await importOriginal<typeof WebBridge>();

  return {
    ...original,
    pickAttendancePhoto: photoBridge.pick,
    getAppBridge: () => {
      if (!startupBridge.native) {
        return original.getAppBridge();
      }

      return {
        getSession: startupBridge.getSession,
        signIn: startupBridge.signIn,
        isNativeMethodAvailable: () => false,
        store: {
          getState: () => {
            if (startupBridge.throwStore) {
              throw new Error('계측 저장소 조회 실패');
            }

            return {
              appLifecycleState: 'active',
              startupDocumentId: startupBridge.documentId,
              notificationOpen: startupBridge.notificationOpen,
            };
          },
          subscribe: (listener: () => void) => {
            startupBridge.listeners.add(listener);

            return () => {
              startupBridge.listeners.delete(listener);
            };
          },
        },
      };
    },
    reportScreenReady: startupBridge.reportReady,
    reportStartupIssue: startupBridge.reportIssue,
  };
});

const popstateListeners: EventListenerOrEventListenerObject[] = [];
const stackflowIntervals = new Set<ReturnType<typeof globalThis.setInterval>>();

const addWindowListener = window.addEventListener.bind(window);
const addInterval = globalThis.setInterval.bind(globalThis);

beforeEach(() => {
  vi.mocked(seedPlugin).mockClear();
  extraInteraction.render.mockClear();
  photoBridge.pick.mockReset();
  startupBridge.native = false;
  startupBridge.documentId = 'first';
  startupBridge.throwStore = false;
  startupBridge.listeners.clear();
  startupBridge.signIn.mockReset();
  startupBridge.notificationOpen = null;
  startupBridge.getSession.mockReset();
  startupBridge.reportReady.mockReset().mockResolvedValue(true);
  startupBridge.reportIssue.mockReset().mockResolvedValue(true);
  vi.stubEnv('VITE_API_MOCKING', 'true');

  // 각 테스트의 새 문서에서 생성한 history 구독을 수거합니다.
  vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
    if (type === 'popstate' && listener) {
      popstateListeners.push(listener);
    }
    addWindowListener(type, listener, options);
  });
  vi.spyOn(globalThis, 'setInterval').mockImplementation((handler, timeout, ...args) => {
    const interval = addInterval(handler, timeout, ...args);
    stackflowIntervals.add(interval);

    return interval;
  });
  window.history.replaceState({}, '', '/');
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/:sessionId/team-members`, () =>
      HttpResponse.json(teamMembers),
    ),
  );
});

afterEach(async () => {
  // Stackflow의 전환 타이머가 다음 테스트의 history를 갱신하지 않도록 정리합니다.
  // core가 dispose API를 제공하지 않아 이 테스트에서 시작한 interval을 직접 수거합니다.
  for (const interval of stackflowIntervals) {
    clearInterval(interval);
  }
  stackflowIntervals.clear();

  if ('happyDOM' in window && isAbortable(window.happyDOM)) {
    await window.happyDOM.abort();
  }

  for (const listener of popstateListeners.splice(0)) {
    window.removeEventListener('popstate', listener);
  }
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.history.replaceState({}, '', '/');
});

export const signedIn = {
  status: 'SIGNED_IN' as const,
  reviewTransition: 'NONE' as const,
  session: {
    userId: 1,
    sessionId: 'test-session',
    tokenVersion: 1,
    accessToken: 'test-token',
    expiresAt: 9999999999,
  },
};

export const teamMembers = {
  teamId: 1,
  teamName: 'Web 팀',
  members: [
    { membershipId: 1, name: '강야뿌', position: 'WEB', isMe: false },
    { membershipId: 2, name: '김야뿌', position: null, isMe: true },
  ],
};

/** 전환 시간에 의존하는 테스트만 reducedMotion을 끄고, 각 렌더는 새 QueryClient를 사용합니다. */
export function renderStack({
  native = false,
  staleTime = 0,
  reducedMotion = true,
  capture,
}: {
  native?: boolean;
  staleTime?: number;
  reducedMotion?: boolean;
  capture?: (event: AnalyticsEvent) => void;
} = {}) {
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => handleGalleryAccessError(queryClient, error, query),
    }),
    defaultOptions: { queries: { retry: false, staleTime } },
  });
  const { Stack, actions } = createStackflowApp({
    reducedMotion,
    ...(startupBridge.native ? { queryClient } : {}),
  });

  if (capture) {
    configureAnalyticsCapture(queryClient, capture);
  }

  if (native) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');

    if (!startupBridge.native) {
      queryClient.setQueryData(nativeSessionQueryOptions(true).queryKey, signedIn);
    }
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <SnackbarProvider>
        <Suspense fallback={<div>로딩 중…</div>}>
          {native ? (
            <NativeAuthSessionProvider>
              <TeamAttendancePhotoDraftProvider>
                <Stack />
              </TeamAttendancePhotoDraftProvider>
            </NativeAuthSessionProvider>
          ) : (
            <TeamAttendancePhotoDraftProvider>
              <Stack />
            </TeamAttendancePhotoDraftProvider>
          )}
        </Suspense>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

  return { ...view, actions, queryClient };
}

/** 전환이 끝나고 조작할 수 있는 최상단 화면 안에서 제목을 찾습니다. */
export async function waitForTopHeading(name: string | RegExp): Promise<HTMLElement> {
  let element: HTMLElement | null = null;
  await waitFor(
    () => {
      element =
        [
          ...document.querySelectorAll<HTMLElement>('[data-stackflow-component-name="AppScreen"]'),
        ].find((candidate) => {
          // 화면 제목은 전환 중에도 보입니다. 실제로 조작 가능한 시점까지 기다립니다.
          const interaction = candidate.closest('[data-global-transition-state]');

          if (
            interaction &&
            interaction.getAttribute('data-global-transition-state') !== 'enter-done'
          ) {
            return false;
          }
          const heading =
            [...candidate.querySelectorAll<HTMLHeadingElement>('h1')].find(isVisible) ?? null;
          const matches =
            typeof name === 'string'
              ? heading?.textContent === name
              : name.test(heading?.textContent ?? '');

          return matches;
        }) ?? null;
      expect(element).toBeInTheDocument();
    },
    { timeout: 10000 },
  );

  if (!element) {
    throw new Error(`최상단 Activity(${String(name)})를 찾지 못했습니다.`);
  }

  return element;
}

/** 비활성 화면에 남은 제목과 콘텐츠를 제외합니다. */
export function isVisible(element: HTMLElement) {
  let current: HTMLElement | null = element;

  while (current) {
    if (current.hidden || window.getComputedStyle(current).display === 'none') {
      return false;
    }
    current = current.parentElement;
  }

  return true;
}

/** vi.hoisted로 등록한 모의 객체는 각 테스트 파일의 초기화 훅에서 다시 설정합니다. */
export const stackMocks = { photoBridge, extraInteraction, startupBridge };
