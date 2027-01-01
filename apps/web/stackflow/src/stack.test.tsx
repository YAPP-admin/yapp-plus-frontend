import {
  participants1QueryKey,
  find8QueryKey,
  find7QueryKey,
  read1QueryKey,
  read2InfiniteQueryKey,
  readPostQueryKey,
  readInfiniteQueryKey,
} from '@yapp-plus/api/generated';
import { useReducedMotion } from 'motion/react';
import { SnackbarProvider } from '@yapp-plus/ui';
import { seedPlugin } from '@seed-design/stackflow';
import type * as SeedStackflow from '@seed-design/stackflow';
import { onlineManager, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense, type ComponentPropsWithRef, type ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NativeAuthSessionProvider,
  nativeSessionQueryOptions,
  nativeSessionQueryKey,
} from '@/features/auth';
import { TeamAttendancePhotoDraftProvider } from '@/pages/team-attendance-upload';
import { handleGalleryAccessError } from '@/features/team-attendance';
import { apiBaseUrl, server } from '@/mocks/server';
import {
  fakeGatheringActivityPostResponse,
  fakeGatheringActivityResponse,
  fakeSettlementDetailResponse,
  fakeUserTeamPhotoDetailResponse,
} from '@yapp-plus/api/generated/faker';
import { currentWeekFixture } from '@/mocks/session-handlers';
import { createTeamAttendanceGalleryHandlers } from '@/mocks/team-attendance-gallery-handlers';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { delay, http, HttpResponse } from 'msw';
import { memberNoticeDetailFixture } from '@/mocks/member-notice-handlers';
import { createStackflowApp, stackflowConfig } from './stack';
import { isAbortable } from './happy-dom-test-utils';

// Vite의 최초 모듈 변환 시간은 화면 탐색 검증 시간과 분리합니다.
import './activities/team-attendance-gallery-activities';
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

function mockSettlementList() {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({
        items: [
          {
            afterpartyId: 1,
            title: '33기 OT 뒤풀이',
            startsAt: '2026-03-21T09:30:00Z',
            settlementOpen: true,
          },
          {
            afterpartyId: 3,
            title: '32기 데모데이 회식',
            startsAt: '2025-08-30T10:00:00Z',
            settlementOpen: true,
          },
        ],
        nextCursor: null,
      }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/3/settlements`, () =>
      HttpResponse.json({
        items: [
          {
            settlementId: 6,
            creatorUserId: 1,
            isMe: true,
            myAmount: 0,
            paymentStatus: null,
            bank: null,
            accountNumber: null,
            accountHolder: null,
          },
        ],
        nextCursor: null,
      }),
    ),
  );
}

it('정산 목록의 탭·필터를 복원하고 직접 진입에서 마이페이지로 돌아간다', async () => {
  const user = userEvent.setup();
  mockSettlementList();
  window.history.replaceState({}, '', '/my/settlements?tab=receive&receiveFilter=completed');

  // 탭·필터 복원 검증에는 실제 화면 전환 시간 대기가 필요하지 않습니다.
  renderStack({ reducedMotion: true });
  await screen.findByRole('link', { name: '32기 데모데이 회식' }, { timeout: 10000 });
  const page = within(await waitForTopHeading('뒤풀이 정산'));
  expect(page.getByRole('tab', { name: '받을 돈' })).toHaveAttribute('aria-selected', 'true');
  expect(page.getByRole('button', { name: '정산 완료' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(page.getByRole('tab', { name: /보낼 돈/ }));
  await user.click(page.getByRole('button', { name: '미송금' }));
  expect(page.getByText('남은 금액 50,000원')).toBeVisible();
  await user.click(page.getByRole('link', { name: '33기 OT 뒤풀이' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements/1'));
  expect(await screen.findByRole('region', { name: '이야뿌님 정산' })).toBeVisible();
  const detail = within(await waitForTopHeading('뒤풀이 정산'));
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements'));
  expect(page.getByRole('button', { name: '미송금' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(page.getByRole('tab', { name: '받을 돈' }));
  expect(page.getByRole('button', { name: '정산 완료' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(page.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my'));
}, 20000);

it('받을 돈 목록에서 현황을 열고 원래 필터로 돌아간다', async () => {
  const user = userEvent.setup();
  mockSettlementList();
  window.history.replaceState({}, '', '/my/settlements?tab=receive&receiveFilter=completed');
  renderStack();
  await screen.findByRole('link', { name: '32기 데모데이 회식' }, { timeout: 5000 });
  const list = within(await waitForTopHeading('뒤풀이 정산'));
  await user.click(await list.findByRole('link', { name: '32기 데모데이 회식' }));
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('송금을 완료했어요!')).toBeVisible();
  await user.click(status.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements'));
  expect(list.getByRole('button', { name: '정산 완료' })).toHaveAttribute('aria-pressed', 'true');
});

it('수정 직접 진입에서 저장 없이 나가면 현황 원본을 유지한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/7/edit');
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  renderStack({ capture });
  const edit = within(await waitForTopHeading('정산 수정'));
  const total = await edit.findByLabelText('총 금액');
  await user.clear(total);
  await user.type(total, '84000');
  await user.click(edit.getByRole('button', { name: '뒤로가기' }));
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('60,000원 남았어요')).toBeVisible();
  expect(capture).toHaveBeenCalledWith({
    name: 'settlement_create_abandoned',
    properties: { dining_id: '4', is_edit: true, step: 'amount' },
  });
});

it('현황에서 금액과 증빙을 수정하면 같은 현황에 새 집계와 사진을 표시한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/7');
  renderStack();
  const status = within(await waitForTopHeading('정산 현황'));
  await user.click(await status.findByRole('link', { name: '수정' }));
  const edit = within(await waitForTopHeading('정산 수정'));
  const total = await edit.findByLabelText('총 금액');
  await user.clear(total);
  await user.type(total, '84000');
  await user.click(edit.getByRole('button', { name: '기존 증빙 사진 1 삭제' }));
  await user.click(edit.getByRole('button', { name: '수정하기' }));
  await waitForTopHeading('정산 현황');
  expect(await status.findByText('72,000원 남았어요')).toBeVisible();
  await waitFor(() =>
    expect(status.queryByRole('button', { name: '증빙 사진 1 크게 보기' })).not.toBeInTheDocument(),
  );
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements/4/7'));
});

it('현황 직접 진입은 받을 돈 목록으로 복귀한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/5');
  renderStack();
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('120,000원 남았어요')).toBeVisible();
  await user.click(status.getByRole('button', { name: '뒤로가기' }));
  const list = within(await waitForTopHeading('뒤풀이 정산'));
  expect(list.getByRole('tab', { name: '받을 돈' })).toHaveAttribute('aria-selected', 'true');
});

it('회식의 본인 정산에서 동일한 현황으로 이동하고 회식으로 복귀한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/3/settlements`, () =>
      HttpResponse.json({
        items: [
          {
            settlementId: 6,
            afterpartyId: 3,
            creatorUserId: 1,
            creatorName: '김야뿌',
            participantCount: 9,
            myAmount: 0,
            isMe: true,
            paymentStatus: null,
            bank: null,
            accountNumber: null,
            accountHolder: null,
          },
        ],
        nextCursor: null,
      }),
    ),
  );
  window.history.replaceState({}, '', '/dining/3');
  renderStack();
  await user.click(await screen.findByRole('link', { name: '김야뿌님 정산' }));
  const status = within(await waitForTopHeading('정산 현황'));
  expect(await status.findByText('송금을 완료했어요!')).toBeVisible();
  await user.click(status.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
});

it('운영 정산 목록은 로그인 안내를 제공하고 예시 금액을 표시하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', '/my/settlements');
  renderStack();
  expect(await screen.findByText('YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요.')).toBeVisible();
  expect(screen.queryByText('남은 금액 50,000원')).not.toBeInTheDocument();
});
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
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
});

const signedIn = {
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

const teamMembers = {
  teamId: 1,
  teamName: 'Web 팀',
  members: [
    { membershipId: 1, name: '강야뿌', position: 'WEB', isMe: false },
    { membershipId: 2, name: '김야뿌', position: null, isMe: true },
  ],
};

function renderStack({
  native = false,
  staleTime = 0,
  reducedMotion = false,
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

function renderStartupStack(result: AuthResult) {
  startupBridge.native = true;
  startupBridge.getSession.mockResolvedValue(result);
  vi.stubGlobal('ReactNativeWebView', {});

  return renderStack({ native: true, reducedMotion: true });
}

it.each(['/login', '/signup/status'])(
  '자동 인증 리다이렉트 뒤에는 홈 준비만 보낸다 (%s)',
  async (path) => {
    window.history.replaceState({}, '', path);
    renderStartupStack(signedIn);
    await waitFor(
      () =>
        expect(startupBridge.reportReady).toHaveBeenCalledExactlyOnceWith({
          documentId: 'first',
          screen: 'home',
        }),
      { timeout: 8000 },
    );
    expect(startupBridge.reportIssue).not.toHaveBeenCalled();
  },
);

it('정상 로그아웃으로 로그인 화면에 도착하면 로그인 준비만 보낸다', async () => {
  renderStartupStack({ status: 'SIGNED_OUT' });
  await screen.findByRole('button', { name: '구글로 계속하기' }, { timeout: 8000 });
  await waitFor(
    () =>
      expect(startupBridge.reportReady).toHaveBeenCalledExactlyOnceWith({
        documentId: 'first',
        screen: 'login',
      }),
    { timeout: 8000 },
  );
});

it('브리지 저장소 조회에 실패해도 로그인 화면이 열린다', async () => {
  window.history.replaceState({}, '', '/login');
  startupBridge.throwStore = true;
  renderStartupStack({ status: 'SIGNED_OUT' });

  expect(await screen.findByRole('button', { name: '구글로 계속하기' })).toBeEnabled();
  expect(startupBridge.listeners.size).toBe(0);
  expect(startupBridge.reportReady).not.toHaveBeenCalled();
});

it('늦은 문서 ID를 받기 전에 수동 로그인을 취소해도 준비를 집계하지 않는다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/login');
  startupBridge.documentId = null;
  let cancelSignIn!: (result: AuthResult) => void;
  startupBridge.signIn.mockReturnValueOnce(
    new Promise((resolve) => {
      cancelSignIn = resolve;
    }),
  );
  renderStartupStack({ status: 'SIGNED_OUT' });
  const button = await screen.findByRole('button', { name: '구글로 계속하기' });
  await user.click(button);
  await waitFor(() => expect(button).toBeDisabled());
  act(() => {
    cancelSignIn({ status: 'CANCELLED' });
  });
  await waitFor(() => expect(button).toBeEnabled());

  act(() => {
    startupBridge.documentId = 'first';

    for (const listener of startupBridge.listeners) {
      listener();
    }
  });
  expect(startupBridge.reportIssue).toHaveBeenCalledExactlyOnceWith({
    documentId: 'first',
    stage: 'auth',
    outcome: 'excluded',
  });
  expect(startupBridge.reportReady).not.toHaveBeenCalled();
});

it.each(['push', 'other-tab'])(
  '최초 목적지를 벗어나면 다시 홈을 열어도 집계하지 않는다 (%s)',
  async (destination) => {
    const user = userEvent.setup();

    if (destination === 'push') {
      startupBridge.notificationOpen = { eventId: 'test-open', destination: { type: 'ALERTS' } };
    } else {
      window.history.replaceState({}, '', '/schedule');
    }
    renderStartupStack(signedIn);
    await waitFor(
      () =>
        expect(startupBridge.reportIssue).toHaveBeenCalledWith(
          expect.objectContaining({ documentId: 'first', outcome: 'excluded' }),
        ),
      { timeout: 8000 },
    );

    if (destination === 'other-tab') {
      await user.click(await screen.findByRole('tab', { name: '홈' }));
    }
    await screen.findByRole('region', { name: '이번 주 세션' }, { timeout: 8000 });
    expect(startupBridge.reportReady).not.toHaveBeenCalled();
  },
);

async function waitForTopHeading(name: string | RegExp): Promise<HTMLElement> {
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

function isVisible(element: HTMLElement) {
  let current: HTMLElement | null = element;

  while (current) {
    if (current.hidden || window.getComputedStyle(current).display === 'none') {
      return false;
    }
    current = current.parentElement;
  }

  return true;
}

describe('Stackflow FSD 화면 연결', () => {
  it('운영 하단 탭의 키보드 선택은 URL·포커스·query를 동기화하고 history를 늘리지 않는다', async () => {
    vi.stubEnv('DEV', false);
    window.history.replaceState({}, '', '/notices?category=ASSIGNMENT');
    const user = userEvent.setup();
    renderStack({ native: true });
    await waitForTopHeading('게시판');
    const navigation = within(screen.getByRole('tablist', { name: '주요 메뉴' }));
    const historyLength = window.history.length;
    act(() => navigation.getByRole('tab', { name: '게시판' }).focus());

    for (const [key, label, path] of [
      ['ArrowRight', '커뮤니티', '/dining'],
      ['ArrowRight', 'MY', '/my'],
      ['Home', '홈', '/'],
      ['End', 'MY', '/my'],
      ['ArrowLeft', '커뮤니티', '/dining'],
      ['ArrowLeft', '게시판', '/notices'],
    ] as const) {
      await user.keyboard(`{${key}}`);
      await waitFor(() => expect(window.location.pathname).toBe(path));
      const selected = navigation.getByRole('tab', { selected: true });
      expect(selected).toHaveTextContent(label);
      expect(selected).toHaveFocus();
      const panel = screen.getByRole('tabpanel', { name: label });
      expect(panel).toBeVisible();
      expect(selected).toHaveAttribute('aria-controls', panel.id);
    }

    expect(window.location.search).toBe('?category=ASSIGNMENT');
    const notices = screen.getByRole('tabpanel', { name: '게시판' });
    expect(await within(notices).findByRole('tab', { name: '과제' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{Enter}');
    expect(window.history.length).toBe(historyLength);
    expect(window.location.pathname).toBe('/notices');
  }, 15000);

  it('이전 Tabs를 종료한 뒤에도 현재 화면의 탭과 URL을 변경한다', async () => {
    const user = userEvent.setup();
    const { actions } = renderStack();
    await waitForTopHeading('홈');
    await act(() => actions.replace('Login', {}, { animate: false }));
    await waitForTopHeading(/당신의 작은 아이디어가/);
    await act(() => actions.replace('Tabs', { initialTab: 'home' }, { animate: false }));
    const currentScreen = within(await waitForTopHeading('홈'));
    const historyLength = window.history.length;

    for (const [label, path, title] of [
      ['일정', '/schedule', '일정'],
      ['게시판', '/notices', '게시판'],
      ['MY', '/my', '마이페이지'],
      ['홈', '/', '홈'],
    ]) {
      await user.click(currentScreen.getByRole('tab', { name: label }));
      await waitFor(() => expect(window.location.pathname).toBe(path));
      await waitFor(() => expect(document.title).toBe(`${title} | YAPP+`));
      expect(currentScreen.getByRole('tab', { name: label })).toHaveAttribute(
        'aria-current',
        'page',
      );
    }
    expect(window.history.length).toBe(historyLength);
  }, 15000);

  it('iOS 탐색은 seedPlugin 외에 전역 인터랙션 컨트롤러를 추가하지 않는다', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    window.history.replaceState({}, '', '/alerts?empty=true');
    renderStack();

    expect(await waitForTopHeading('알림')).toBeTruthy();
    expect(seedPlugin).toHaveBeenCalledTimes(1);
    expect(extraInteraction.render).not.toHaveBeenCalled();
  }, 15000);

  it('web에서는 화면별 prop을 생략해도 swipe edge를 렌더링하지 않는다', async () => {
    window.history.replaceState({}, '', '/alerts?empty=true');
    renderStack();

    expect(await waitForTopHeading('알림')).toBeTruthy();
    expect(await screen.findByText('새 공지가 올라왔어요. 게시판을 확인해 주세요.')).toBeVisible();
    expect(screen.queryByText('아직 알림이 없어요')).not.toBeInTheDocument();
    expect(document.querySelector('[data-part="edge"]')).not.toBeInTheDocument();
  }, 15000);

  it('탭 전환은 history를 늘리지 않고 실행 중인 탭 상태를 보존한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/?attendance=attended');
    renderStack();

    const homeScreen = within(await waitForTopHeading('홈'));
    await user.click(homeScreen.getByRole('button', { name: '팀 세션 화면으로 전환' }));
    const historyLength = window.history.length;

    await user.click(screen.getByRole('tab', { name: /^일정$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/schedule'));
    expect(await waitForTopHeading('일정')).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /^홈$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    const restoredHome = within(await waitForTopHeading('홈'));
    expect(restoredHome.getByRole('heading', { name: '이번 주는 팀 세션이에요' })).toBeVisible();
    expect(window.history.length).toBe(historyLength);
  }, 15000);

  it('공지 목록에서 상세로 이동하고 browser back으로 필터 상태를 복원한다', async () => {
    const user = userEvent.setup();
    renderStack();

    const homeScreen = within(await waitForTopHeading('홈'));
    await user.click(homeScreen.getByRole('tab', { name: /^게시판$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/notices'));
    const noticesScreen = within(await waitForTopHeading('게시판'));
    await user.click(await noticesScreen.findByRole('tab', { name: '과제' }));
    await waitFor(() => expect(window.location.search).toBe('?category=ASSIGNMENT'));
    await user.click(
      noticesScreen.getByRole('link', { name: /과제 공지: 사용자 테스트 결과 제출/ }),
    );

    await waitFor(() => expect(window.location.pathname).toBe('/notices/2'));
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    window.history.back();

    const restored = within(await waitForTopHeading('게시판'));
    expect(restored.getByRole('tab', { name: '과제' })).toHaveAttribute('aria-selected', 'true');
    expect(window.location.search).toBe('?category=ASSIGNMENT');
    window.history.forward();
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
  }, 15000);

  it('공지 사진 이동은 이력을 늘리지 않고 browser back은 전체보기만 닫는다', async () => {
    const user = userEvent.setup();
    vi.mocked(useReducedMotion).mockReturnValue(false);

    // 공유 레이아웃의 복귀가 완료되도록 DOM 환경에 실제 표시 영역을 제공합니다.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return this.closest('[role="dialog"]')
          ? new DOMRect(0, 0, 400, 400)
          : new DOMRect(20, 300, 120, 150);
      },
    );
    const first = memberNoticeDetailFixture.images[0];

    if (!first) {
      throw new Error('첨부 이미지 fixture가 필요합니다.');
    }
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () =>
        HttpResponse.json({
          ...memberNoticeDetailFixture,
          images: [first, { ...first, imageKey: 'second-photo', filename: '두 번째 사진.png' }],
        }),
      ),
    );
    window.history.replaceState({}, '', '/notices/2');
    renderStack({ reducedMotion: true });
    const detail = within(await waitForTopHeading('사용자 테스트 결과 제출'));
    const trigger = detail.getByRole('button', { name: `${first.filename} 전체보기` });
    const before = window.history.length;
    await user.click(trigger);
    const viewer = await screen.findByRole('dialog', { name: '이미지 전체보기' });
    await waitFor(() => expect(window.history.length).toBe(before + 1));
    await user.click(within(viewer).getByRole('button', { name: '다음 사진' }));
    expect(within(viewer).getByText('2 / 2')).toBeVisible();
    expect(window.history.length).toBe(before + 1);
    expect(window.location.pathname).toBe('/notices/2');
    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    await user.click(trigger);
    await user.click(await screen.findByRole('button', { name: '전체보기 뒤로가기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(detail.getByRole('button', { name: '뒤로가기' }));
    expect(await waitForTopHeading('게시판')).toBeTruthy();
  }, 15000);

  it('공지 본문 사진은 browser forward와 화면 재생성 뒤에도 복원된다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () =>
        HttpResponse.json({
          ...memberNoticeDetailFixture,
          contentMarkdown: '![본문 사진](https://images.example.com/body.png)',
        }),
      ),
    );
    window.history.replaceState({}, '', '/notices/2');
    const rendered = renderStack({ reducedMotion: true });
    const detail = within(await waitForTopHeading('사용자 테스트 결과 제출'));
    await user.click(detail.getByRole('button', { name: '본문 사진 전체보기' }));
    const viewer = await screen.findByRole('dialog', { name: '이미지 전체보기' });
    expect(within(viewer).getByText('1 / 2')).toBeVisible();

    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    window.history.forward();
    const restored = await screen.findByRole('dialog', { name: '이미지 전체보기' });
    expect(within(restored).getByText('1 / 2')).toBeVisible();

    rendered.unmount();
    renderStack({ reducedMotion: true });
    const remounted = await screen.findByRole('dialog', { name: '이미지 전체보기' });
    expect(within(remounted).getByText('1 / 2')).toBeVisible();
    await user.click(within(remounted).getByRole('button', { name: '전체보기 뒤로가기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }, 15000);

  it('Home 위에 Alerts를 push하고 뒤로가면 Home을 복원한다', async () => {
    const user = userEvent.setup();
    renderStack();

    await waitForTopHeading('홈');
    expect(document.title).toBe('홈 | YAPP+');
    expect(document.head.querySelectorAll('title')).toHaveLength(1);
    await user.click(screen.getByRole('link', { name: '알림' }));
    await waitFor(() => expect(window.location.pathname).toBe('/alerts'));
    expect(await waitForTopHeading('알림')).toBeTruthy();
    expect(document.title).toBe('알림 | YAPP+');
    expect(document.head.querySelectorAll('title')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: '뒤로가기' }));
    expect(await waitForTopHeading('홈')).toBeTruthy();
    await waitFor(() => expect(document.title).toBe('홈 | YAPP+'));
    expect(document.head.querySelectorAll('title')).toHaveLength(1);
  });

  it('Alerts에서 돌아오면 Home의 조회 조건과 URL query를 복원한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/?session=team&attendance=attended');
    renderStack();

    const homeScreen = within(await waitForTopHeading('홈'));
    expect(homeScreen.getByRole('heading', { name: '이번 주는 팀 세션이에요' })).toBeVisible();
    expect(homeScreen.getAllByText('출석').some(isVisible)).toBe(true);

    await user.click(homeScreen.getByRole('link', { name: '알림' }));
    expect(await waitForTopHeading('알림')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '뒤로가기' }));

    const restoredHome = within(await waitForTopHeading('홈'));
    expect(restoredHome.getByRole('heading', { name: '이번 주는 팀 세션이에요' })).toBeVisible();
    await waitFor(() => {
      expect(`${window.location.pathname}${window.location.search}`).toBe(
        '/?session=team&attendance=attended',
      );
    });
  });

  it('인앱 알림 전송이 실패해도 공지 상세로 이동한다', async () => {
    const user = userEvent.setup();
    const opened: AnalyticsEvent[] = [];
    window.history.replaceState({}, '', '/alerts');
    renderStack({
      reducedMotion: true,
      capture(event) {
        if (event.name === 'notification_opened') {
          opened.push(event);

          throw new Error('분석 전송 실패');
        }
      },
    });
    const alerts = within(await waitForTopHeading('알림'));
    const link = await alerts.findByRole('link', { name: /공지 알림: 새 공지가 올라왔어요/ });
    expect(opened).toEqual([]);
    await user.click(link);
    await waitFor(() => expect(window.location.pathname).toBe('/notices/2'));
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    expect(opened).toEqual([
      {
        name: 'notification_opened',
        properties: { channel: 'in_app', notification_id: '3', notification_type: 'POST' },
      },
    ]);
  });

  it('Alerts에서 다른 탭으로 이동하면 Alerts를 pop하고 탭을 replace한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/alerts');
    renderStack();

    const alertsScreen = within(await waitForTopHeading('알림'));
    await user.click(alertsScreen.getByRole('link', { name: /^게시판$/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/notices'));
    expect(await waitForTopHeading('게시판')).toBeTruthy();
  });

  it('알 수 없는 surface와 존재하지 않는 공지 ID는 실제 오류 화면을 표시한다', async () => {
    window.history.replaceState({}, '', '/unknown-surface');
    const notFoundRendered = renderStack();
    expect(await waitForTopHeading('페이지를 찾을 수 없어요')).toBeTruthy();
    notFoundRendered.unmount();

    window.history.replaceState({}, '', '/notices/missing');
    const rendered = renderStack();
    expect(await waitForTopHeading('앗, 오류가 발생했어요!')).toBeTruthy();
    expect(screen.getByText('잠시 후 다시 시도해 주세요.')).toBeInTheDocument();
    rendered.unmount();
  });

  it('공지 상세 조회 중 스켈레톤과 뒤로가기를 제공한다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, async () => {
        await delay('infinite');

        return HttpResponse.json(memberNoticeDetailFixture);
      }),
    );
    window.history.replaceState({}, '', '/notices/2');
    renderStack();

    expect(
      await screen.findByRole('region', { name: '공지 상세를 불러오고 있어요' }),
    ).toHaveAttribute('aria-busy', 'true');
    await user.click(screen.getByRole('button', { name: '뒤로가기' }));
    expect(await waitForTopHeading('게시판')).toBeTruthy();
  });

  it('Structured Activity의 오류 재시도가 Query 오류를 초기화하고 상세를 복구한다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () => new HttpResponse(null, { status: 500 })),
    );
    window.history.replaceState({}, '', '/notices/2');
    renderStack();
    await screen.findByRole('heading', { name: '앗, 오류가 발생했어요!' });

    server.use(
      http.get(`${apiBaseUrl}/api/posts/2`, () => HttpResponse.json(memberNoticeDetailFixture)),
    );
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await waitForTopHeading('사용자 테스트 결과 제출')).toBeTruthy();
    expect(
      screen.queryByRole('region', { name: '공지 상세를 불러오고 있어요' }),
    ).not.toBeInTheDocument();
  });

  it('공지 상세 URL 직접 진입은 Notices를 fallback stack에 복원한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/notices/1');
    const detailRendered = renderStack();

    const detailScreen = within(await waitForTopHeading('6주차 세션 안내'));
    await user.click(detailScreen.getByRole('button', { name: '뒤로가기' }));
    expect(await waitForTopHeading('게시판')).toBeTruthy();
    detailRendered.unmount();
  });

  it('출석 내역 직접 진입과 기존 mode query는 MY 복귀를 유지한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/my/attendance?mode=none');
    const rendered = renderStack();
    const attendance = within(await waitForTopHeading('출석 내역'));
    await user.click(attendance.getByRole('button', { name: '뒤로가기' }));
    expect(await screen.findByText('마이페이지')).toBeVisible();
    await waitFor(() => expect(window.location.pathname.replace(/\/+$/, '')).toBe('/my'));
    rendered.unmount();
  });

  it('출석 규칙 직접 진입은 Attendance를 fallback stack에 복원한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/my/attendance/rules');
    renderStack();

    const rulesScreen = within(await waitForTopHeading('출석 규칙'));
    await user.click(rulesScreen.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() =>
      expect(window.location.pathname.replace(/\/+$/, '')).toBe('/my/attendance'),
    );
    expect(await waitForTopHeading('출석 내역')).toBeTruthy();
  });

  it('선택 사진 없는 팀 사진 직접 진입은 내용을 만들지 않는다', async () => {
    window.history.replaceState({}, '', '/team-attendance/upload?sessionId=1');
    renderStack();

    expect(await waitForTopHeading('페이지를 찾을 수 없어요')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '인증 사진 제출하기' })).not.toBeInTheDocument();
  });

  it('가입 상태에 직접 진입한 뒤 뒤로가면 로그인 화면으로 돌아간다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/signup/status');
    renderStack();

    const statusScreen = within(await waitForTopHeading('운영진 승인을 기다리고 있어요...'));
    await user.click(statusScreen.getByRole('button', { name: '뒤로가기' }));
    await user.click(await screen.findByRole('button', { name: '로그인으로 돌아가기' }));
    await waitFor(() => expect(window.location.pathname.replace(/\/+$/, '')).toBe('/login'));

    const loginScreen = within(await waitForTopHeading(/당신의 작은 아이디어가/));
    await user.click(loginScreen.getByRole('button', { name: '애플로 계속하기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '앗, 오류가 발생했어요!' });
    expect(within(dialog).getByText(/YAPP\+ 앱에서 이용할 수 있어요/)).toBeInTheDocument();
  });

  it('완료·개발 경로와 reduced motion 셸을 실제 화면에 연결한다', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/signup/complete');
    const rendered = renderStack();
    const completeScreen = within(await waitForTopHeading('회원가입을 완료했어요!'));
    const start = completeScreen.getByRole('link', { name: '시작하기' });
    expect(start).toHaveAttribute('href', '/');
    expect(completeScreen.getByRole('main').querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    await user.click(start);
    expect(await waitForTopHeading('홈')).toBeTruthy();
    rendered.unmount();

    window.history.replaceState({}, '', '/dev/routes');
    const devRendered = renderStack();
    expect(await waitForTopHeading('개발용 화면 목록')).toBeTruthy();
    expect(screen.getByRole('link', { name: '가입 완료' })).toBeVisible();
    devRendered.unmount();

    window.history.replaceState({}, '', '/');
    const { Stack } = createStackflowApp({ reducedMotion: true });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={<div>로딩 중…</div>}>
          <Stack initialContext={{ platform: 'ios', reducedMotion: true }} />
        </Suspense>
      </QueryClientProvider>,
    );
    expect(await waitForTopHeading('홈')).toBeTruthy();
    expect(document.querySelector('[data-reduced-motion="true"]')).toBeInTheDocument();
  }, 15000);

  it('일정 직접 진입과 탭 복귀에서 실제 조회 목록을 유지한다', async () => {
    vi.stubEnv('VITE_API_MOCKING', 'true');
    window.history.replaceState({}, '', '/schedule');
    const user = userEvent.setup();
    renderStack();
    const schedule = within(await waitForTopHeading('일정'));
    expect(await schedule.findByRole('list', { name: '세션 일정 목록' })).toBeVisible();
    const titles = schedule.getAllByRole('article').map((article) => article.textContent);
    await user.click(screen.getByRole('tab', { name: /^홈$/ }));
    await waitForTopHeading('홈');
    await user.click(screen.getByRole('tab', { name: /^일정$/ }));
    const restored = within(await waitForTopHeading('일정'));
    expect(restored.getAllByRole('article').map((article) => article.textContent)).toEqual(titles);
    expect(window.location.pathname).toBe('/schedule');
  });

  it('가입 단계 뒤로가기는 이름 입력을 보존하고 이름 단계에서만 로그인으로 돌아간다', async () => {
    window.history.replaceState({}, '', '/signup');
    const user = userEvent.setup();
    renderStack();
    const signup = within(await waitForTopHeading('이름을 입력해 주세요'));
    const name = signup.getByRole('textbox', { name: '이름을 입력해 주세요' });
    await user.type(name, '김야뿌');
    await user.click(signup.getByRole('button', { name: '다음' }));

    const phoneScreen = within(await waitForTopHeading('휴대폰 번호를 입력해 주세요'));
    const phone = phoneScreen.getByRole('textbox', { name: '휴대폰 번호를 입력해 주세요' });
    expect(phone).toHaveFocus();
    await user.click(screen.getByRole('button', { name: '뒤로가기' }));

    const restoredName = await screen.findByRole('textbox', { name: '이름을 입력해 주세요' });
    expect(restoredName).toHaveValue('김야뿌');
    await user.click(screen.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() => expect(window.location.pathname).toBe('/login'));
  }, 15000);

  it('브라우저 뒤로가기도 가입 phone step에서 이름 step으로 돌아간다', async () => {
    window.history.replaceState({}, '', '/signup');
    const user = userEvent.setup();
    renderStack();
    const signup = within(await waitForTopHeading('이름을 입력해 주세요'));
    await user.type(signup.getByRole('textbox', { name: '이름을 입력해 주세요' }), '김야뿌');
    await user.click(signup.getByRole('button', { name: '다음' }));
    await screen.findByRole('textbox', { name: '휴대폰 번호를 입력해 주세요' });

    window.history.back();

    expect(await screen.findByRole('textbox', { name: '이름을 입력해 주세요' })).toHaveValue(
      '김야뿌',
    );
  }, 15000);

  it('전체 Stackflow Activity route를 등록한다', () => {
    expect(stackflowConfig.activities.map((activity) => activity.name)).toEqual([
      'Tabs',
      'AttendanceCode',
      'AttendanceReport',
      'TeamAttendanceGuide',
      'Alerts',
      'NoticeDetail',
      'Attendance',
      'AttendanceRules',
      'AttendanceComplete',
      'Settings',
      'TeamAttendanceGallery',
      'TeamAttendanceFeed',
      'TeamAttendanceUpload',
      'TeamAttendanceError',
      'Login',
      'LoginError',
      'Error',
      'Signup',
      'SignupStatus',
      'SignupComplete',
      'SignupUnregistered',
      'DevRoutes',
      'StudyDetail',
      'StudyCertCompose',
      'StudyCertDetail',
      'StudyCertEdit',
      'MoimPreview',
      'StudyDetailPreview',
      'StudyCertComposePreview',
      'StudyCertDetailPreview',
      'StudyCertEditPreview',
      'SettlementEdit',
      'SettlementStatus',
      'SettlementSend',
      'SettlementList',
      'HomeDiningPreview',
      'DiningSettlementPreview',
      'DiningList',
      'SettlementCreate',
      'DiningDetail',
      'DiningAttendance',
      'NotFound',
    ]);
  });
});

it('출석 시트를 뒤로가기로 닫고 다시 열면 입력을 초기화한다', async () => {
  window.history.replaceState({}, '', '/?session=team');
  const user = userEvent.setup();
  renderStack();
  const home = within(await waitForTopHeading('홈'));
  await user.click(home.getByRole('button', { name: '정기 세션 화면으로 전환' }));
  await user.click(home.getByRole('button', { name: '출석하기' }));
  const input = await screen.findByRole('textbox', { name: '출석 코드 1번째 자리' });
  await user.type(input, '7');
  await waitFor(() => expect(window.location.pathname).toBe('/attendance/code'));
  await waitFor(() =>
    expect(document.querySelector('[data-global-transition-state]')).toHaveAttribute(
      'data-global-transition-state',
      'enter-done',
    ),
  );
  window.history.back();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/');
  await user.click(home.getByRole('button', { name: '출석하기' }));
  expect(await screen.findByRole('textbox', { name: '출석 코드 1번째 자리' })).toHaveValue('');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/');
}, 15000);

it('기존 보고의 단계별 뒤로가기는 초안을 보존하고 조회 원본으로 돌아간다', async () => {
  window.history.replaceState({}, '', '/attendance/report');
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: { ...currentWeekFixture.session, date: '2099-11-07', startTime: '13:30:00' },
      }),
    ),
    http.get(`${apiBaseUrl}/api/attendance-reports/current-week`, () =>
      HttpResponse.json({
        reportId: 42,
        types: ['LATE'],
        type: 'LATE',
        reason: '기존 사유',
        submittedAt: null,
      }),
    ),
  );
  const user = userEvent.setup();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  renderStack({ native: true, reducedMotion: true, capture });
  const dialog = await screen.findByRole(
    'dialog',
    { name: '보고한 출결 사유예요' },
    { timeout: 5000 },
  );
  dialog.style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '다시 보고하기' }));
  await user.click(await screen.findByRole('button', { name: '다음' }));
  const reason = await screen.findByRole('textbox', { name: '사유' });
  await user.clear(reason);
  await user.type(reason, '새 사유');
  await user.click(screen.getByRole('button', { name: '이전' }));
  await waitFor(() => expect(screen.getByRole('checkbox', { name: '지각' })).toBeChecked());
  window.history.back();
  expect(await screen.findByText('기존 사유')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 보고하기' }));
  await user.click(await screen.findByRole('button', { name: '다음' }));
  expect(await screen.findByRole('textbox', { name: '사유' })).toHaveValue('새 사유');
  expect(
    capture.mock.calls
      .map(([event]) => event)
      .filter(({ name }) => name.startsWith('attendance_report_')),
  ).toEqual([
    {
      name: 'attendance_report_reviewed',
      properties: { session_id: String(currentWeekFixture.session.sessionId) },
    },
    {
      name: 'attendance_report_form_viewed',
      properties: { session_id: String(currentWeekFixture.session.sessionId), is_edit: true },
    },
    {
      name: 'attendance_report_step_completed',
      properties: {
        session_id: String(currentWeekFixture.session.sessionId),
        is_edit: true,
        step: 'type',
      },
    },
  ]);
}, 15000);

it.each([
  ['앨범에서 선택하기', 'library'],
  ['직접 사진 찍기', 'camera'],
] as const)(
  '반려 결과에서 %s 취소·재선택·재제출·홈 복귀를 연결한다',
  async (label, source) => {
    localStorage.clear();
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_MOCKING', 'false');
    photoBridge.pick.mockResolvedValueOnce({ status: 'CANCELLED' }).mockResolvedValueOnce({
      status: 'SUCCESS',
      photo: {
        filename: 'team-attendance.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 4,
        width: 1,
        height: 1,
        base64: '/9j/2Q==',
      },
    });
    let submitted = false;
    let uploadedBytes = 0;
    const requests: string[] = [];
    const submitBody = vi.fn<(body: unknown) => void>();
    const endpoint = `${apiBaseUrl}/api/sessions/42/team-attendance-photos`;
    const teamSession = {
      ...currentWeekFixture.session,
      sessionId: 42,
      type: 'TEAM',
      date: koreanDateString(Date.now()),
      endDate: koreanDateString(Date.now()),
      dayOfWeek: 'THURSDAY',
      startTime: '00:00',
      endTime: '23:59:59',
    };
    server.use(
      http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
        HttpResponse.json({ generationId: 28, generationNumber: 28, sessions: [teamSession] }),
      ),
      http.get(`${apiBaseUrl}/api/attendance-history`, () =>
        HttpResponse.json({
          summary: { totalSessionCount: 1, startedSessionCount: 1 },
          nextCursor: null,
          items: [
            {
              sessionId: 42,
              sessionName: '팀 세션',
              attendanceDetails: ['UNDECIDED'],
              staffDecisionStatus: submitted ? 'PENDING' : 'REJECTED',
            },
          ],
        }),
      ),
      http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
        HttpResponse.json({
          ...currentWeekFixture,
          weekStartDate: teamSession.date,
          weekEndDate: koreanDateString(Date.now() + 6 * 86_400_000),
          session: {
            ...teamSession,
            attendanceStatus: submitted ? 'PENDING_APPROVAL' : 'REJECTED',
            canSubmitTeamPhoto: !submitted,
          },
        }),
      ),
      http.get(endpoint, () =>
        HttpResponse.json({
          photo: submitted
            ? {
                photoId: 1,
                teamId: 1,
                teamName: 'Web 팀',
                status: 'PENDING',
                imageUrl: null,
                imageUrlExpiresAt: null,
                rejectionReason: null,
                uploadedAt: '2026-11-24T05:00:00Z',
                uploadedTime: '14:00',
                submittedAt: '2026-11-24T05:00:00Z',
                uploader: { userId: 1, name: '김야뿌' },
                selectedMemberCount: 2,
                selectedMe: true,
              }
            : {
                photoId: 200,
                teamId: 1,
                teamName: 'Web 팀',
                status: 'REJECTED',
                imageUrl: null,
                imageUrlExpiresAt: null,
                rejectionReason: null,
                uploadedAt: '2026-11-26T05:00:00Z',
                uploadedTime: '14:00',
                submittedAt: '2026-11-26T05:00:00Z',
                uploader: { userId: 1, name: '김야뿌' },
                selectedMemberCount: 2,
                selectedMe: true,
              },
        }),
      ),
      http.post(`${endpoint}/presign`, () => {
        requests.push('presign');

        return HttpResponse.json({
          imageKey: 'test-image',
          uploadUrl: 'https://storage.test/team-photo',
          signedHeaders: { 'Content-Type': 'image/jpeg' },
          expiresAt: '2026-11-24T05:05:00Z',
        });
      }),
      http.put('https://storage.test/team-photo', async ({ request }) => {
        uploadedBytes = (await request.arrayBuffer()).byteLength;
        requests.push('put');

        return new HttpResponse(null, { status: 200 });
      }),
      http.post(endpoint, async ({ request }) => {
        requests.push('submit');
        submitBody(await request.json());
        submitted = true;

        return HttpResponse.json(
          { photoId: 1, submittedAt: '2026-11-24T05:00:00Z', status: 'PENDING' },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    const events: AnalyticsEvent[] = [];
    renderStack({
      native: true,
      staleTime: Infinity,
      capture(event) {
        if (event.name.startsWith('team_cert_')) {
          events.push(event);

          // 전송 오류가 사진 선택이나 접수 완료 화면 전환을 막지 않아야 한다.
          throw new Error('전송 실패');
        }
      },
    });
    const result = await screen.findByRole(
      'dialog',
      { name: '팀 세션 인증이 반려됐어요' },
      { timeout: 5000 },
    );
    await waitFor(() =>
      expect(localStorage.getItem('yapp-plus:team-attendance:shown:v2:1')).toContain('200'),
    );
    result.style.transform = 'none';
    await user.click(within(result).getByRole('button', { name: '다시 업로드하기' }));
    await waitFor(() => expect(window.location.pathname).toBe('/team-attendance/guide'));

    // happy-dom은 Drawer의 기본 transform을 계산하지 않는다.
    (await screen.findByRole('dialog')).style.transform = 'none';
    await user.click(await screen.findByRole('button', { name: label }));
    await waitFor(() => expect(photoBridge.pick).toHaveBeenCalledTimes(1));
    expect(window.location.pathname).toBe('/team-attendance/guide');
    const started = { name: 'team_cert_started', properties: { session_id: '42' } };
    expect(events).toStrictEqual([started]);
    await user.click(await screen.findByRole('button', { name: label }));
    await screen.findByRole('form', { name: '팀 인증 사진 제출' });
    expect(events).toStrictEqual([started, started]);
    expect(photoBridge.pick).toHaveBeenNthCalledWith(2, { source });
    expect(requests).toEqual([]);
    expect(screen.getByRole('checkbox', { name: /김야뿌/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /김야뿌/ })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /강야뿌/ }));
    await user.click(screen.getByRole('button', { name: '인증 사진 제출하기' }));
    await waitFor(() => expect(requests).toEqual(['presign', 'put', 'submit']));
    await waitFor(() =>
      expect(document.querySelector('[data-global-transition-state]')).toHaveAttribute(
        'data-global-transition-state',
        'enter-done',
      ),
    );
    expect(await screen.findByRole('heading', { name: '인증 사진을 올렸어요!' })).toBeVisible();
    expect(requests).toEqual(['presign', 'put', 'submit']);
    expect(uploadedBytes).toBe(4);
    expect(submitBody).toHaveBeenCalledExactlyOnceWith({
      imageKey: 'test-image',
      selectedMembershipIds: [2, 1],
    });
    await user.click(screen.getByRole('link', { name: '확인' }));
    const returnedHome = within(await waitForTopHeading('홈'));
    expect(await returnedHome.findByText('운영진이 확인하고 있어요')).toBeVisible();
    const minutesFromStart: unknown = expect.any(Number);
    expect(events).toStrictEqual([
      started,
      started,
      {
        name: 'team_cert_submitted',
        properties: {
          session_id: '42',
          team_id: '1',
          tagged_member_count: 2,
          team_size: 2,
          is_resubmission: true,
          minutes_from_start: minutesFromStart,
        },
      },
    ]);
    expect(
      screen.queryByRole('dialog', { name: '팀 세션 인증이 반려됐어요' }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem('yapp-plus:team-attendance:shown:v2:1')).toContain('200');
    localStorage.clear();
    expect(
      returnedHome.queryByRole('button', { name: '인증 사진 업로드하기' }),
    ).not.toBeInTheDocument();
  },
  15000,
);

it('팀원 조회 실패는 사진 선택을 유지한 채 화면 안 오류 UI로 교체하고 수동 재시도로 폼을 연다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  photoBridge.pick.mockResolvedValue({
    status: 'SUCCESS',
    photo: {
      filename: 'team-attendance.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 4,
      width: 1,
      height: 1,
      base64: '/9j/2Q==',
    },
  });
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: {
          ...currentWeekFixture.session,
          sessionId: 42,
          type: 'TEAM',
          attendanceStatus: 'AVAILABLE',
          canSubmitTeamPhoto: true,
        },
      }),
    ),
    http.get(`${apiBaseUrl}/api/sessions/42/team-members`, () =>
      HttpResponse.json({ code: 'UNAVAILABLE' }, { status: 500 }),
    ),
  );
  const user = userEvent.setup();
  renderStack({ native: true, staleTime: Infinity });
  const home = within(await waitForTopHeading('홈'));
  await user.click(await home.findByRole('button', { name: '인증 사진 업로드하기' }));
  (await screen.findByRole('dialog')).style.transform = 'none';
  await user.click(await screen.findByRole('button', { name: '앨범에서 선택하기' }));

  expect(await screen.findByRole('heading', { name: '팀원을 불러오지 못했어요' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '팀 세션 인증' })).toBeVisible();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
  expect(screen.queryByRole('form', { name: '팀 인증 사진 제출' })).not.toBeInTheDocument();
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/42/team-members`, async () => {
      await pending;

      return HttpResponse.json(teamMembers);
    }),
  );
  await user.click(screen.getByRole('button', { name: '팀원 다시 확인' }));
  expect(await screen.findByRole('region', { name: '팀원을 불러오고 있어요' })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  const previewUrl = screen.getByAltText('선택한 팀 인증 사진').getAttribute('src');
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  release?.();
  expect(await screen.findByRole('form', { name: '팀 인증 사진 제출' })).toBeVisible();
  expect(screen.getByAltText('선택한 팀 인증 사진')).toHaveAttribute('src', previewUrl);
});

it('팀 안내 시트는 사진 도구를 열기 전까지 홈 위에 유지한다', async () => {
  window.history.replaceState({}, '', '/?session=team');
  const user = userEvent.setup();
  renderStack();
  const home = within(await waitForTopHeading('홈'));
  await user.click(home.getByRole('button', { name: '인증 사진 올리기' }));
  await screen.findByRole('button', { name: '앨범에서 선택하기' });
  await waitFor(() => expect(window.location.pathname).toBe('/team-attendance/guide'));
  await waitFor(() =>
    expect(document.querySelector('[data-global-transition-state]')).toHaveAttribute(
      'data-global-transition-state',
      'enter-done',
    ),
  );
  window.history.back();
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}, 15000);

it('출결 보고 시트에서 실제 제출하면 홈으로 돌아가고 알림을 표시한다', async () => {
  const user = userEvent.setup();
  const sessionTimestamp = Date.now() + 86_400_000;
  const weekStartDate = koreanDateString(sessionTimestamp);
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        weekStartDate,
        weekEndDate: koreanDateString(sessionTimestamp + 6 * 86_400_000),
        session: {
          ...currentWeekFixture.session,
          date: weekStartDate,
          startTime: '23:59:59',
        },
      }),
    ),
  );
  window.history.replaceState({}, '', '/attendance/report');
  renderStack({ native: true });
  await user.click(await screen.findByRole('checkbox', { name: '결석' }, { timeout: 5000 }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.type(await screen.findByRole('textbox', { name: '사유' }), '개인 일정');
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  expect(await screen.findByText('출결 보고를 완료했어요')).toBeVisible();
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  await user.click(screen.getByRole('button', { name: '확인' }));
  await waitFor(() => expect(screen.queryByText('출결 보고를 완료했어요')).not.toBeInTheDocument());
});

it('일반 브라우저의 출결 보고 직접 진입은 목업 설정과 무관하게 로그인 안내를 표시한다', async () => {
  window.history.replaceState({}, '', '/attendance/report');
  renderStack();
  expect(
    await screen.findByText('YAPP+ 앱에 로그인한 후 사전 출결 보고를 할 수 있어요.'),
  ).toBeVisible();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

it('일반 브라우저의 출석 시트 직접 진입에서는 로그인 안내와 비활성 제출을 제공한다', async () => {
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/attendance/code');
  renderStack();
  expect(await screen.findByText('앱에 로그인한 후 출석해 주세요.')).toBeVisible();
  expect(screen.getByRole('button', { name: '확인' })).toBeDisabled();
});

it.each([
  { dev: true, mocking: 'false' },
  { dev: false, mocking: 'true' },
])('대상과 선택 사진 없는 팀 사진 URL은 환경에 관계없이 차단한다: %j', async ({ dev, mocking }) => {
  vi.stubEnv('DEV', dev);
  vi.stubEnv('VITE_API_MOCKING', mocking);
  window.history.replaceState({}, '', '/team-attendance/upload');
  renderStack();
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByRole('button', { name: '인증 사진 선택' })).not.toBeInTheDocument();
});

it.each(['/team-attendance/complete', '/team-attendance/error', '/team-attendance/guide'])(
  '대상·접수 정보 없는 경로 또는 개발용 오류 화면은 운영에서 차단한다: %s',
  async (path) => {
    vi.stubEnv('DEV', false);
    window.history.replaceState({}, '', path);
    renderStack();
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  },
);

it('접수 정보 없는 완료 URL은 성공을 표시하지 않는다', async () => {
  window.history.replaceState({}, '', '/team-attendance/complete');
  renderStack();
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByText('인증 사진을 올렸어요!')).not.toBeInTheDocument();
});

it('팀 인증 안내는 촬영 권한 거절 시 실패 안내와 분류만 기록한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/team-attendance/guide?sessionId=42');
  photoBridge.pick.mockResolvedValue({
    status: 'ERROR',
    code: 'PERMISSION_DENIED',
    canAskAgain: true,
  });
  const events: AnalyticsEvent[] = [];
  renderStack({ native: true, capture: (event) => events.push(event) });
  expect(await screen.findByRole('button', { name: '앨범에서 선택하기' })).toBeEnabled();
  expect(screen.getByRole('button', { name: '직접 사진 찍기' })).toBeEnabled();
  screen.getByRole('dialog').style.transform = 'none';
  await user.click(screen.getByRole('button', { name: '직접 사진 찍기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('카메라 접근을 허용해 주세요');
  expect(events.filter(({ name }) => name.startsWith('team_cert_'))).toStrictEqual([
    { name: 'team_cert_started', properties: { session_id: '42' } },
    { name: 'team_cert_upload_failed', properties: { error_type: 'permission_denied' } },
  ]);
});

it.each([
  { native: false, staticMode: 'false' },
  { native: true, staticMode: 'true' },
])(
  '로그인하지 않은 브라우저 또는 정적 모드는 팀 안내 직접 진입을 차단한다: %j',
  async ({ native, staticMode }) => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_MOCKING', 'false');
    vi.stubEnv('VITE_STATIC_CONTENT', staticMode);
    window.history.replaceState({}, '', '/team-attendance/guide?sessionId=42');
    renderStack({ native });
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
    expect(screen.queryByRole('button', { name: '앨범에서 선택하기' })).not.toBeInTheDocument();
  },
);

it('운영 로그인 상태여도 접수 정보 없는 완료 단계는 성공을 표시하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/team-attendance/upload?sessionId=42&stage=complete');
  renderStack({ native: true });
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByText('인증 사진을 올렸어요!')).not.toBeInTheDocument();
});

it('프로덕션 회원은 커뮤니티 탭과 기존 직접 진입 주소를 사용할 수 있다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dining');
  renderStack({ native: true });
  await screen.findByRole('tablist', { name: '주요 메뉴' });
  await waitFor(() => expect(window.location.pathname).toBe('/dining'));
  expect(screen.getByRole('tab', { name: '커뮤니티' })).toBeVisible();
  expect(screen.getByRole('tab', { name: '홈' })).toBeVisible();
});

it('모임 URL을 복원하고 하단 메뉴를 오가며 선택을 유지한다', async () => {
  const user = userEvent.setup();
  const diningRequests = vi.fn<() => Response>(() =>
    HttpResponse.json({ items: [], nextCursor: null }),
  );
  server.use(http.get(`${apiBaseUrl}/api/afterparties`, diningRequests));
  window.history.replaceState({}, '', '/dining?tab=moim');
  renderStack({ reducedMotion: true });
  expect(await screen.findByRole('radio', { name: '전체' }, { timeout: 10000 })).toBeChecked();
  expect(diningRequests).not.toHaveBeenCalled();
  expect(screen.getByRole('tab', { name: '모임' })).toHaveAttribute('aria-selected', 'true');
  await user.click(screen.getByRole('tab', { name: '홈' }));
  await user.click(screen.getByRole('tab', { name: '커뮤니티' }));
  await waitFor(() => expect(window.location.search).toBe('?tab=moim'));
  expect(screen.getByRole('radio', { name: '전체' })).toBeChecked();
  await user.click(screen.getByRole('tab', { name: '뒤풀이' }));
  await waitFor(() => expect(window.location.search).toBe(''));
});

it('모임 검수 직접 진입은 개발 목록을 부모로 복원하고 메뉴에서 다시 진입한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dev/moim');
  renderStack({ reducedMotion: true });
  let preview = within(await waitForTopHeading('모임 개발 검수'));
  await user.click(preview.getByRole('radio', { name: '빈 데이터' }));
  act(() => window.history.back());
  const menu = within(await waitForTopHeading('개발용 화면 목록'));
  const entry = menu.getByRole('link', { name: '모임 개발 검수' });
  expect(entry.getAttribute('href')?.replace(/\/$/, '')).toBe('/dev/moim');
  await user.click(entry);
  preview = within(await waitForTopHeading('모임 개발 검수'));
  expect(preview.getByRole('radio', { name: '소모임 참여자' })).toBeChecked();
  await user.click(preview.getByRole('link', { name: '개발용 화면 목록으로' }));
  await waitForTopHeading('개발용 화면 목록');
  await waitFor(() => expect(window.location.pathname).toBe('/dev/routes'));
});

it('알 수 없는 커뮤니티 탭은 뒤풀이를 기본으로 사용한다', async () => {
  window.history.replaceState({}, '', '/dining?tab=unknown');
  renderStack({ reducedMotion: true });
  expect(await screen.findByRole('tab', { name: '뒤풀이' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await waitFor(() => expect(window.location.search).toBe(''));
});

it('프로덕션 뒤풀이 상세 직접 진입도 목록으로 복귀한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', '/dining/1?source=home_banner');
  const events: AnalyticsEvent[] = [];
  renderStack({ native: true, reducedMotion: true, capture: (event) => events.push(event) });
  const detail = within(await waitForTopHeading('참석 여부'));
  const views = () => events.filter((event) => event.name === 'dining_viewed');
  await waitFor(() => expect(views()).toHaveLength(1));
  expect(views()[0]?.properties).not.toHaveProperty('source');
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining'));
  expect(screen.getByRole('tab', { name: '커뮤니티' })).toBeVisible();
  expect(screen.getByRole('tab', { name: '홈' })).toBeVisible();
  await user.click(await screen.findByRole('heading', { name: '세션 뒤풀이' }));
  await waitFor(() => expect(views().at(-1)?.properties?.source).toBe('community_list'));
  expect(window.location.search).toBe('');
});

it('회식 신청 직접 진입은 실제 상세를 조회하고 뒤로가면 부모 상세로 복귀한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        afterpartyId: 42,
        title: 'API 회식',
        content: '회식 안내',
        startsAt: '2026-12-01T10:00:00Z',
        deadline: '2026-11-30T12:00:00Z',
        state: 'OPEN',
        response: 'UNANSWERED',
        hyperlink: null,
        settlementOpen: false,
        attendingCount: null,
      }),
    ),
  );
  window.history.replaceState({}, '', '/dining/42/attendance');
  renderStack();
  const view = within(await waitForDiningSheet());
  expect(await view.findByText(/기한이 지났어요/)).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(window.location.pathname).toBe('/dining/42'));
  const detail = within(await waitForTopHeading('참석 여부'));
  expect(detail.getByRole('heading', { name: 'API 회식' })).toBeVisible();
  expect(detail.queryByRole('button', { name: '제출하기' })).not.toBeInTheDocument();
});

it('정산 개발 화면에서 건수를 바꿔도 실제 회식 경로에 시나리오를 넣지 않는다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dev/dining-settlement');
  renderStack();
  expect(await screen.findByText('아직 정산이 없어요')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '2건' }));
  expect(await screen.findByRole('heading', { name: '최야뿌님 정산' })).toBeVisible();
  expect(window.location.pathname).toBe('/dev/dining-settlement');
});

it('운영에서는 정산 개발 화면을 노출하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dev/dining-settlement');
  renderStack({ native: true });
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByRole('radio', { name: '2건' })).not.toBeInTheDocument();
});

it('운영 홈 배너에서 투표하고 돌아와도 배너를 유지하며 다시 누르면 응답 결과를 보여준다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  const events: AnalyticsEvent[] = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private notify: (entries: { intersectionRatio: number }[]) => void) {}
      observe(target: Element) {
        if (target.matches('a')) {
          this.notify([{ intersectionRatio: 1 }]);
        }
      }

      disconnect() {}
      unobserve() {}
    },
  );
  renderStack({
    native: true,
    reducedMotion: true,
    staleTime: Infinity,
    capture: (event) => {
      if (event.name.startsWith('dining_')) {
        events.push(event);

        throw new Error('분석 전송 실패');
      }
    },
  });
  const banner = await screen.findByRole(
    'link',
    { name: '세션 뒤풀이 투표하기' },
    { timeout: 5000 },
  );
  expect(banner.getAttribute('href')?.replace(/\/$/, '')).toBe('/dining/1');
  banner.focus();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(window.location.pathname).toBe('/dining/1'));
  let detail = within(await waitForTopHeading('참석 여부'));
  await user.click(detail.getByRole('radio', { name: '참석' }));
  await user.click(detail.getByRole('button', { name: '제출하기' }));
  expect(await detail.findByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  expect(events.map((event) => event.name)).toEqual([
    'dining_banner_viewed',
    'dining_banner_clicked',
    'dining_viewed',
    'dining_rsvp_submitted',
  ]);
  expect(events[2]?.properties).toEqual({
    dining_id: '1',
    source: 'home_banner',
    survey_status: 'OPEN',
    has_responded: false,
    can_respond: true,
  });
  const hoursBeforeClose: unknown = expect.any(Number);
  expect(events[3]?.properties).toEqual({
    dining_id: '1',
    response: 'ATTENDING',
    is_edit: false,
    hours_before_close: hoursBeforeClose,
  });
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  await user.click(await screen.findByRole('link', { name: '세션 뒤풀이 투표하기' }));
  detail = within(await waitForTopHeading('참석 여부'));
  expect(await detail.findByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  expect(detail.queryByRole('button', { name: '제출하기' })).not.toBeInTheDocument();
  expect(detail.getByRole('link', { name: '수정' })).toBeVisible();
  expect(
    events
      .filter((event) => event.name === 'dining_banner_viewed')
      .map((event) => event.properties),
  ).toEqual([
    { dining_id: '1', has_responded: false },
    { dining_id: '1', has_responded: true },
  ]);
  expect(events.filter((event) => event.name === 'dining_rsvp_submitted')).toHaveLength(1);
});

it('홈 회식 배너는 기존 상세로 이동하고 뒤로가면 홈 미리보기로 돌아온다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dev/home-dining');
  renderStack();
  const link = await screen.findByRole('link', { name: '세션 뒤풀이 투표하기' });
  await user.click(link);
  await waitFor(() => expect(window.location.pathname).toBe('/dining/1'));
  const detail = within(await waitForTopHeading('참석 여부'));
  expect(detail.getByRole('heading', { name: '세션 뒤풀이' })).toBeVisible();
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dev/home-dining'));
});

it('운영에서는 홈 배너 개발 입력을 노출하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dev/home-dining');
  renderStack({ native: true });
  expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByRole('link', { name: '세션 뒤풀이 투표하기' })).not.toBeInTheDocument();
});

it('정산 명단 직접 진입과 개발 등록 링크가 같은 화면을 열고 상세로 복귀한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const first = renderStack();
  const roster = within(await waitForTopHeading('정산할 사람'));
  expect(await roster.findByRole('checkbox', { name: '서야뿌' })).toBeVisible();
  await user.click(roster.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  first.unmount();
  window.history.replaceState({}, '', '/dev/dining-settlement');
  renderStack();
  await user.click(await screen.findByRole('link', { name: '정산 추가하기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3/settlements/new'));
  expect(await screen.findByRole('checkbox', { name: '서야뿌' })).toBeVisible();
});

it('운영 로그인 회원은 정산 명단을 열고 상세로 복귀한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_MOCKING', 'false');
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  renderStack({ native: true });
  const page = within(await waitForTopHeading('정산할 사람'));
  expect(await page.findByRole('checkbox', { name: '서야뿌' })).toBeVisible();
  await user.click(page.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
});

it('정산 후보 조회에 실패한 채 나가면 작성 시작과 이탈을 기록하지 않는다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/3/settlement-participants`,
      () => new HttpResponse(null, { status: 503 }),
    ),
  );
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const events: string[] = [];
  renderStack({ capture: (event) => events.push(event.name) });
  const roster = within(await waitForTopHeading('정산할 사람'));
  await roster.findByRole('button', { name: '다시 시도' });
  await user.click(roster.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  expect(events.filter((name) => name.startsWith('settlement_create_'))).toEqual([]);
});

it('정산 금액 step에서 browser back으로 명단에 돌아와도 입력 초안을 유지한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const events: AnalyticsEvent[] = [];
  renderStack({ capture: (event) => events.push(event) });
  const roster = within(await waitForTopHeading('정산할 사람'));
  await user.click(await roster.findByRole('checkbox', { name: '서야뿌' }));
  await user.click(roster.getByRole('button', { name: '다음' }));
  const amount = within(await waitForTopHeading('정산하기'));
  await user.type(amount.getByRole('textbox', { name: '총 금액' }), '2400');
  act(() => window.history.back());
  const restored = within(await waitForTopHeading('정산할 사람'));
  expect(restored.getByRole('checkbox', { name: '서야뿌' })).toBeChecked();
  await user.click(restored.getByRole('button', { name: '다음' }));
  const again = within(await waitForTopHeading('정산하기'));
  expect(again.getByRole('textbox', { name: '총 금액' })).toHaveValue('2400');
  expect(again.getByRole('textbox', { name: '1인 당 금액' })).toHaveValue('1200');
  await user.click(again.getByRole('button', { name: '뒤로가기' }));
  const last = within(await waitForTopHeading('정산할 사람'));
  const abandoned = () => events.filter((event) => event.name === 'settlement_create_abandoned');
  expect(abandoned()).toEqual([]);
  await user.click(last.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  expect(abandoned()).toEqual([
    {
      name: 'settlement_create_abandoned',
      properties: { dining_id: '3', is_edit: false, step: 'amount' },
    },
  ]);
});

it('변경한 정산 명단에서도 browser back으로 확인 없이 상세로 돌아간다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dining/3/settlements/new');
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  renderStack({ capture, reducedMotion: true });
  const roster = within(await waitForTopHeading('정산할 사람'));
  await user.click(await roster.findByRole('checkbox', { name: '서야뿌' }));
  act(() => window.history.back());
  await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
  expect(screen.queryByRole('dialog', { name: '정산 작성을 그만둘까요?' })).not.toBeInTheDocument();
  expect(capture).toHaveBeenCalledWith({
    name: 'settlement_create_abandoned',
    properties: { dining_id: '3', is_edit: false, step: 'roster' },
  });
});

it('수정 명단에서 돌아가도 확정·이탈을 기록하지 않고 실제 종료 때 명단 도달을 기록한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/4/7/edit');
  const events: AnalyticsEvent[] = [];
  renderStack({
    capture: (event) => {
      if (
        event.name === 'settlement_create_abandoned' ||
        event.name === 'settlement_roster_confirmed'
      ) {
        events.push(event);

        throw new Error('분석 전송 실패');
      }
    },
  });
  const edit = within(await waitForTopHeading('정산 수정'));
  await user.click(await edit.findByRole('button', { name: /정산할 사람/ }));
  const roster = within(await waitForTopHeading('정산할 사람'));
  await roster.findByRole('combobox', { name: '기수' });
  await user.click(roster.getByRole('button', { name: '뒤로가기' }));
  await waitForTopHeading('정산 수정');
  expect(events).toEqual([]);
  act(() => window.history.back());
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements/4/7'));
  expect(events).toEqual([
    {
      name: 'settlement_create_abandoned',
      properties: { dining_id: '4', is_edit: true, step: 'roster' },
    },
  ]);
});

it.each([false, true])(
  '증빙 첨부 %s인 정산을 등록하면 완료 안내와 현황을 표시하고 수정 후에도 사진을 유지한다',
  async (withProof) => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:settlement-proof');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    window.history.replaceState({}, '', '/dining/3/settlements/new');
    const events: string[] = [];
    renderStack({
      capture: (event) => {
        if (event.name.startsWith('settlement_') && event.name !== 'settlement_status_viewed') {
          events.push(event.name);

          throw new Error('분석 전송 실패');
        }
      },
    });
    const user = userEvent.setup();
    const roster = within(await waitForTopHeading('정산할 사람'));
    await user.click(await roster.findByRole('checkbox', { name: '서야뿌' }));
    await user.click(roster.getByRole('button', { name: '다음' }));
    const amount = within(await waitForTopHeading('정산하기'));
    await user.type(amount.getByRole('textbox', { name: '총 금액' }), '2400');
    await user.click(amount.getByRole('button', { name: '은행 선택: 미선택' }));

    // happy-dom은 Drawer의 transform 계산을 구현하지 않으므로 키보드 선택으로 연결을 검증합니다.
    (await screen.findByRole('button', { name: '토스뱅크' })).focus();
    await user.keyboard('{Enter}');
    await user.type(amount.getByRole('textbox', { name: '계좌번호' }), '001-234');
    await user.type(amount.getByRole('textbox', { name: '예금주' }), '김야뿌');

    if (withProof) {
      await user.upload(
        amount.getByLabelText('증빙 사진 선택'),
        new File(['receipt'], 'receipt.png', { type: 'image/png' }),
      );
    }
    expect(amount.queryByText('대표 사진') !== null).toBe(withProof);
    await user.click(amount.getByRole('button', { name: '정산 요청하기 (1명)' }));
    expect(await screen.findByText('1명에게 정산을 요청했어요.')).toBeVisible();
    await waitFor(() => expect(window.location.pathname).toBe('/dining/3'));
    const detail = within(await waitForTopHeading('참석 여부'));
    const list = within(await detail.findByRole('list', { name: '정산 목록' }));
    expect(list.getByRole('heading', { name: '김야뿌님 정산' })).toBeVisible();
    expect(list.getByText('총 2명')).toBeVisible();
    expect(list.getByText('1,200원')).toBeVisible();
    await user.click(list.getByRole('link', { name: '김야뿌님 정산' }));
    const status = within(await waitForTopHeading('정산 현황'));
    expect(await status.findByText('1,200원 남았어요')).toBeVisible();
    expect(status.queryByRole('button', { name: '증빙 사진 1 크게 보기' }) !== null).toBe(
      withProof,
    );
    await user.click(status.getByRole('link', { name: '수정' }));
    const edit = within(await waitForTopHeading('정산 수정'));
    const total = await edit.findByRole('textbox', { name: '총 금액' });
    expect(total).toHaveValue('2400');
    await user.clear(total);
    await user.type(total, '3600');
    await user.click(edit.getByRole('button', { name: '수정하기' }));
    const updated = within(await waitForTopHeading('정산 현황'));
    expect(await updated.findByText('1,800원 남았어요')).toBeVisible();
    expect(updated.queryByRole('button', { name: '증빙 사진 1 크게 보기' }) !== null).toBe(
      withProof,
    );
    expect(events).toEqual([
      'settlement_create_started',
      'settlement_roster_confirmed',
      'settlement_created',
      'settlement_edit_started',
      'settlement_edited',
    ]);
  },
);

it('송금 상세 직접 진입에서 상태를 변경하고 보낼 돈 목록으로 복귀한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/my/settlements/1');
  renderStack();
  const first = within(
    await screen.findByRole('region', { name: '이야뿌님 정산' }, { timeout: 5000 }),
  );
  const page = within(await waitForTopHeading('뒤풀이 정산'));
  await user.click(first.getByRole('button', { name: '송금했어요' }));
  expect(await screen.findByText('1 / 2 완료')).toBeVisible();
  await user.click(page.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/my/settlements'));
});

it.each([
  { path: '/my/settlements/4', title: '뒤풀이 정산' },
  { path: '/my/settlements/4/5', title: '정산 현황' },
  { path: '/my/settlements/4/7/edit', title: '정산 수정' },
])('운영 정산 직접 진입도 인증 안내를 유지한다: $path', async ({ path, title }) => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', path);
  renderStack();
  expect(
    (
      await screen.findAllByText(
        path.endsWith('/edit')
          ? 'YAPP+ 앱에 로그인한 후 정산을 수정할 수 있어요.'
          : 'YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요.',
      )
    ).length,
  ).toBeGreaterThan(0);
  await waitForTopHeading(title);
  expect(screen.queryByRole('button', { name: '송금했어요' })).not.toBeInTheDocument();
});

it.each([
  { path: '/my/settlements/1', title: '뒤풀이 정산', content: '이야뿌님 정산' },
  { path: '/my/settlements/4/5', title: '정산 현황', content: '내 정산' },
  { path: '/my/settlements/4/7/edit', title: '정산 수정', content: '총 금액' },
])('운영 로그인 회원은 정산 화면을 연다: $path', async ({ path, title, content }) => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', path);
  renderStack({ native: true });
  expect(await screen.findByText(content)).toBeVisible();
  await waitForTopHeading(title);
});

it('홈의 제출 사진은 browser back·상단 뒤로가기로 뷰어만 닫고 같은 홈을 유지한다', async () => {
  const user = userEvent.setup();
  const photo = {
    ...fakeUserTeamPhotoDetailResponse(),
    photoId: 123,
    status: 'PENDING',
    imageUrl: 'https://image.yapp.test/team.jpg',
    uploader: { userId: 1, name: '김야뿌' },
    uploadedTime: '14:00',
    selectedMemberCount: 3,
  };
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: {
          ...currentWeekFixture.session,
          sessionId: 42,
          type: 'TEAM',
          attendanceStatus: 'PENDING_APPROVAL',
          canSubmitTeamPhoto: false,
        },
      }),
    ),
    http.get(`${apiBaseUrl}/api/sessions/42/team-attendance-photos`, () =>
      HttpResponse.json({ photo }),
    ),
  );
  renderStack({ native: true, reducedMotion: true, staleTime: Infinity });
  const trigger = await screen.findByRole('button', { name: '제출한 팀 인증 사진 전체보기' });
  const before = window.history.length;
  await user.click(trigger);
  const viewer = await screen.findByRole('dialog', { name: '이미지 전체보기' });
  expect(within(viewer).getByAltText('제출한 팀 인증 사진')).toHaveAttribute('src', photo.imageUrl);
  await waitFor(() => expect(window.history.length).toBe(before + 1));
  window.history.back();
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  expect(window.location.pathname).toBe('/');
  expect(screen.getByText('14:00 김야뿌 업로드 (참석 3명)')).toBeVisible();
  window.history.forward();
  await screen.findByRole('dialog', { name: '이미지 전체보기' });
  await user.click(screen.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  expect(window.location.pathname).toBe('/');
  expect(trigger).toBeVisible();
});

it('정산 증빙은 카드별 사진을 구분하고 이동·만료·뒤로가기·재열기를 연결한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements/:settlementId`, ({ params }) => {
      const id = Number(params.settlementId);

      return HttpResponse.json({
        ...fakeSettlementDetailResponse(),
        participantCount: 3,
        debtorCount: 2,
        paidCount: 0,
        revision: 1,
        settlementId: id,
        creatorName: id === 1 ? '이야뿌' : '최야뿌',
        bank: 'TOSS',
        accountNumber: '1000-1234',
        accountHolder: '정산자',
        isMe: false,
        myAmount: 1000,
        paymentStatus: 'UNPAID',
        photos: (id === 1 ? [1, 2, 3] : [1]).map((imageId) => ({
          imageId,
          readUrl: imageId === 3 ? null : `https://image.yapp.test/${id}/${imageId}.jpg`,
          expiresAt: null,
          retentionExpiresAt: null,
        })),
      });
    }),
  );
  window.history.replaceState({}, '', '/my/settlements/1');
  renderStack({ reducedMotion: true, staleTime: Infinity });
  await waitForTopHeading('뒤풀이 정산');
  const first = within(
    await screen.findByRole('region', { name: '이야뿌님 정산' }, { timeout: 5000 }),
  );
  const second = within(await screen.findByRole('region', { name: '최야뿌님 정산' }));
  const before = window.history.length;
  await user.click(first.getByRole('button', { name: '증빙 사진 3장 보기' }));
  let viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByAltText('증빙 사진 1')).toHaveAttribute(
    'src',
    'https://image.yapp.test/1/1.jpg',
  );
  await waitFor(() => expect(window.history.length).toBe(before + 1));
  await user.click(viewer.getByRole('button', { name: '다음 사진' }));
  expect(viewer.getByText('2 / 3')).toBeVisible();
  expect(viewer.getByAltText('증빙 사진 2')).toHaveAttribute(
    'src',
    'https://image.yapp.test/1/2.jpg',
  );
  await user.click(viewer.getByRole('button', { name: '다음 사진' }));
  expect(viewer.getByText('이미지를 표시하지 못했어요.')).toBeVisible();
  expect(viewer.getByText('3 / 3')).toBeVisible();
  expect(window.history.length).toBe(before + 1);
  window.history.back();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/my/settlements/1');
  await user.click(second.getByRole('button', { name: '증빙 사진 1장 보기' }));
  viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByAltText('증빙 사진 1')).toHaveAttribute(
    'src',
    'https://image.yapp.test/2/1.jpg',
  );
  await user.click(viewer.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(first.getByRole('button', { name: '증빙 사진 3장 보기' }));
  viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByText('1 / 3')).toBeVisible();
});

it('기본 개발 응답으로 첫 투표·수정 취소·응답 수정을 이어서 검수한다', async () => {
  window.history.replaceState({}, '', '/dining/1');
  renderStack();
  const user = userEvent.setup();
  let detail = within(await waitForTopHeading('참석 여부'));
  await user.click(await detail.findByRole('radio', { name: '참석' }));
  await user.click(detail.getByRole('button', { name: '제출하기' }));
  expect(await detail.findByText('뒤풀이')).toBeVisible();
  expect(detail.getByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  await user.click(detail.getByRole('link', { name: '수정' }));
  let edit = within(await waitForDiningSheet());
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.keyboard('{Escape}');
  detail = within(await waitForTopHeading('참석 여부'));
  expect(detail.getByRole('region', { name: '참석 응답' })).toHaveTextContent('참석');
  await user.click(detail.getByRole('link', { name: '수정' }));
  edit = within(await waitForDiningSheet());
  expect(await edit.findByRole('radio', { name: '참석' })).toBeChecked();
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.click(edit.getByRole('button', { name: '수정' }));
  detail = within(await waitForTopHeading('참석 여부'));
  expect(await detail.findByRole('region', { name: '참석 응답' })).toHaveTextContent('불참');
});

it('응답 수정 직접 진입은 저장 후 부모 상세와 최신 응답·완료 안내로 복귀한다', async () => {
  const user = userEvent.setup();
  let response = 'ATTENDING';
  const deadline = new Date(Date.now() + 86_400_000).toISOString();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () =>
      HttpResponse.json({ afterpartyId: 42, attendingCount: 7, items: [], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        afterpartyId: 42,
        title: '응답 수정 회식',
        content: '안내',
        startsAt: deadline,
        deadline,
        state: 'OPEN',
        response,
        hyperlink: null,
        settlementOpen: false,
        attendingCount: 7,
      }),
    ),
    http.put(`${apiBaseUrl}/api/afterparties/42/response`, async ({ request }) => {
      expect(await request.json()).toEqual({ response: 'NOT_ATTENDING' });
      response = 'NOT_ATTENDING';

      return HttpResponse.json({ response, respondedAt: new Date().toISOString() });
    }),
  );
  window.history.replaceState({}, '', '/dining/42/attendance');
  renderStack();
  const edit = within(await waitForDiningSheet());
  expect(await edit.findByRole('radio', { name: '참석' })).toBeChecked();
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.click(edit.getByRole('button', { name: '수정' }));
  await waitFor(() => expect(window.location.pathname).toBe('/dining/42'));
  const detail = within(await waitForTopHeading('참석 여부'));
  expect(within(detail.getByRole('region', { name: '참석 응답' })).getByText('불참')).toBeVisible();
  expect(screen.getByText('불참으로 수정했어요')).toBeVisible();
});

it('응답 수정의 뒤로가기·브라우저 뒤로가기는 저장하지 않고 기존 응답을 유지한다', async () => {
  const user = userEvent.setup();
  const deadline = new Date(Date.now() + 86_400_000).toISOString();
  const save = vi.fn<() => Response>(() => HttpResponse.json({ respondedAt: null }));
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () =>
      HttpResponse.json({ afterpartyId: 42, attendingCount: 7, items: [], nextCursor: null }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        afterpartyId: 42,
        title: '수정 취소 회식',
        content: '안내',
        startsAt: deadline,
        deadline,
        state: 'OPEN',
        response: 'ATTENDING',
        hyperlink: null,
        settlementOpen: false,
        attendingCount: 7,
      }),
    ),
    http.put(`${apiBaseUrl}/api/afterparties/42/response`, save),
  );
  window.history.replaceState({}, '', '/dining/42');
  renderStack();
  let detail = within(await waitForTopHeading('참석 여부'));
  await user.click(detail.getByRole('link', { name: '수정' }));
  let edit = within(await waitForDiningSheet());
  await user.click(edit.getByRole('radio', { name: '불참' }));
  await user.keyboard('{Escape}');
  detail = within(await waitForTopHeading('참석 여부'));
  expect(within(detail.getByRole('region', { name: '참석 응답' })).getByText('참석')).toBeVisible();
  await user.click(detail.getByRole('link', { name: '수정' }));
  edit = within(await waitForDiningSheet());
  expect(await edit.findByRole('radio', { name: '참석' })).toBeChecked();
  await user.click(edit.getByRole('radio', { name: '불참' }));
  act(() => window.history.back());
  await waitFor(() => expect(window.location.pathname).toBe('/dining/42'));
  await waitForTopHeading('참석 여부');
  expect(save).not.toHaveBeenCalled();
});

it('받을 돈 증빙은 선택한 사진부터 열고 전환·뒤로가기 후 명단 탭을 유지한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/4/settlements/5`, () =>
      HttpResponse.json({
        ...fakeSettlementDetailResponse({ includeOptional: false }),
        isMe: true,
        photos: [1, 2, 3, 4, 5].map((imageId) => ({
          imageId,
          readUrl: imageId === 5 ? null : `https://image.yapp.test/${imageId}.jpg`,
          expiresAt: null,
          retentionExpiresAt: null,
        })),
      }),
    ),
  );
  window.history.replaceState({}, '', '/my/settlements/4/5');
  renderStack({ reducedMotion: true, staleTime: Infinity });
  const page = within(await waitForTopHeading('정산 현황'));
  await user.click(await page.findByRole('tab', { name: '송금 완료 19' }));
  const before = window.history.length;
  await user.click(page.getByRole('button', { name: '증빙 사진 2 크게 보기' }));
  const viewer = within(await screen.findByRole('dialog', { name: '이미지 전체보기' }));
  expect(viewer.getByText('2 / 5')).toBeVisible();
  expect(viewer.getByAltText('증빙 사진 2')).toHaveAttribute(
    'src',
    'https://image.yapp.test/2.jpg',
  );
  await waitFor(() => expect(window.history.length).toBe(before + 1));
  await user.click(viewer.getByRole('button', { name: '다음 사진' }));
  expect(viewer.getByText('3 / 5')).toBeVisible();
  expect(window.history.length).toBe(before + 1);
  expect(window.location.href).not.toContain('image.yapp.test');
  window.history.back();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/my/settlements/4/5');
  expect(page.getByRole('tab', { name: '송금 완료 19' })).toHaveAttribute('aria-selected', 'true');
  await user.click(page.getByRole('button', { name: '증빙 사진 5 크게 보기' }));
  expect(await screen.findByText('이미지를 표시하지 못했어요.')).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(page.getByRole('button', { name: '증빙 사진 1 크게 보기' }));
  await user.click(await screen.findByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(page.getByRole('tab', { name: '송금 완료 19' })).toHaveAttribute('aria-selected', 'true');
});

/** 화면 이동 대신 열린 수정 모달 안에서 입력과 닫기 동작을 검증합니다. */
async function waitForDiningSheet() {
  const dialog = await screen.findByRole('dialog', { name: '참석 여부 수정' }, { timeout: 5000 });

  // happy-dom에는 실제 레이아웃·전환이 없어 SEED의 초기 이동을 해제합니다.
  dialog.style.transform = 'none';

  return dialog;
}

it('저장 중 시트를 닫아도 늦은 응답이 뒤풀이 상세를 추가로 닫지 않는다', async () => {
  const user = userEvent.setup();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const save = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return HttpResponse.json({ response: 'ATTENDING', respondedAt: new Date().toISOString() });
  });
  server.use(http.put(`${apiBaseUrl}/api/afterparties/1/response`, save));
  window.history.replaceState({}, '', '/dining/1/attendance');
  renderStack();
  const view = within(await waitForDiningSheet());
  await user.click(await view.findByRole('radio', { name: '참석' }));
  await user.click(view.getByRole('button', { name: '제출하기' }));
  await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(window.location.pathname).toBe('/dining/1'));
  await act(async () => {
    release?.();
    await gate;
  });
  await waitForTopHeading('참석 여부');
  expect(window.location.pathname).toBe('/dining/1');
});

it('인증 상세 직접 진입 후 반응을 활동 목록에 반영하고 모임 목록까지 복귀한다', async () => {
  const user = userEvent.setup();
  const study = '/dev/moim/studies/preview-study';
  window.history.replaceState({}, '', `${study}/certifications/post-5`);
  renderStack({ reducedMotion: true });
  const like = await screen.findByRole('button', { name: '좋아요 5' }, { timeout: 10000 });
  await user.click(like);
  expect(screen.getByRole('button', { name: '좋아요 6', pressed: true })).toBeVisible();
  act(() => window.history.back());
  const activity = within(await waitForTopHeading('iOS 아키텍처 소모임'));
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe(`${study}?tab=activity`),
  );
  const post = activity.getByRole('article', { name: /정야뿌님의 활동 인증/ });
  expect(post).toHaveTextContent(/좋아요\s*6/);
  act(() => window.history.back());
  const list = within(await waitForTopHeading('모임 개발 검수'));
  await user.click(list.getByRole('button', { name: /PM 주간 회고/ }));
  await waitForTopHeading('PM 주간 회고');
});

it('커뮤니티 출처의 인증 상세는 활동과 모임 탭으로 복귀하며 반응을 유지한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', true);
  const study = '/dev/moim/studies/preview-study';
  window.history.replaceState({}, '', `${study}/certifications/post-5?source=community`);
  renderStack({ reducedMotion: true });
  const like = await screen.findByRole('button', { name: '좋아요 5' }, { timeout: 10000 });
  await user.click(like);
  act(() => window.history.back());
  const activity = within(await waitForTopHeading('iOS 아키텍처 소모임'));
  expect(activity.getByRole('article', { name: /정야뿌님의 활동 인증/ })).toHaveTextContent(
    /좋아요\s*6/,
  );
  act(() => window.history.back());
  expect(await screen.findByRole('radio', { name: '전체' })).toBeChecked();
  expect(window.location.pathname + window.location.search).toBe('/dining?tab=moim');
  expect(screen.getByText('YAPP+ 앱에 로그인한 후 모임을 확인할 수 있어요.')).toBeVisible();
}, 30000);

it.each([
  'missing',
  'preview-study/certifications/missing',
  'weekly/certifications/post-5',
  'preview-study/certifications/post-6/edit',
])('유효하지 않은 소모임 경로 %s에서 목록 복귀를 제공한다', async (path) => {
  window.history.replaceState({}, '', `/dev/moim/studies/${path}`);
  renderStack({ reducedMotion: true });
  const link = await screen.findByRole('link', { name: '모임 목록으로' }, { timeout: 10000 });
  expect(link).toHaveAttribute('href', expect.stringMatching(/^\/dev\/moim\/?$/));
});

const gathering = {
  id: 7,
  title: '웹 스터디',
  subtitle: '함께 공부해요',
  thumbnailReference: 'gathering/cover',
  participantCount: 3,
  capacity: 6,
  openChatUrl: null,
};
const participants = [
  { name: '김야뿌', role: 'MEMBER', position: 'WEB', generationNumber: null },
  { name: '김야뿌', role: 'LEADER', position: null, generationNumber: 29 },
  { name: '이야뿌', role: 'MEMBER', position: null, generationNumber: null },
];
const participantUrl = `${apiBaseUrl}/api/gatherings/7/participants`;
const activityUrl = `${apiBaseUrl}/api/gatherings/7/activity`;

function activityWeekLabels() {
  return screen.getAllByRole('listitem').map((item) => item.textContent);
}

function certification(id: number, week: number, authorName: string | null, body: string | null) {
  return {
    ...fakeGatheringActivityPostResponse(),
    id,
    authorId: 10,
    week,
    authorName,
    createdAt: '2026-12-20T15:30:00Z',
    body,
    photoPreviewReferences: ['photo/4', 'photo/5', 'photo/6'],
    photoPreviewUrls: [4, 5, 6].map((number) => `https://images.example.com/${id}/${number}.jpg`),
    photoCount: 5,
    likeCount: 2,
    commentCount: 1,
  };
}

function holdResponse() {
  let release: (() => void) | undefined;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });

  return { ready, release: () => release?.() };
}

it('소모임 필터에서 참여자 명단을 열고 활동 탭을 거쳐 원래 목록으로 돌아온다', async () => {
  const roster = holdResponse();
  const loadParticipants = vi.fn<() => Promise<Response>>(async () => {
    await roster.ready;

    return HttpResponse.json({ ...gathering, participants });
  });
  const activity = holdResponse();
  const loadActivity = vi.fn<() => Promise<Response>>(async () => {
    await activity.ready;

    return HttpResponse.json({
      ...fakeGatheringActivityResponse(),
      weeks: [{ week: 1, completed: false }],
      items: [],
      canWrite: true,
      nextCursor: null,
    });
  });
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, ({ request }) =>
      HttpResponse.json({
        items: [
          {
            ...gathering,
            title:
              new URL(request.url).searchParams.get('filter') === 'ALL'
                ? '전체 목록'
                : gathering.title,
            type: 'GATHERING',
            recruitmentStatus: 'CLOSED',
            recruitmentClosesAt: '2026-12-20T15:00:00Z',
            status: 'ACTIVE',
            startDate: '2026-12-21',
            endDate: '2027-02-28',
          },
        ],
        nextCursor: null,
      }),
    ),
    http.get(participantUrl, loadParticipants),
    http.get(activityUrl, loadActivity),
  );
  window.history.replaceState({}, '', '/dining?tab=moim');
  renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  const user = userEvent.setup();
  await screen.findByRole('button', { name: /전체 목록/ }, { timeout: 10000 });
  await user.click(screen.getByRole('radio', { name: '소모임' }));
  await user.click(await screen.findByRole('button', { name: /웹 스터디/ }));

  try {
    expect(
      await screen.findByRole('region', { name: '소모임을 불러오고 있어요', busy: true }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
  } finally {
    roster.release();
  }
  const detail = within(await waitForTopHeading(gathering.title));
  expect(window.location.pathname).toBe('/gatherings/7');
  expect(loadParticipants).toHaveBeenCalledTimes(1);
  expect(detail.getByText('참여자 3 / 6명')).toBeVisible();
  expect(detail.queryByText(/모집|문의/)).not.toBeInTheDocument();
  const rows = detail.getAllByRole('listitem');
  expect(rows.map((row) => row.textContent)).toEqual(['김야뿌Web', '김야뿌29기모임장', '이야뿌']);
  expect(loadActivity).not.toHaveBeenCalled();
  await user.click(detail.getByRole('tab', { name: '활동 인증' }));

  try {
    const loading = await detail.findByRole('region', { name: '활동 기록을 불러오고 있어요' });
    expect(loading).toHaveAttribute('aria-busy', 'true');
  } finally {
    activity.release();
  }
  expect(await detail.findByText('아직 등록된 활동 인증이 없어요.')).toBeVisible();
  expect(detail.getByRole('button', { name: '인증하기' })).toBeEnabled();
  expect(detail.getByRole('listitem')).toHaveTextContent('이번 주 1주차 활동 인증 대기');
  await waitFor(() => expect(window.location.search).toBe('?tab=activity'));
  act(() => window.history.back());
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe('/dining?tab=moim'),
  );
  await waitFor(() => expect(screen.getByRole('radio', { name: '소모임' })).toBeChecked());
}, 20000);

it('활동 순서와 첫 페이지 요약을 보존하고 재조회 후 완료 상태를 갱신한다', async () => {
  const user = userEvent.setup();
  const first = certification(3, 2, null, null);
  const requests: (string | null)[] = [];
  let refreshed = false;
  let denied = false;
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      requests.push(cursor);

      if (denied) {
        return new HttpResponse(null, { status: 403 });
      }

      if (cursor && requests.length === 2) {
        return new HttpResponse(null, { status: 503 });
      }
      const last = certification(1, 1, '이야뿌', '이전 주 기록');
      let items = [first];

      if (refreshed) {
        items = [last];
      } else if (cursor) {
        items = [first, certification(2, 2, '김야뿌', '같은 주 기록'), last];
      }

      return HttpResponse.json({
        ...fakeGatheringActivityResponse(),

        // 추가 페이지의 요약과 권한으로 화면 전체를 덮어쓰지 않습니다.
        weeks: [
          { week: 1, completed: true },
          { week: 2, completed: !cursor && !refreshed },
        ],
        canWrite: cursor !== null,
        items,
        nextCursor: cursor || refreshed ? null : 'page-2',
      });
    }),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true, reducedMotion: true });
  const post = await screen.findByRole(
    'article',
    { name: '탈퇴 사용자님의 활동 인증' },
    { timeout: 10000 },
  );
  expect(
    within(post)
      .getAllByAltText(/활동 인증 사진/)
      .map((image) => image.getAttribute('src')),
  ).toEqual(first.photoPreviewUrls.slice(0, 2));
  expect(within(post).getByText('+3')).toBeVisible();
  expect(within(post).getByText('12.21 (월) 00:30')).toBeVisible();
  expect(within(post).queryByRole('paragraph')).not.toBeInTheDocument();
  expect(post.querySelector('[src^="photo/"]')).toBeNull();
  expect(within(post).getByRole('button', { name: /상세 보기/ })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: '활동 인증 더 보기' }));
  expect(await screen.findByText('활동 인증을 더 불러오지 못했어요.')).toBeVisible();
  expect(post).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('이전 주 기록')).toBeVisible();
  expect(requests).toEqual([null, 'page-2', 'page-2']);
  expect(screen.getAllByRole('heading', { level: 3 }).map((item) => item.textContent)).toEqual([
    '2주차',
    '1주차',
  ]);
  expect(
    screen
      .getAllByRole('article', { name: /님의 활동 인증/ })
      .map((item) => item.getAttribute('aria-label')),
  ).toEqual(['탈퇴 사용자님의 활동 인증', '김야뿌님의 활동 인증', '이야뿌님의 활동 인증']);
  expect(activityWeekLabels()).toEqual(['1주 활동 인증 완료', '2주 활동 인증 완료']);
  expect(screen.queryByRole('button', { name: '인증하기' })).not.toBeInTheDocument();
  refreshed = true;
  pullToRefresh(screen.getByRole('heading', { name: gathering.title }));
  await waitFor(() =>
    expect(activityWeekLabels()).toEqual(['1주 활동 인증 완료', '2주 활동 인증 없음']),
  );
  expect(screen.queryByRole('heading', { name: '2주차' })).not.toBeInTheDocument();
  expect(requests).toEqual([null, 'page-2', 'page-2', null]);
  denied = true;
  await act(() =>
    queryClient.refetchQueries({ queryKey: read2InfiniteQueryKey({ path: { gatheringId: '7' } }) }),
  );
  expect(await screen.findByText('활동 기록을 볼 권한이 없어요')).toBeVisible();
  expect(screen.queryByText('이전 주 기록')).not.toBeInTheDocument();
}, 15000);

it('여러 글의 미리보기 실패를 한 번에 갱신하고 재실패한 글만 사진 수로 대체한다', async () => {
  const response = holdResponse();
  const readDetail = vi.fn<() => Response>(() => new HttpResponse(null, { status: 404 }));
  let count = 0;
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(`${apiBaseUrl}/api/gatherings/7/posts/:postId`, readDetail),
    http.get(activityUrl, async () => {
      count += 1;
      const version = count;

      if (version === 2) {
        await response.ready;
      }

      return HttpResponse.json({
        ...fakeGatheringActivityResponse(),
        weeks: [{ week: 1, completed: true }],
        canWrite: false,
        items: [1, 2].map((id) => ({
          ...certification(id, 1, `작성자${id}`, '인증 본문'),
          photoPreviewUrls: [1, 2, 3].map(
            (index) => `https://images.example.com/${version}/${id}/${index}.jpg`,
          ),
        })),
        nextCursor: null,
      });
    }),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true, reducedMotion: true });
  const first = within(
    await screen.findByRole('article', { name: '작성자1님의 활동 인증' }, { timeout: 10000 }),
  );
  const second = within(screen.getByRole('article', { name: '작성자2님의 활동 인증' }));

  // JSDOM은 실제 이미지 요청을 실행하지 않으므로 브라우저 로드 오류를 직접 전달합니다.
  try {
    fireEvent.error(first.getByAltText('활동 인증 사진 1'));
    fireEvent.error(second.getByAltText('활동 인증 사진 2'));
    await waitFor(() => expect(count).toBe(2));
  } finally {
    response.release();
  }
  expect(await first.findByAltText('활동 인증 사진 1')).toHaveAttribute(
    'src',
    'https://images.example.com/2/1/1.jpg',
  );
  fireEvent.error(first.getByAltText('활동 인증 사진 1'));
  expect(first.getByText('사진 5장')).toBeVisible();
  expect(first.getByRole('button', { name: /상세 보기/ })).toBeEnabled();
  expect(second.getByText('+3')).toBeVisible();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(count).toBe(2);
  expect(readDetail).not.toHaveBeenCalled();
}, 15000);

it('활동 시작 전에는 안내를 표시하고 참여자 탭은 유지한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, () =>
      HttpResponse.json({ code: 'GATHERING_ACTIVITY_NOT_STARTED', message: null }, { status: 409 }),
    ),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, reducedMotion: true });
  expect(
    await screen.findByText('아직 활동이 시작되지 않았어요.', {}, { timeout: 10000 }),
  ).toBeVisible();
  await user.click(screen.getByRole('tab', { name: '참여자' }));
  expect(screen.getByText('참여자 3 / 6명')).toBeVisible();
}, 15000);

it('실제 상세에 직접 진입하면 빈 명단도 표시하고 헤더로 모임 탭에 돌아간다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(participantUrl, () =>
      HttpResponse.json({ ...gathering, participantCount: 0, participants: [] }),
    ),
    http.get(`${apiBaseUrl}/api/gatherings`, () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
  );
  window.history.replaceState({}, '', '/gatherings/7');
  renderStack({ native: true, reducedMotion: true });
  const detail = within(await waitForTopHeading(gathering.title));
  expect(detail.getByText('참여자 0 / 6명')).toBeVisible();
  expect(detail.queryByRole('listitem')).not.toBeInTheDocument();
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  expect(await screen.findByText('아직 모임이 없어요.')).toBeVisible();
  expect(window.location.pathname + window.location.search).toBe('/dining?tab=moim');
}, 15000);

it.each(['0', '-1', 'preview-study', '9007199254740992'])(
  '소모임 ID %s를 서버에 전달하고 조회 실패를 처리한다',
  async (id) => {
    const request = vi.fn<() => Response>(() => new HttpResponse(null, { status: 404 }));
    server.use(http.get(`${apiBaseUrl}/api/gatherings/:id/participants`, request));
    window.history.replaceState({}, '', `/gatherings/${id}`);
    renderStack({ native: true, reducedMotion: true });
    expect(
      await screen.findByRole('button', { name: '모임 목록으로' }, { timeout: 10000 }),
    ).toBeVisible();
    expect(request).toHaveBeenCalledOnce();
  },
);

it.each([400, 404])('상세 조회 %i는 모임 목록 복귀를 제공한다', async (status) => {
  server.use(http.get(participantUrl, () => new HttpResponse(null, { status })));
  window.history.replaceState({}, '', '/gatherings/7');
  renderStack({ native: true, reducedMotion: true });
  expect(await screen.findByText('소모임을 찾을 수 없어요')).toBeVisible();
  expect(screen.getByRole('button', { name: '모임 목록으로' })).toBeVisible();
});

it.each([
  [403, '소모임을 볼 권한이 없어요'],
  [503, '소모임을 불러오지 못했어요'],
] as const)('상세 조회 %i 이후 수동으로 다시 확인한다', async (status, title) => {
  const user = userEvent.setup();
  server.use(
    http.get(participantUrl, () => new HttpResponse(null, { status }), { once: true }),
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
  );
  window.history.replaceState({}, '', '/gatherings/7');
  renderStack({ native: true, reducedMotion: true });
  expect(await screen.findByText(title)).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('모임장')).toBeVisible();
});

it('기존 명단의 일시적인 조회 실패는 유지하고 삭제가 확인되면 숨긴다', async () => {
  let status = 200;
  server.use(
    http.get(participantUrl, () =>
      status === 200
        ? HttpResponse.json({ ...gathering, participants })
        : new HttpResponse(null, { status }),
    ),
  );
  window.history.replaceState({}, '', '/gatherings/7');
  const { queryClient } = renderStack({ native: true, reducedMotion: true });
  await screen.findByText('모임장');
  const refresh = () =>
    queryClient.refetchQueries({ queryKey: participants1QueryKey({ path: { gatheringId: '7' } }) });
  status = 503;
  await act(refresh);
  expect(screen.getByText('모임장')).toBeVisible();
  status = 404;
  await act(refresh);
  expect(await screen.findByText('소모임을 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByText('모임장')).not.toBeInTheDocument();
});

const postPath = '/gatherings/7/posts/3';
const postUrl = `${apiBaseUrl}/api${postPath}`;
const commentsUrl = `${postUrl}/comments`;
const comment = {
  id: 1,
  authorId: 1,
  authorName: '이야뿌',
  authorProfileImageUrl: null,
  createdAt: '2026-12-21T01:30:00Z',
  body: '인증 댓글',
  edited: false,
  editedAt: null,
  canEdit: true,
  canDelete: true,
};
const postDetail = {
  id: 3,
  week: 2,
  authorId: 10,
  authorName: '김야뿌',
  authorProfileImageUrl: null,
  createdAt: '2026-12-20T15:30:00Z',
  body: '인증 본문',
  photoUrls: ['https://example.org/b', 'https://example.org/a'],
  photoReferences: ['storage/b', 'storage/a'],
  likeCount: 4,
  commentCount: 1,
  likedByMe: true,
};

function mockActivity(reaction?: () => { likedByMe: boolean; likeCount: number }) {
  const activity = vi.fn<() => Response>(() =>
    HttpResponse.json({
      ...fakeGatheringActivityResponse(),
      weeks: [{ week: 2, completed: true }],
      items: [{ ...certification(3, 2, '김야뿌', '목록 본문'), ...reaction?.() }],
      canWrite: false,
      nextCursor: null,
    }),
  );
  server.use(
    http.get(commentsUrl, () => HttpResponse.json({ items: [comment], nextCursor: null })),
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, activity),
  );

  return activity;
}

function openPostWithComments(count = 1) {
  server.use(http.get(postUrl, () => HttpResponse.json({ ...postDetail, commentCount: count })));
  window.history.replaceState({}, '', postPath);

  return renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
}

it('다른 회원의 인증 글을 당기면 본문과 댓글만 갱신하고 입력 초안을 유지한다', async () => {
  const user = userEvent.setup();
  const activity = mockActivity();
  openPostWithComments();
  const body = await screen.findByText('인증 본문', {}, { timeout: 10000 });
  await screen.findByText('인증 댓글');
  const input = screen.getByRole('textbox', { name: '댓글 작성' });
  await user.type(input, '초안');
  const before = activity.mock.calls.length;
  server.use(
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, body: '갱신한 본문' })),
    http.get(commentsUrl, () =>
      HttpResponse.json({ items: [{ ...comment, body: '갱신한 댓글' }], nextCursor: null }),
    ),
  );
  const header = screen.getByRole('banner', { name: '활동 인증' });
  expect(header.closest('[data-ptr-state]')).toBeNull();
  pullToRefresh(body);
  expect(await screen.findByText('갱신한 본문')).toBeVisible();
  expect(await screen.findByText('갱신한 댓글')).toBeVisible();
  expect(activity).toHaveBeenCalledTimes(before);
  expect(input).toHaveValue('초안');
}, 15000);

it.each([20, 21])(
  '댓글 %i건은 전체 수를 유지하고 마지막 커서에서 멈춘다',
  async (count) => {
    const user = userEvent.setup();
    mockActivity();
    const cursors: (string | null)[] = [];
    const items = Array.from({ length: 20 }, (_, index) => ({
      ...comment,
      id: 21 - index,
      body: `댓글 본문 ${21 - index}`,
    }));
    server.use(
      http.get(commentsUrl, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        cursors.push(cursor);

        return HttpResponse.json(
          cursor
            ? { items: [items[19], comment], nextCursor: null }
            : { items, nextCursor: count === 20 ? null : 'older' },
        );
      }),
    );
    openPostWithComments(count);
    const section = within(await screen.findByRole('region', { name: '댓글' }, { timeout: 10000 }));
    expect(section.getByRole('heading')).toHaveTextContent(`댓글 ${count}`);
    expect(section.getAllByRole('listitem')).toHaveLength(20);

    if (count === 21) {
      await user.click(screen.getByRole('button', { name: '이전 댓글 더 보기' }));
      await section.findByText('인증 댓글');
    }
    const rows = section.getAllByRole('listitem');
    expect(rows).toHaveLength(count);
    expect(rows[0]).toHaveTextContent('댓글 본문 21');
    expect(rows[19]).toHaveTextContent('댓글 본문 2');
    expect(screen.queryByRole('button', { name: '이전 댓글 더 보기' })).not.toBeInTheDocument();
    expect(cursors).toEqual(count === 20 ? [null] : [null, 'older']);
  },
  15000,
);

it('인증 글 조회 중 뒤로가기를 제공하고 댓글을 기다리는 동안 본문을 유지한다', async () => {
  mockActivity();
  const post = holdResponse();
  const comments = holdResponse();
  server.use(
    http.get(postUrl, async () => {
      await post.ready;

      return HttpResponse.json(postDetail);
    }),
    http.get(commentsUrl, async () => {
      await comments.ready;

      return HttpResponse.json({ items: [comment], nextCursor: null });
    }),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });

  try {
    const loading = await screen.findByRole(
      'region',
      { name: '활동 인증을 불러오고 있어요', busy: true },
      { timeout: 10000 },
    );
    const header = within(screen.getByLabelText('활동 인증', { selector: 'header' }));
    expect(header.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
    post.release();
    expect(
      await screen.findByRole('region', { name: '댓글을 불러오고 있어요', busy: true }),
    ).toBeVisible();
    expect(loading).not.toBeInTheDocument();
    expect(screen.getByText('인증 본문')).toBeVisible();
    expect(screen.queryByText('아직 댓글이 없어요.')).not.toBeInTheDocument();
  } finally {
    post.release();
    comments.release();
  }
  expect(await screen.findByText('인증 댓글')).toBeVisible();
  expect(screen.queryByRole('region', { name: '댓글을 불러오고 있어요' })).not.toBeInTheDocument();
}, 15000);

it('댓글 최초 실패 시 본문과 사진을 유지하고 재시도 성공 후에만 빈 상태를 표시한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  server.use(
    http.get(commentsUrl, () => new HttpResponse(null, { status: 503 }), { once: true }),
    http.get(commentsUrl, () => HttpResponse.json({ items: [], nextCursor: null })),
  );
  openPostWithComments(0);
  await screen.findByText('댓글을 불러오지 못했어요');
  expect(screen.getByText('인증 본문')).toBeVisible();
  expect(screen.getByRole('button', { name: /1번째 사진 크게 보기/ })).toBeVisible();
  expect(screen.queryByText('아직 댓글이 없어요.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 댓글이 없어요.')).toBeVisible();
});

it.each([400, 503])(
  '이전 댓글 조회 실패(%i)는 목록을 보존하고 잘못된 커서만 초기화한다',
  async (status) => {
    const user = userEvent.setup();
    mockActivity();
    const cursors: (string | null)[] = [];
    server.use(
      http.get(commentsUrl, ({ request }) => {
        cursors.push(new URL(request.url).searchParams.get('cursor'));

        if (cursors.length === 2) {
          return new HttpResponse(null, { status });
        }

        return HttpResponse.json(
          cursors.length === 1
            ? { items: [comment], nextCursor: 'older' }
            : { items: [{ ...comment, id: 2, body: '다시 받은 댓글' }], nextCursor: null },
        );
      }),
    );
    openPostWithComments(2);
    await user.click(await screen.findByRole('button', { name: '이전 댓글 더 보기' }));
    await screen.findByText('이전 댓글을 불러오지 못했어요.');
    expect(screen.getByText('인증 댓글')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    await screen.findByText('다시 받은 댓글');
    expect(cursors).toEqual([null, 'older', status === 400 ? null : 'older']);
  },
);

it('글을 바꾸면 이전 댓글과 권한을 지우고 새 글의 댓글만 표시한다', async () => {
  mockActivity();
  const other = `${apiBaseUrl}/api/gatherings/7/posts/4`;
  server.use(
    http.get(other, () => HttpResponse.json({ ...postDetail, id: 4 })),
    http.get(`${other}/comments`, () =>
      HttpResponse.json({
        items: [{ ...comment, body: '다른 글의 댓글', canEdit: false, canDelete: false }],
        nextCursor: null,
      }),
    ),
  );
  const { actions } = openPostWithComments();
  await screen.findByText('인증 댓글');
  expect(screen.getByRole('button', { name: /댓글 수정/ })).toBeEnabled();
  expect(screen.getByRole('button', { name: /댓글 삭제/ })).toBeEnabled();
  await act(() =>
    actions.replace('StudyCertDetail', { gatheringId: '7', postId: '4' }, { animate: false }),
  );
  expect(await screen.findByText('다른 글의 댓글')).toBeVisible();
  expect(screen.queryByText('인증 댓글')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /댓글 수정/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /댓글 삭제/ })).toBeDisabled();
});

it.each([403, 404])(
  '댓글 추가 조회가 %i이면 이전 댓글을 숨기고 권한과 삭제를 구분한다',
  async (status) => {
    const user = userEvent.setup();
    mockActivity();
    server.use(
      http.get(commentsUrl, () => HttpResponse.json({ items: [comment], nextCursor: 'older' }), {
        once: true,
      }),
      http.get(commentsUrl, () => new HttpResponse(null, { status })),
    );
    openPostWithComments(2);
    await user.click(await screen.findByRole('button', { name: '이전 댓글 더 보기' }));
    await screen.findByText(
      status === 403 ? '댓글을 볼 권한이 없어요' : '인증 글을 찾을 수 없어요',
    );
    expect(screen.queryByText('인증 본문') !== null).toBe(status === 403);
    expect(screen.queryByText('인증 댓글')).not.toBeInTheDocument();
  },
);

it('작성할 수 없는 활동 목록에서도 인증 상세를 열고 돌아와 다시 조회한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  const open = await screen.findByRole(
    'button',
    { name: /김야뿌님의 활동 인증 상세 보기/ },
    { timeout: 10000 },
  );
  await user.click(open);
  expect(await screen.findByText('인증 본문')).toBeVisible();
  expect(await screen.findByText('인증 댓글')).toBeVisible();
  expect(window.location.pathname).toBe(postPath);
  expect(screen.getByRole('button', { name: '좋아요 4', pressed: true })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /내 활동 인증 관리/ })).not.toBeInTheDocument();
  act(() => window.history.back());
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe('/gatherings/7?tab=activity'),
  );
  await user.click(await screen.findByRole('button', { name: /김야뿌님의 활동 인증 상세 보기/ }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
}, 15000);

const likeUrl = `${postUrl}/likes/me`;

it('비멤버의 연속 탭을 막고 좋아요 추가·취소 결과를 목록과 재진입한 상세에 반영한다', async () => {
  let result = { likedByMe: false, likeCount: 2 };
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const add = vi.fn<() => Promise<Response>>(async () => {
    await gate;
    result = { likedByMe: true, likeCount: 8 };

    return HttpResponse.json(result);
  });
  const remove = vi.fn<() => Response>(() => {
    // 다른 기기에서 먼저 취소한 경우도 응답의 현재 집계를 그대로 쓴다.
    result = { likedByMe: false, likeCount: 8 };

    return HttpResponse.json(result);
  });
  const activity = mockActivity(() => result);
  server.use(
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, ...result })),
    http.put(likeUrl, add),
    http.delete(likeUrl, remove),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  const user = userEvent.setup();
  const open = async () =>
    user.click(
      await screen.findByRole(
        'button',
        { name: /김야뿌님의 활동 인증 상세 보기/ },
        { timeout: 10000 },
      ),
    );
  await open();
  const button = await screen.findByRole('button', { name: '좋아요 2', pressed: false });
  await user.click(button);
  await waitFor(() => expect(button).toBeDisabled());
  await user.click(button);
  expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(button).toHaveAccessibleName('좋아요 3');
  expect(add).not.toHaveBeenCalled();
  release?.();
  await waitFor(() => expect(button).toHaveAccessibleName('좋아요 8'));
  expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(add).toHaveBeenCalledTimes(1);
  act(() => window.history.back());
  const post = await screen.findByRole('article', { name: '김야뿌님의 활동 인증' });
  expect(within(post).getByText('목록 본문')).toBeInTheDocument();
  await waitFor(() => expect(post).toHaveTextContent(/좋아요\s*8/));
  expect(activity).toHaveBeenCalled();
  await open();
  await user.click(await screen.findByRole('button', { name: '좋아요 8', pressed: true }));
  expect(await screen.findByRole('button', { name: '좋아요 8', pressed: false })).toBeEnabled();
  expect(remove).toHaveBeenCalledTimes(1);
});

it('상세를 닫은 뒤 받은 좋아요 결과도 활동 목록의 해당 페이지와 글에만 반영한다', async () => {
  const user = userEvent.setup();
  let count = 2;
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, ({ request }) => {
      const next = new URL(request.url).searchParams.has('cursor');

      return HttpResponse.json({
        weeks: [{ week: 2, completed: true }],
        items: [
          next
            ? { ...certification(3, 2, '김야뿌', '대상 글'), likeCount: count }
            : certification(4, 2, '이야뿌', '다른 글'),
        ],
        canWrite: false,
        nextCursor: next ? null : 'second',
      });
    }),
    http.get(postUrl, read),
    http.delete(likeUrl, async () => {
      await gate;
      count = 9;

      return HttpResponse.json({ likedByMe: false, likeCount: 9 });
    }),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  await user.click(await screen.findByRole('button', { name: '활동 인증 더 보기' }));
  await user.click(await screen.findByRole('button', { name: /김야뿌님의 활동 인증 상세 보기/ }));
  await user.click(await screen.findByRole('button', { name: '좋아요 4' }));
  act(() => window.history.back());
  await waitFor(() => expect(screen.queryByText('인증 본문')).not.toBeInTheDocument());
  release?.();
  const target = screen.getByRole('article', { name: '김야뿌님의 활동 인증' });
  const other = screen.getByRole('article', { name: '이야뿌님의 활동 인증' });
  expect(within(target).getByText('대상 글')).toBeInTheDocument();
  await waitFor(() => expect(target).toHaveTextContent(/좋아요\s*9/));
  expect(within(other).getByText('다른 글')).toBeInTheDocument();
  expect(other).toHaveTextContent(/좋아요\s*2/);
  expect(read).toHaveBeenCalledOnce();
});

it('좋아요 변경이 마감되면 상세와 선택을 유지하고 스낵바로 안내한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail)),
    http.delete(likeUrl, () => new HttpResponse(null, { status: 409 })),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  await user.click(await screen.findByRole('button', { name: '좋아요 4', pressed: true }));
  expect(await screen.findByText('현재 좋아요를 변경할 수 없는 소모임이에요.')).toBeVisible();
  expect(screen.getByText('인증 본문')).toBeVisible();
  expect(screen.getByRole('button', { name: '좋아요 4', pressed: true })).toBeEnabled();
});

it.each([403, 404])('좋아요 %i이면 권한을 다시 확인하거나 삭제된 글을 숨긴다', async (status) => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => new HttpResponse(null, { status }));
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail), { once: true }),
    http.get(postUrl, read),
    http.delete(likeUrl, () => new HttpResponse(null, { status })),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  await user.click(await screen.findByRole('button', { name: '좋아요 4' }));
  expect(
    await screen.findByText(
      status === 403 ? '활동 인증을 볼 권한이 없어요' : '인증 글을 찾을 수 없어요',
    ),
  ).toBeVisible();
  expect(screen.queryByText('인증 본문')).not.toBeInTheDocument();
  expect(read).toHaveBeenCalledTimes(status === 403 ? 1 : 0);

  if (status === 404) {
    await user.click(screen.getByRole('button', { name: '활동 목록으로' }));
  } else {
    act(() => window.history.back());
  }
  expect(await screen.findByText('목록 본문')).toBeVisible();
});

it.each(['통신 오류', '503'])(
  '좋아요 %s 후 결과를 확인할 때까지 변경을 막고 조회만 재시도한다',
  async (failure) => {
    const user = userEvent.setup();
    mockActivity();
    const remove = vi.fn<() => Response>(() =>
      failure === '503' ? new HttpResponse(null, { status: 503 }) : HttpResponse.error(),
    );
    server.use(
      http.get(postUrl, () => HttpResponse.json(postDetail), { once: true }),
      http.get(postUrl, () => new HttpResponse(null, { status: 503 }), { once: true }),
      http.get(postUrl, () => HttpResponse.json({ ...postDetail, likedByMe: false, likeCount: 3 })),
      http.delete(likeUrl, remove),
    );
    window.history.replaceState({}, '', postPath);
    renderStack({ native: true, reducedMotion: true });
    await user.click(await screen.findByRole('button', { name: '좋아요 4' }));
    const retry = await screen.findByRole('button', { name: '좋아요 상태 다시 확인' });
    expect(screen.getByRole('button', { name: '좋아요 4', pressed: true })).toBeDisabled();
    await user.click(retry);
    expect(await screen.findByRole('button', { name: '좋아요 3', pressed: false })).toBeEnabled();
    expect(remove).toHaveBeenCalledTimes(1);
  },
);

it('사진 실패 시 상세를 한 번 다시 조회하고 반복 실패를 안내한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const refresh = holdResponse();
  const read = vi.fn<() => Promise<Response>>(async () => {
    if (read.mock.calls.length === 2) {
      await refresh.ready;
    }

    return HttpResponse.json(postDetail);
  });
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  fireEvent.error(within(first).getByAltText(''));

  try {
    expect(
      await screen.findByRole('region', { name: '활동 인증을 불러오고 있어요', busy: true }),
    ).toBeVisible();
  } finally {
    refresh.release();
  }
  const refreshed = await screen.findByRole('button', { name: /1번째 사진 크게 보기/ });
  fireEvent.error(within(refreshed).getByAltText(''));
  expect(await screen.findByText('사진을 불러오지 못했어요')).toBeVisible();
  expect(read).toHaveBeenCalledTimes(2);
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
  expect(await screen.findByText('인증 본문')).toBeVisible();
});

it('사진 주소 재조회가 실패하면 오류를 표시하고 사용자가 다시 조회할 수 있다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  server.use(http.get(postUrl, () => new HttpResponse(null, { status: 503 }), { once: true }));
  fireEvent.error(within(first).getByAltText(''));
  expect(await screen.findByText('사진을 불러오지 못했어요')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('인증 본문')).toBeVisible();
  expect(read).toHaveBeenCalledTimes(2);
});

it('실패했던 사진이 로드된 뒤 새로운 오류는 다시 한 번 자동 조회한다', async () => {
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  fireEvent.error(within(first).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  const freshFirst = await screen.findByRole('button', { name: /1번째 사진 크게 보기/ });
  fireEvent.load(within(freshFirst).getByAltText(''));
  const second = screen.getByRole('button', { name: /2번째 사진 크게 보기/ });
  fireEvent.error(within(second).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
});

it('다른 사진의 성공으로 실패한 사진의 재조회 제한을 해제하지 않는다', async () => {
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  fireEvent.error(within(first).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  const second = await screen.findByRole('button', { name: /2번째 사진 크게 보기/ });
  fireEvent.load(within(second).getByAltText(''));
  fireEvent.error(
    within(screen.getByRole('button', { name: /1번째 사진 크게 보기/ })).getByAltText(''),
  );
  expect(await screen.findByText('사진을 불러오지 못했어요')).toBeVisible();
  expect(read).toHaveBeenCalledTimes(2);
});

it('서버가 잘못된 글 ID를 거부하면 활동 목록 복귀를 제공한다', async () => {
  mockActivity();
  const request = vi.fn<() => Response>(() => new HttpResponse(null, { status: 400 }));
  server.use(http.get(`${apiBaseUrl}/api/gatherings/7/posts/:postId`, request));
  window.history.replaceState({}, '', '/gatherings/7/posts/invalid');
  renderStack({ native: true, reducedMotion: true });
  expect(await screen.findByRole('button', { name: '활동 목록으로' })).toBeVisible();
  expect(request).toHaveBeenCalledOnce();
});

it.each([403, 404])('인증 글 재조회가 %i이면 이전 본문과 사진을 숨긴다', async (status) => {
  mockActivity();
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail), { once: true }),
    http.get(postUrl, () => new HttpResponse(null, { status })),
  );
  window.history.replaceState({}, '', postPath);
  const { queryClient } = renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  await screen.findByText('인증 본문');
  await act(() =>
    queryClient.refetchQueries({
      queryKey: readPostQueryKey({ path: { gatheringId: '7', postId: '3' } }),
    }),
  );
  expect(
    await screen.findByText(
      status === 403 ? '활동 인증을 볼 권한이 없어요' : '인증 글을 찾을 수 없어요',
    ),
  ).toBeVisible();
  expect(screen.queryByText('인증 본문')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /사진 크게 보기/ })).not.toBeInTheDocument();
});

it('요청한 글 ID와 응답이 다르면 활동 목록으로 안내한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  server.use(http.get(postUrl, () => HttpResponse.json({ ...postDetail, id: 4 })));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  await user.click(await screen.findByRole('button', { name: '활동 목록으로' }));
  expect(await screen.findByText('목록 본문')).toBeVisible();
});

it('열린 글의 삭제를 확인하면 활동 목록을 무효화하고 직접 당길 때 갱신한다', async () => {
  const user = userEvent.setup();
  const activity = mockActivity();
  server.use(http.get(postUrl, () => new HttpResponse(null, { status: 404 })));
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  await user.click(
    await screen.findByRole(
      'button',
      { name: /김야뿌님의 활동 인증 상세 보기/ },
      { timeout: 10000 },
    ),
  );
  await user.click(await screen.findByRole('button', { name: '활동 목록으로' }));
  const restored = await screen.findByText('목록 본문');
  expect(activity).toHaveBeenCalledTimes(1);
  pullToRefresh(restored);
  await waitFor(() => expect(activity).toHaveBeenCalledTimes(2));
}, 15000);

function setupCertificationDelete(detail: boolean, status = 204, otherPost = false) {
  const mine = { ...certification(3, 2, '김야뿌', '내 인증'), authorId: 1 };
  const other = certification(4, 2, '이야뿌', '다른 인증');
  let deleted = false;
  const remove = vi.fn<(request: Request) => Promise<Response>>(async () => {
    await delay(50);
    deleted = status === 204 || status === 404;

    return new HttpResponse(null, { status });
  });
  const read = vi.fn<() => Response>(() => HttpResponse.json({ ...postDetail, authorId: 1 }));
  const activity = vi.fn<() => Response>(() =>
    HttpResponse.json({
      ...fakeGatheringActivityResponse(),
      weeks: [{ week: 2, completed: !deleted || otherPost }],
      items: [...(deleted ? [] : [mine]), ...(otherPost ? [other] : [])],
      canWrite: !remove.mock.calls.length || ![403, 409].includes(status),
      nextCursor: null,
    }),
  );
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, activity),
    http.get(postUrl, read),
    http.delete(postUrl, ({ request }) => remove(request)),
  );
  window.history.replaceState({}, '', detail ? postPath : '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true, reducedMotion: true, staleTime: 30000 });

  return { queryClient, remove, read, activity };
}

async function openDeleteDialog() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: '내 활동 인증 관리' }, { timeout: 10000 }),
  );
  await user.click(await screen.findByRole('menuitem', { name: '삭제' }));

  return screen.findByRole('alertdialog');
}

it('목록에서 인증 삭제를 취소하면 요청하지 않고 마지막 글 삭제 후 서버 도장을 표시한다', async () => {
  const user = userEvent.setup();
  const { remove } = setupCertificationDelete(false);
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '취소' }));
  expect(remove).not.toHaveBeenCalled();
  expect(screen.getByText('내 인증')).toBeVisible();
  const confirm = within(await openDeleteDialog()).getByRole('button', { name: '삭제' });
  await user.dblClick(confirm);
  expect(await screen.findByText('인증 게시물을 삭제했어요')).toBeVisible();
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 대기']));
  expect(screen.queryByText('내 인증')).not.toBeInTheDocument();
  expect(remove).toHaveBeenCalledOnce();
  expect(remove.mock.calls[0]?.[0].body).toBeNull();
  expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity');
}, 15000);

it('인증 상세에서 삭제하면 상세와 댓글을 비우고 다른 글이 남은 활동 탭으로 복귀한다', async () => {
  const user = userEvent.setup();
  const { queryClient, read } = setupCertificationDelete(true, 204, true);
  const path = { gatheringId: '7', postId: '3' };
  const comments = readInfiniteQueryKey({ path });
  const other = readInfiniteQueryKey({ path: { ...path, postId: '4' } });
  queryClient.setQueryData(comments, { pages: [] });
  queryClient.setQueryData(other, { pages: [] });
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  await waitFor(() =>
    expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
  );
  await waitFor(() => expect(screen.queryByText('인증 본문')).not.toBeInTheDocument());
  expect(await screen.findByText('다른 인증')).toBeVisible();
  expect(screen.queryByText('내 인증')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument();
  expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 완료']);
  expect(queryClient.getQueryData(readPostQueryKey({ path }))).toBeUndefined();
  expect(read).toHaveBeenCalledOnce();
  expect(queryClient.getQueryData(comments)).toBeUndefined();
  expect(queryClient.getQueryData(other)).toBeDefined();
  act(() => window.history.back());
  await waitFor(() => expect(location.pathname).toBe('/dining'));
  expect(screen.queryByText('인증 본문')).not.toBeInTheDocument();
}, 15000);

it.each([403, 409])('인증 삭제가 %i이면 권한을 갱신하고 글은 유지한다', async (status) => {
  const user = userEvent.setup();
  const { remove, activity } = setupCertificationDelete(false, status);
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  await waitFor(() => expect(activity).toHaveBeenCalledTimes(2));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument(),
  );
  expect(screen.getByText('내 인증')).toBeVisible();
  expect(remove).toHaveBeenCalledOnce();
});

it('인증 삭제가 404이면 성공으로 안내하지 않고 목록으로 돌아간다', async () => {
  const user = userEvent.setup();
  setupCertificationDelete(true, 404);
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  expect(await screen.findByText('이미 삭제된 인증 게시물이에요.')).toBeVisible();
  await waitFor(() => expect(location.pathname).toBe('/gatherings/7'));
  expect(await screen.findByText('아직 등록된 활동 인증이 없어요.')).toBeVisible();
});

it('인증 삭제 응답이 유실되면 재전송 전 조회만 재시도한다', async () => {
  const user = userEvent.setup();

  // 결과 확인 실패는 오류 경계에서 처리하며 재시도할 수 있다.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { remove, read, queryClient } = setupCertificationDelete(false, 503);
  server.use(http.get(postUrl, () => HttpResponse.error(), { once: true }));
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  await user.click(await screen.findByRole('button', { name: '삭제 결과 다시 확인' }));
  expect(await screen.findByText('인증 게시물이 남아 있어요. 삭제하지 못했어요.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '확인' }));
  expect(await screen.findByText('삭제하지 못했어요. 다시 시도해 주세요.')).toBeVisible();
  expect(read).toHaveBeenCalledOnce();
  expect(remove).toHaveBeenCalledOnce();
  expect(screen.getByText('내 인증')).toBeVisible();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
});

it('인증 삭제 후 활동 재조회만 실패해도 삭제된 글을 숨기고 조회만 다시 시도한다', async () => {
  const user = userEvent.setup();
  const { remove } = setupCertificationDelete(false);
  const dialog = within(await openDeleteDialog());
  server.use(http.get(activityUrl, () => new HttpResponse(null, { status: 503 }), { once: true }));
  await user.click(dialog.getByRole('button', { name: '삭제' }));
  expect(await screen.findByText('활동 기록을 불러오지 못했어요')).toBeVisible();
  const retry = screen.getByRole('button', { name: '다시 시도' });
  expect(screen.queryByText('내 인증')).not.toBeInTheDocument();
  await user.click(retry);
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 대기']));
  expect(remove).toHaveBeenCalledOnce();
});

it('인증 삭제 뒤 연결이 끊겨 상세가 404이면 목록으로 복귀하고 직접 갱신한다', async () => {
  const user = userEvent.setup();
  setupCertificationDelete(true);
  const dialog = within(await openDeleteDialog());
  const lost = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(
    http.delete(postUrl, lost),
    http.get(postUrl, () => new HttpResponse(null, { status: 404 })),
    http.get(activityUrl, () =>
      HttpResponse.json({
        ...fakeGatheringActivityResponse(),
        weeks: [{ week: 2, completed: false }],
        canWrite: true,
        items: [],
        nextCursor: null,
      }),
    ),
  );
  await user.click(dialog.getByRole('button', { name: '삭제' }));
  await user.click(await screen.findByRole('button', { name: /활동 목록으로|삭제된 글 확인/ }));
  await waitFor(() => expect(location.pathname).toBe('/gatherings/7'));
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 완료']));
  pullToRefresh(await screen.findByText('내 인증'));
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 대기']));
  expect(lost).toHaveBeenCalledOnce();
});

it('본인 글의 활동 권한 조회가 실패해도 본문은 보여주고 삭제 메뉴는 숨긴다', async () => {
  server.use(
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, authorId: 1 })),
    http.get(activityUrl, () => new HttpResponse(null, { status: 503 })),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  expect(await screen.findByText('인증 본문', {}, { timeout: 10000 })).toBeVisible();
  expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument();
});

it('본인 글의 활동 권한 재조회에 실패하면 캐시된 쓰기 권한으로 삭제 메뉴를 열지 않는다', async () => {
  const { queryClient } = setupCertificationDelete(true);
  expect(
    await screen.findByRole('button', { name: '내 활동 인증 관리' }, { timeout: 10000 }),
  ).toBeVisible();
  server.use(http.get(activityUrl, () => new HttpResponse(null, { status: 503 })));
  await act(() =>
    queryClient.refetchQueries({ queryKey: read2InfiniteQueryKey({ path: { gatheringId: '7' } }) }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument(),
  );
  expect(screen.getByText('인증 본문')).toBeVisible();
});

it('비멤버도 댓글을 등록하고 응답 전에는 중복 제출을 막으며 성공 후 초안을 비운다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const bodies: unknown[] = [];
  let saved = false;
  server.use(
    http.get(commentsUrl, () =>
      HttpResponse.json({
        items: saved ? [{ ...comment, id: 2, body: '함께해요' }, comment] : [comment],
        nextCursor: null,
      }),
    ),
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, commentCount: saved ? 2 : 1 })),
    http.post(commentsUrl, async ({ request }) => {
      bodies.push(await request.json());
      await gate;
      saved = true;

      return HttpResponse.json(
        { comment: { ...comment, id: 2, body: '함께해요' }, commentCount: 2 },
        { status: 201 },
      );
    }),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '함께해요');
  const submit = screen.getByRole('button', { name: '댓글 등록' });
  await user.click(submit);
  await waitFor(() => expect(bodies).toHaveLength(1));
  fireEvent.submit(screen.getByRole('form', { name: '댓글 등록' }));
  expect(bodies).toEqual([{ body: '함께해요' }]);
  expect(input).toHaveValue('함께해요');
  release?.();
  await waitFor(() => expect(input).toHaveValue(''));
  expect(await screen.findByText('함께해요')).toBeVisible();
  expect(screen.getByRole('heading', { name: '댓글 2' })).toBeVisible();
  await user.type(input, '함께해요');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  await waitFor(() => expect(bodies).toEqual([{ body: '함께해요' }, { body: '함께해요' }]));
}, 15000);

it('댓글 등록 종료 응답은 초안을 보존하고 재전송을 차단한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const post = vi.fn<() => Response>(() =>
    HttpResponse.json(
      { code: 'GATHERING_COMMENT_CREATE_CLOSED', message: '종료' },
      { status: 409 },
    ),
  );
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '댓글 초안');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(await screen.findByText('종료된 소모임에는 댓글을 작성할 수 없어요')).toBeVisible();
  expect(input).toHaveValue('댓글 초안');
  expect(input).toBeDisabled();
  expect(post).toHaveBeenCalledTimes(1);
});

it('댓글 등록 통신 실패는 초안과 집계를 유지하고 자동 재전송하지 않는다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const post = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '보존할 초안');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(
    await screen.findByText('댓글 등록을 확인하지 못했어요. 댓글 목록을 확인해 주세요.'),
  ).toBeVisible();
  expect(input).toHaveValue('보존할 초안');
  expect(screen.getByRole('heading', { name: '댓글 1' })).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
});

it('댓글 등록 결과가 불명이면 조회 성공 전까지 전송을 막고 조회만 다시 시도한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let reads = 0;
  const post = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(
    http.get(commentsUrl, () => {
      reads += 1;

      return reads === 2
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json({ items: [comment], nextCursor: null });
    }),
    http.post(commentsUrl, post),
  );
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await screen.findByText('인증 댓글');
  await user.type(input, '결과 불명 초안');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  const retry = await screen.findByRole('button', { name: '다시 확인' });
  expect(input).toBeDisabled();
  expect(input).toHaveValue('결과 불명 초안');
  await user.click(retry);
  await waitFor(() => expect(input).toBeEnabled());
  expect(post).toHaveBeenCalledTimes(1);
  expect(reads).toBe(3);
}, 15000);

it('사진 주소 재조회 중 입력한 댓글 초안을 유지한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '사진 확인 중 초안');
  const photo = screen.getByRole('button', { name: /1번째 사진 크게 보기/ });
  fireEvent.error(within(photo).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('textbox', { name: '댓글 작성' })).toHaveValue(
    '사진 확인 중 초안',
  );
}, 15000);

it('댓글 등록 도중 계정이 바뀌면 이전 요청 성공을 새 계정 캐시에 반영하지 않는다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const post = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return HttpResponse.json(
      { comment: { ...comment, id: 9, body: '이전 계정의 댓글' }, commentCount: 2 },
      { status: 201 },
    );
  });
  server.use(http.post(commentsUrl, post));
  const { queryClient } = openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '이전 계정의 댓글');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  act(() => {
    void queryClient.setQueryData(nativeSessionQueryKey, {
      ...signedIn,
      session: { ...signedIn.session, userId: 2, sessionId: 'new-account' },
    });
  });
  release?.();
  await waitFor(() => expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue(''));
  expect(screen.queryByText('이전 계정의 댓글')).not.toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: '댓글 1' })).toBeVisible();
}, 15000);

it('같은 렌더에서 두 번 제출해도 댓글 요청을 한 번만 보낸다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const post = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return HttpResponse.json({ comment: { ...comment, id: 2 }, commentCount: 2 }, { status: 201 });
  });
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '댓글');
  const form = screen.getByRole<HTMLFormElement>('form', { name: '댓글 등록' });
  act(() => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  release?.();
}, 15000);

it('오프라인 상태의 댓글 요청은 재연결 때까지 보류하지 않는다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const post = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await screen.findByText('인증 댓글');
  await user.type(input, '오프라인 초안');

  try {
    act(() => onlineManager.setOnline(false));
    await user.click(screen.getByRole('button', { name: '댓글 등록' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(input).toHaveValue('오프라인 초안');
  } finally {
    act(() => onlineManager.setOnline(true));
  }
}, 15000);

it('좋아요 요청 중 상세를 닫으면 롤백하고 이전 화면에 오류 스낵바를 표시하지 않는다', async () => {
  const user = userEvent.setup();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const remove = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return new HttpResponse(null, { status: 503 });
  });
  mockActivity();
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail)),
    http.delete(likeUrl, remove),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  await user.click(
    await screen.findByRole(
      'button',
      { name: /김야뿌님의 활동 인증 상세 보기/ },
      { timeout: 10000 },
    ),
  );
  await user.click(await screen.findByRole('button', { name: '좋아요 4' }));
  await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
  act(() => window.history.back());
  await waitFor(() => expect(window.location.search).toBe('?tab=activity'));
  release?.();
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(screen.getByText('목록 본문')).toBeVisible();
  expect(
    screen.queryByText('좋아요 요청 중 문제가 발생했어요. 현재 상태를 확인해 주세요.'),
  ).not.toBeInTheDocument();
}, 15000);

it('댓글 전송 중 사진 재조회가 끝나도 초안과 전송 상태를 유지하고 성공 시 비운다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let saved = false;
  const post = vi.fn<() => Promise<Response>>(async () => {
    await gate;
    saved = true;

    return HttpResponse.json(
      { comment: { ...comment, id: 2, body: '사진과 댓글' }, commentCount: 2 },
      { status: 201 },
    );
  });
  const readPost = vi.fn<() => Response>(() =>
    HttpResponse.json({ ...postDetail, commentCount: saved ? 2 : 1 }),
  );
  server.use(
    http.get(postUrl, readPost),
    http.get(commentsUrl, () =>
      HttpResponse.json({
        items: saved ? [{ ...comment, id: 2, body: '사진과 댓글' }, comment] : [comment],
        nextCursor: null,
      }),
    ),
    http.post(commentsUrl, post),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true });
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '사진과 댓글');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  fireEvent.error(
    within(screen.getByRole('button', { name: /1번째 사진 크게 보기/ })).getByAltText(''),
  );
  await waitFor(() => expect(readPost).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('textbox', { name: '댓글 작성' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue('사진과 댓글');
  release?.();
  await waitFor(() => expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue(''));
  expect(await screen.findByText('사진과 댓글')).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
}, 15000);

it('댓글 등록 중 글을 찾을 수 없으면 안내를 표시하고 화면과 초안을 유지한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const request = vi.fn<() => Response>(() => new HttpResponse(null, { status: 404 }));
  server.use(http.post(commentsUrl, request));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '남겨둔 댓글');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(await screen.findByText('인증 글을 찾을 수 없어 댓글을 등록하지 못했어요')).toBeVisible();
  expect(screen.getByText('인증 본문')).toBeVisible();
  expect(input).toHaveValue('남겨둔 댓글');
  expect(screen.getByRole('heading', { name: '댓글 1' })).toBeVisible();
  expect(screen.queryByRole('button', { name: '활동 목록으로' })).not.toBeInTheDocument();
  expect(request).toHaveBeenCalledOnce();
}, 15000);

const ownCommentUrl = `${commentsUrl}/1`;

async function startCommentEdit() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: /인증 댓글 댓글 수정$/ }, { timeout: 10000 }),
  );
  const input = screen.getByRole('textbox', { name: '댓글 수정' });
  await user.clear(input);
  await user.type(input, '  수정한 내용  ');

  return input;
}

async function confirmCommentDelete() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: /인증 댓글 댓글 삭제$/ }, { timeout: 10000 }),
  );
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: '삭제' }));
}

it('비멤버의 본인 댓글 수정은 초안을 분리하고 최초 시각과 순서, 집계를 유지한다', async () => {
  const activity = mockActivity();
  const gate = holdResponse();
  const saved = {
    ...comment,
    body: '수정한 내용',
    edited: true,
    editedAt: new Date().toISOString(),
  };
  const bodies: unknown[] = [];
  const patch = async ({ request }: { request: Request }) => {
    bodies.push(await request.json());
    await gate.ready;

    return HttpResponse.json(saved);
  };
  let reads = 0;
  server.use(
    http.patch(ownCommentUrl, patch),
    http.get(commentsUrl, () =>
      HttpResponse.json({
        items: [{ ...comment, id: 2, authorId: 2, body: '다른 댓글' }, reads++ ? saved : comment],
        nextCursor: null,
      }),
    ),
  );
  const { queryClient } = openPostWithComments(2);
  const user = userEvent.setup();
  await user.type(
    await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 }),
    '등록 초안',
  );
  const section = within(await screen.findByRole('region', { name: '댓글' }));
  expect(section.getAllByRole('listitem')).toHaveLength(2);
  const before = section.getAllByRole('listitem')[1]?.textContent;
  const calls = activity.mock.calls.length;
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const input = await startCommentEdit();
  const form = screen.getByRole<HTMLFormElement>('form', { name: '댓글 수정' });
  act(() => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await waitFor(() => expect(bodies).toEqual([{ body: '수정한 내용' }]));
  expect(input).toBeDisabled();
  gate.release();
  await screen.findByText('(수정됨)');
  expect(section.getAllByRole('listitem')[1]?.textContent).toBe(
    before?.replace('인증 댓글', '수정한 내용 (수정됨)'),
  );
  expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue('등록 초안');
  expect(section.getByRole('heading')).toHaveTextContent('댓글 2');
  expect(invalidate).toHaveBeenCalledExactlyOnceWith({
    queryKey: readInfiniteQueryKey({ path: { gatheringId: '7', postId: '3' } }),
  });
  expect(activity).toHaveBeenCalledTimes(calls);
  await waitFor(() => expect(reads).toBe(2));
});

it.each([1, 0])('댓글 수가 %i일 때 삭제 204 이후 서버 집계를 그대로 반영한다', async (count) => {
  let deleted = false;
  mockActivity();
  server.use(
    http.delete(ownCommentUrl, () => {
      deleted = true;

      return new HttpResponse(null, { status: 204 });
    }),
    http.get(commentsUrl, () =>
      HttpResponse.json({ items: deleted ? [] : [comment], nextCursor: null }),
    ),
    http.get(postUrl, () =>
      HttpResponse.json({ ...postDetail, commentCount: deleted ? 0 : count }),
    ),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, reducedMotion: true, staleTime: 30000 });
  await confirmCommentDelete();
  expect(await screen.findByText('아직 댓글이 없어요.')).toBeVisible();
  expect(await screen.findByRole('heading', { name: '댓글 0' })).toBeVisible();
});

it.each([403, 404, 409])('댓글 수정 %i 오류를 안내하고 수정 초안을 유지한다', async (status) => {
  const user = userEvent.setup();
  mockActivity();
  server.use(http.patch(ownCommentUrl, () => new HttpResponse(null, { status })));
  openPostWithComments();
  const input = await startCommentEdit();
  await user.click(screen.getByRole('button', { name: '댓글 수정 완료' }));
  expect(await screen.findByText('댓글을 수정하지 못했어요')).toBeVisible();
  expect(input).toHaveValue('  수정한 내용  ');
  expect(input).toBeEnabled();
  expect(screen.getByText('인증 댓글')).toBeVisible();
});

it.each([404, 409, '통신'])('댓글 삭제 %s 오류를 안내하고 댓글을 유지한다', async (status) => {
  mockActivity();
  server.use(
    http.delete(ownCommentUrl, () =>
      typeof status === 'number' ? new HttpResponse(null, { status }) : HttpResponse.error(),
    ),
  );
  openPostWithComments();
  await confirmCommentDelete();
  expect(await screen.findByText('댓글을 삭제하지 못했어요')).toBeVisible();
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(screen.getByText('인증 댓글')).toBeVisible();
  expect(screen.getByRole('button', { name: /인증 댓글 댓글 삭제$/ })).toBeEnabled();
});
function setupCertificationEdit(
  path: string,
  {
    authorId = 1,
    canWrite = true,
    body = '인증 본문',
  }: {
    authorId?: number | null;
    canWrite?: boolean;
    body?: string | null;
  } = {},
) {
  const post = { ...postDetail, authorId, body };
  const activity = {
    weeks: [
      { week: 1, completed: true },
      { week: 2, completed: true },
    ],
    items: authorId === null ? [] : [{ ...certification(3, 2, '김야뿌', '목록 본문'), authorId }],
    canWrite,
    nextCursor: null,
  };
  const save = vi.fn<() => Response>(() => new HttpResponse(null, { status: 204 }));
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, () => HttpResponse.json(activity)),
    http.get(postUrl, () => HttpResponse.json(post)),
    http.get(commentsUrl, () => HttpResponse.json({ items: [], nextCursor: null })),
    http.put(postUrl, save),
  );
  window.history.replaceState({}, '', path);
  const { queryClient } = renderStack({ native: true, reducedMotion: true, staleTime: 30000 });

  return { queryClient, save, post, activity };
}

it.each(['/gatherings/7?tab=activity', postPath])(
  '인증 수정 · %s에서 상세 원본을 복원하고 주차를 바꾼 후 취소한다',
  async (path) => {
    const user = userEvent.setup();
    const { save, queryClient, post } = setupCertificationEdit(path);
    await user.click(
      await screen.findByRole('button', { name: '내 활동 인증 관리' }, { timeout: 10000 }),
    );
    await user.click(await screen.findByRole('menuitem', { name: '수정' }));
    const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
    expect(location.pathname).toBe(`${postPath}/edit`);
    const body = form.getByRole('textbox');
    expect(body).toHaveValue('인증 본문');
    expect(form.getAllByRole('img').map((img) => img.getAttribute('src'))).toEqual(post.photoUrls);
    const week = form.getByRole('combobox', { name: '주차' });
    expect(week).toHaveTextContent('2주차');
    await user.click(week);
    await user.click(await screen.findByRole('option', { name: '1주차' }));
    await user.clear(body);
    await user.type(body, '새 초안');
    await user.click(form.getByRole('button', { name: '사진 1 삭제' }));
    post.body = '재조회한 본문';
    await act(() =>
      queryClient.refetchQueries({
        queryKey: readPostQueryKey({ path: { gatheringId: '7', postId: '3' } }),
      }),
    );
    expect(body).toHaveValue('새 초안');
    expect(week).toHaveTextContent('1주차');
    expect(form.getByRole('img')).toHaveAttribute('src', post.photoUrls[1]);
    await user.click(form.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() => expect(location.pathname + location.search).toBe(path));
    expect(save).not.toHaveBeenCalled();
    expect(screen.queryByDisplayValue('새 초안')).not.toBeInTheDocument();
  },
  15000,
);

it('인증 수정 · 직접 진입하면 빈 본문을 복원하고 뒤로가기로 글 상세와 활동 탭에 돌아간다', async () => {
  setupCertificationEdit(`${postPath}/edit`, { body: null });
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  expect(form.getByRole('textbox')).toHaveValue('');
  expect(form.getByRole('button', { name: '수정 완료' })).toBeEnabled();
  window.history.back();
  await waitFor(() => expect(location.pathname).toBe(postPath));
  window.history.back();
  await waitFor(() =>
    expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
  );
}, 15000);

it.each([400, 404, 409, 503])(
  '인증 수정 · 활동 재조회가 %i로 실패해도 작성하던 초안을 유지한다',
  async (status) => {
    const { queryClient } = setupCertificationEdit(`${postPath}/edit`);
    const user = userEvent.setup();
    const form = await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 });
    const input = within(form).getByRole('textbox');
    await user.clear(input);
    await user.type(input, '작성 중');
    server.use(http.get(activityUrl, () => new HttpResponse(null, { status })));
    await act(() =>
      queryClient.refetchQueries({
        queryKey: read2InfiniteQueryKey({ path: { gatheringId: '7' } }),
      }),
    );
    expect(
      within(screen.getByRole('form', { name: '인증 수정' })).getByRole('textbox'),
    ).toHaveValue('작성 중');
    expect(screen.queryByText('수정할 인증 글을 불러오지 못했어요')).not.toBeInTheDocument();
  },
  15000,
);

it('인증 수정 · 기존 사진을 삭제하고 본문과 주차를 저장한다', async () => {
  const { save } = setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.click(form.getByRole('button', { name: '사진 1 삭제' }));
  await user.clear(form.getByRole('textbox'));
  await user.click(form.getByRole('combobox', { name: '주차' }));
  await user.click(await screen.findByRole('option', { name: '1주차' }));
  const requests: unknown[] = [];
  server.use(
    http.put(postUrl, async ({ request }) => {
      requests.push(await request.json());

      return new HttpResponse(null, { status: 204 });
    }),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  await waitFor(() =>
    expect(requests).toEqual([{ weekNumber: 1, body: null, photoReferences: ['storage/a'] }]),
  );
  await waitFor(() => expect(location.pathname).toBe(postPath));
  expect(save).not.toHaveBeenCalled();
}, 15000);

it('인증 수정 · 저장이 거부되면 본문과 사진 초안을 보존한다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.clear(form.getByRole('textbox'));
  await user.type(form.getByRole('textbox'), '유지할 본문');
  server.use(
    http.put(postUrl, () =>
      HttpResponse.json({ code: 'INVALID_GATHERING_REQUEST', message: '오류' }, { status: 400 }),
    ),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  expect(await form.findByRole('alert')).toHaveTextContent('수정 내용을 확인');
  expect(form.getByRole('textbox')).toHaveValue('유지할 본문');
  expect(form.getAllByRole('img')).toHaveLength(2);
}, 15000);

it('인증 수정 · 새 사진을 예약하고 전송한 참조를 기존 사진 뒤에 저장한다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  const requests: unknown[] = [];
  let authorization: string | null = null;
  server.use(
    http.post(`${postUrl}/photo-uploads`, () =>
      HttpResponse.json(
        {
          reference: 'gathering-post-uploads/new',
          uploadUrl: 'https://storage.test/gathering-post-uploads/new',
          uploadHeaders: { 'Content-Type': 'image/png' },
          uploadExpiresAt: new Date(Date.now() + 300000).toISOString(),
          reservationExpiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
        { status: 201 },
      ),
    ),
    http.put('https://storage.test/gathering-post-uploads/new', ({ request }) => {
      authorization = request.headers.get('authorization');

      return new HttpResponse(null, { status: 200 });
    }),
    http.put(postUrl, async ({ request }) => {
      requests.push(await request.json());

      return new HttpResponse(null, { status: 204 });
    }),
  );
  await user.upload(
    form.getByLabelText('사진 선택'),
    new File(['abc'], 'test.png', { type: 'image/png' }),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  await waitFor(() =>
    expect(requests).toEqual([
      {
        weekNumber: 2,
        body: '인증 본문',
        photoReferences: ['storage/b', 'storage/a', 'gathering-post-uploads/new'],
      },
    ]),
  );
  expect(authorization).toBeNull();
}, 15000);

it('인증 수정 · 서버 내용이 다르면 초안을 보존하고 재시도를 허용한다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.clear(form.getByRole('textbox'));
  await user.type(form.getByRole('textbox'), '저장 결과 확인');
  let calls = 0;
  server.use(
    http.put(postUrl, () => {
      calls += 1;

      return HttpResponse.error();
    }),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  expect(await form.findByRole('alert')).toHaveTextContent('저장된 내용이 달라요');
  expect(form.getByRole('textbox')).toHaveValue('저장 결과 확인');
  expect(form.getByRole('button', { name: '수정 완료' })).toBeEnabled();
  expect(calls).toBe(1);
  server.use(http.put(postUrl, () => new HttpResponse(null, { status: 204 })));
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  await waitFor(() => expect(location.pathname).toBe(postPath));
}, 15000);

it('인증 수정 · 서버 결과를 읽지 못하면 초안을 유지하고 재전송을 막는다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.clear(form.getByRole('textbox'));
  await user.type(form.getByRole('textbox'), '확인할 초안');
  server.use(
    http.put(postUrl, () => HttpResponse.error()),
    http.get(postUrl, () => new HttpResponse(null, { status: 503 })),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  expect(await form.findByRole('alert')).toHaveTextContent('수정 결과를 확인하지 못했어요');
  expect(form.getByRole('textbox')).toHaveValue('확인할 초안');
  expect(form.getByRole('button', { name: '수정 완료' })).toBeDisabled();
}, 15000);

/** 생성 API 경로와 실제 Stackflow Activity를 함께 사용해 모아보기 이동을 검증합니다. */
it('인증 목록에서 사진을 찾아 상세 뷰어를 닫은 뒤 목록으로 돌아간다', async () => {
  const user = userEvent.setup();
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  window.history.replaceState({}, '', '/team-attendance/proofs');
  const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
  const { queryClient } = renderStack({ reducedMotion: true });
  const gallery = within(await waitForTopHeading('팀 세션 인증'));
  await user.click(await gallery.findByRole('link', { name: /웹 1팀/ }));
  await waitFor(() => {
    expect(window.location.pathname).toBe('/team-attendance/proofs/701');
    expect(new URLSearchParams(window.location.search).get('photoId')).toBe('101');
  });
  const photoQuery = { name: /웹 1팀.*(사진|전체)/ };
  const openPhoto = await screen.findByRole('button', photoQuery);
  const card = screen
    .getAllByRole('article')
    .find((article) => within(article).queryByRole('button', photoQuery) === openPhoto);
  expect(card).toBeInTheDocument();
  await waitFor(() => expect(scroll.mock.contexts).toContain(card));
  await user.click(openPhoto);
  expect(await screen.findByRole('dialog', { name: '이미지 전체보기' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  await user.click(openPhoto);
  expect(await screen.findByRole('dialog', { name: '이미지 전체보기' })).toBeVisible();
  let releaseGallery: (() => void) | undefined;
  const galleryPending = new Promise<void>((resolve) => {
    releaseGallery = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/701/team-attendance-photos/feed`, () =>
      HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 }),
    ),
    http.get(`${apiBaseUrl}/api/generations/28/team-attendance-photos`, async () => {
      await galleryPending;

      return HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 });
    }),
  );
  await act(() =>
    queryClient.invalidateQueries({ queryKey: read1QueryKey({ path: { sessionId: 701 } }) }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: '이미지 전체보기' })).not.toBeInTheDocument(),
  );
  expect(screen.queryByRole('button', { name: /웹 1팀.*(사진|전체)/ })).not.toBeInTheDocument();
  const feed = within(await waitForTopHeading('팀 세션 인증'));
  await user.click(feed.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(window.location.pathname).toBe('/team-attendance/proofs'));
  expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument();
  releaseGallery?.();
  expect(await screen.findByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요');
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
}, 20000);

it.each([
  ['/api/generations/28/team-attendance-photos', 'TEAM_PHOTO_NOT_ELIGIBLE'],
  ['/api/sessions/current-week/team-attendance-photos', 'TEAM_PHOTO_PROGRESS_NOT_ELIGIBLE'],
] as const)(
  '인증 첫 조회가 403이면 다시 시도해 복구한다: %s',
  async (path, code) => {
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-07T05:00:00Z'));
    server.use(
      ...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'),
      http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
        HttpResponse.json({
          ...currentWeekFixture,
          session: {
            ...currentWeekFixture.session,
            sessionId: 701,
            type: 'TEAM',
            attendanceStatus: 'NOT_ELIGIBLE',
          },
        }),
      ),
    );
    server.use(
      http.get(`${apiBaseUrl}${path}`, () => HttpResponse.json({ code }, { status: 403 })),
    );
    window.history.replaceState({}, '', '/team-attendance/proofs');
    renderStack({ reducedMotion: true });
    await waitForTopHeading('팀 세션 인증');
    expect(await screen.findByRole('alert', {}, { timeout: 10000 })).toHaveTextContent(
      '팀 세션 인증을 볼 권한이 없어요',
    );
    expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument();
    server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
  },
  20000,
);

it('인증 현황 재조회가 403이면 사진을 숨기고 다시 시도해 복구한다', async () => {
  const user = userEvent.setup();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-07T05:00:00Z'));
  server.use(
    ...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'),
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        ...currentWeekFixture,
        session: {
          ...currentWeekFixture.session,
          sessionId: 701,
          type: 'TEAM',
          attendanceStatus: 'NOT_ELIGIBLE',
        },
      }),
    ),
  );
  window.history.replaceState({}, '', '/team-attendance/proofs');
  const { queryClient } = renderStack({ reducedMotion: true });
  await waitForTopHeading('팀 세션 인증');
  expect(
    await screen.findByRole('progressbar', { name: '팀 인증 진행률' }, { timeout: 10000 }),
  ).toBeVisible();
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week/team-attendance-photos`, () =>
      HttpResponse.json({ code: 'TEAM_PHOTO_PROGRESS_NOT_ELIGIBLE' }, { status: 403 }),
    ),
  );
  await act(() => queryClient.invalidateQueries({ queryKey: find7QueryKey() }));
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요');
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
}, 20000);

it('인증 목록 재조회가 403이면 사진을 숨기고 다시 시도해 복구한다', async () => {
  const user = userEvent.setup();
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  window.history.replaceState({}, '', '/team-attendance/proofs');
  const { queryClient } = renderStack({ reducedMotion: true });
  const gallery = within(await waitForTopHeading('팀 세션 인증'));
  expect(await gallery.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
  server.use(
    http.get(`${apiBaseUrl}/api/generations/28/team-attendance-photos`, () =>
      HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 }),
    ),
  );
  await act(() =>
    queryClient.invalidateQueries({
      queryKey: find8QueryKey({ path: { generationId: 28 } }),
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /웹 1팀/ })).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요');
  server.use(...createTeamAttendanceGalleryHandlers(apiBaseUrl, 'https://assets.test'));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('link', { name: /웹 1팀/ })).toBeVisible();
}, 20000);

it('정적 모드에서는 모아보기 직접 링크에서 사진을 요청하지 않는다', async () => {
  vi.stubEnv('VITE_STATIC_CONTENT', 'true');
  const request = vi.fn<() => void>();
  server.use(
    ...[
      '/api/sessions/:sessionId/team-attendance-photos/feed',
      '/api/sessions/current-week/team-attendance-photos',
      '/api/generations/:generationId/team-attendance-photos',
    ].map((path) =>
      http.get(`${apiBaseUrl}${path}`, () => {
        request();

        return HttpResponse.error();
      }),
    ),
  );
  window.history.replaceState({}, '', '/team-attendance/proofs/701?photoId=101');
  renderStack({ reducedMotion: true });
  await waitForTopHeading('페이지를 찾을 수 없어요');
  expect(request).not.toHaveBeenCalled();
}, 15000);

const composePath = '/gatherings/7/posts/new';
const createUrl = `${apiBaseUrl}/api/gatherings/7/posts`;

function setupCertificationCreate(path = composePath, canWrite = true) {
  const existing = certification(3, 1, '김야뿌', '기존 인증');
  const activity = {
    weeks: [
      { week: 2, completed: false },
      { week: 1, completed: true },
    ],
    items: [existing],
    canWrite,
    nextCursor: null,
  };
  const read = vi.fn<() => Response>(() => HttpResponse.json(activity));
  const reserve = vi.fn<() => Response>(() =>
    HttpResponse.json(
      {
        reference: 'new-photo',
        uploadUrl: 'https://storage.test/new-photo',
        uploadHeaders: { 'Content-Type': 'image/png' },
        uploadExpiresAt: new Date(Date.now() + 300000).toISOString(),
        reservationExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      },
      { status: 201 },
    ),
  );
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, read),
    http.post(`${apiBaseUrl}/api/gatherings/7/post-photo-uploads`, reserve),
    http.put('https://storage.test/new-photo', () => new HttpResponse(null, { status: 200 })),
  );
  window.history.replaceState({}, '', path);
  const { queryClient } = renderStack({ native: true, reducedMotion: true, staleTime: 30000 });

  return { activity, read, reserve, queryClient };
}

async function fillCertification(user: ReturnType<typeof userEvent.setup>) {
  const form = within(
    await screen.findByRole('region', { name: '소모임 인증 작성' }, { timeout: 10000 }),
  );
  await user.type(form.getByRole('textbox'), '이번 활동');
  expect(form.getByRole('button', { name: '올리기' })).toBeDisabled();
  await user.upload(
    form.getByLabelText('사진 선택'),
    new File(['png'], 'photo.png', { type: 'image/png' }),
  );

  return form;
}

async function confirmCertification(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '올리기' }));
  const dialog = within(
    await screen.findByRole('alertdialog', { name: '인증 게시물을 올릴까요?' }),
  );
  await user.click(dialog.getByRole('button', { name: '올리기' }));
}

it('인증 등록 · 활동 탭에서 완료된 지난 주차에 추가하고 갱신된 두 글을 함께 표시한다', async () => {
  const { activity, reserve } = setupCertificationCreate('/gatherings/7?tab=activity');
  const requests: unknown[] = [];
  const saved = holdResponse();
  server.use(
    http.post(createUrl, async ({ request }) => {
      requests.push(await request.json());
      await saved.ready;
      activity.items.unshift(certification(4, 1, '이야뿌', '새 인증'));

      return HttpResponse.json({ ...postDetail, id: 4, week: 1 }, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '인증하기' }, { timeout: 10000 }));
  const form = await fillCertification(user);
  expect(location.pathname).toBe(composePath);
  const week = form.getByRole('combobox', { name: '주차' });
  expect(week).toHaveTextContent('2주차');
  await user.click(week);
  await user.click(await screen.findByRole('option', { name: '1주차' }));
  await user.click(form.getByRole('button', { name: '올리기' }));
  await user.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: '취소' }),
  );
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(reserve).not.toHaveBeenCalled();
  await confirmCertification(user);

  try {
    await waitFor(() =>
      expect(requests).toEqual([
        { weekNumber: 1, body: '이번 활동', photoReferences: ['new-photo'] },
      ]),
    );
    expect(week).toBeDisabled();
    expect(form.getByRole('button', { name: '올리는 중' })).toBeDisabled();
    expect(reserve).toHaveBeenCalledOnce();
  } finally {
    saved.release();
  }
  expect(await screen.findByText('새 인증')).toBeVisible();
  expect(screen.getByText('기존 인증')).toBeVisible();
  expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity');
}, 15000);

it.each([
  [403, 'GATHERING_POST_CREATE_FORBIDDEN', '지금은 활동 인증을 등록할 수 없어요.'],
  [409, 'GATHERING_POST_CREATE_CLOSED', '지금은 활동 인증을 등록할 수 없어요.'],
  [503, 'GATHERING_UNAVAILABLE', '등록 결과를 확인하지 못했어요. 활동 탭에서 확인해 주세요.'],
] as const)(
  '인증 등록 · 직접 진입 후 %i 응답은 초안을 보존하고 재전송을 막는다',
  async (status, code, message) => {
    const { read } = setupCertificationCreate();
    const save = vi.fn<() => Response>(() => HttpResponse.json({ code }, { status }));
    server.use(http.post(createUrl, save));
    const user = userEvent.setup();
    const form = await fillCertification(user);
    const count = read.mock.calls.length;
    await confirmCertification(user);
    expect(await form.findByText(message)).toBeVisible();
    await waitFor(() => expect(read.mock.calls.length).toBeGreaterThan(count));
    expect(form.getByRole('textbox')).toHaveValue('이번 활동');
    expect(form.getByRole('img')).toBeVisible();
    expect(form.getByRole('button', { name: '올리기' })).toBeDisabled();
    expect(save).toHaveBeenCalledOnce();
    await user.click(form.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() =>
      expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
    );
  },
  15000,
);

it('인증 등록 · 작성 권한이 없으면 직접 진입해도 입력과 사진 예약을 차단한다', async () => {
  const { reserve } = setupCertificationCreate(composePath, false);
  expect(
    await screen.findByText('지금은 활동 인증을 등록할 수 없어요', {}, { timeout: 10000 }),
  ).toBeVisible();
  expect(screen.queryByLabelText('사진 선택')).not.toBeInTheDocument();
  expect(reserve).not.toHaveBeenCalled();
});

it('인증 등록 · 미래 주차 거절 후 허용된 주차를 다시 선택하고 성공한 사진을 재사용한다', async () => {
  const { activity, reserve } = setupCertificationCreate();
  const requests: unknown[] = [];
  server.use(
    http.post(createUrl, async ({ request }) => {
      requests.push(await request.json());

      if (requests.length === 1) {
        activity.weeks = activity.weeks.filter(({ week }) => week === 1);

        return HttpResponse.json({ code: 'GATHERING_POST_FUTURE_WEEK' }, { status: 409 });
      }

      return HttpResponse.json({ ...postDetail, week: 1 }, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  const form = await fillCertification(user);
  await user.clear(form.getByRole('textbox'));
  await confirmCertification(user);
  expect(await form.findByText('선택한 주차를 다시 확인해 주세요.')).toBeVisible();
  await waitFor(() => expect(form.getByRole('button', { name: '올리기' })).toBeDisabled());
  await user.click(form.getByRole('combobox'));
  expect(await screen.findAllByRole('option')).toHaveLength(1);
  await user.click(screen.getByRole('option', { name: '1주차' }));
  await confirmCertification(user);
  await waitFor(() =>
    expect(requests).toEqual(
      [2, 1].map((weekNumber) => ({ weekNumber, body: null, photoReferences: ['new-photo'] })),
    ),
  );
  expect(reserve).toHaveBeenCalledOnce();
}, 15000);

it('인증 등록 · 서버가 사진 참조를 거절하면 해당 초안에서 재예약한다', async () => {
  const { reserve } = setupCertificationCreate();
  const save = vi.fn<() => Response>(() =>
    HttpResponse.json({ code: 'INVALID_GATHERING_PHOTO_UPLOAD' }, { status: 400 }),
  );
  server.use(http.post(createUrl, save));
  const user = userEvent.setup();
  const form = await fillCertification(user);
  await confirmCertification(user);
  await form.findByText('사진을 다시 업로드해 주세요.');
  expect(form.getByRole('textbox')).toHaveValue('이번 활동');
  await confirmCertification(user);
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(reserve).toHaveBeenCalledTimes(2);
}, 15000);

it('인증 등록 · 전송 중 뒤로 가도 완료 응답이 이전 화면의 탐색을 바꾸지 않는다', async () => {
  setupCertificationCreate();
  const response = holdResponse();
  let requestSignal: AbortSignal | undefined;
  server.use(
    http.post(createUrl, async ({ request }) => {
      requestSignal = request.signal;
      await response.ready;

      return HttpResponse.json(postDetail, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  const form = await fillCertification(user);
  await confirmCertification(user);

  try {
    await waitFor(() => expect(requestSignal).toBeDefined());
    await user.click(form.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() =>
      expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
    );
    expect(requestSignal?.aborted).toBe(false);
  } finally {
    response.release();
  }
  await waitFor(() => expect(screen.getByText('기존 인증')).toBeVisible());
  expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity');
}, 15000);

it('인증 등록 · 전송 중 계정이 바뀌면 이전 요청의 완료 결과를 반영하지 않는다', async () => {
  const { queryClient } = setupCertificationCreate();
  const response = holdResponse();
  const post = vi.fn<() => Promise<Response>>(async () => {
    await response.ready;

    return HttpResponse.json(postDetail, { status: 201 });
  });
  server.use(http.post(createUrl, post));
  const user = userEvent.setup();
  await fillCertification(user);
  await confirmCertification(user);
  await waitFor(() => expect(post).toHaveBeenCalledOnce());
  act(() => {
    queryClient.setQueryData(nativeSessionQueryKey, {
      ...signedIn,
      session: { ...signedIn.session, userId: 2, sessionId: 'new-account' },
    });
  });
  await waitFor(() =>
    expect(
      within(screen.getByRole('region', { name: '소모임 인증 작성' })).getByRole('textbox'),
    ).toHaveValue(''),
  );
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  await act(async () => {
    response.release();
    await vi.waitFor(() => expect(post.mock.results[0]?.value).resolves.toBeInstanceOf(Response));
  });
  expect(location.pathname).toBe(composePath);
  expect(invalidate).not.toHaveBeenCalled();
}, 15000);
