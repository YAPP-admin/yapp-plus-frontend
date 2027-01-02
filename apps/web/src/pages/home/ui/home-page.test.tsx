import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import userEvent from '@testing-library/user-event';
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
  onlineManager,
} from '@tanstack/react-query';
import { createAppQueryClient } from '@/app/providers';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import {
  find1QueryKey,
  find6Options,
  list7QueryKey,
  type AppAfterpartyListItemResponse,
} from '@yapp-plus/api/generated';
import { fakeAppAfterpartyListItemResponse } from '@yapp-plus/api/generated/faker';
import { http, HttpResponse } from 'msw';
import { holdResponse } from '@/shared/testing/hold-response';
import {
  NativeAuthSessionProvider,
  nativeSessionQueryOptions,
  isAuthenticationError,
} from '@/features/auth';
import { ErrorBoundary } from 'react-error-boundary';
import { ErrorBoundaryPolicyProvider } from '@/shared/ui/error-boundary-policy';
import { memberNoticeListQueryOptions } from '@/features/member-notice';
import { apiBaseUrl, server } from '../../../mocks/server';
import { memberNoticeFixture } from '../../../mocks/member-notice-handlers';
import { currentWeekFixture, scheduleFixture } from '../../../mocks/session-handlers';
import { act, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectControlEnabled } from '@/shared/testing/expect-control-enabled';

import {
  StartupContentPublisherContext,
  type StartupContentPublisher,
} from '@/shared/lib/monitoring/startup-content';
import { HomePage } from './home-page';
import { HomeDiningBanner } from './home-dining-banner';
import { calendarDateBadgeActive } from './home-page.css';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';

const mockPush = vi.fn<(activityName: string, params: object) => void>();
vi.mock('@stackflow/react', () => ({
  useFlow: () => ({ push: mockPush }),
  useActivity: () => ({ id: 'tabs' }),
  useActivityParams: () => ({}),
  useStepFlow: () => ({ pushStep: vi.fn<() => void>(), popStep: vi.fn<() => void>() }),
}));
vi.mock('@/app/navigation/tab-link', () => ({
  TabLink: ({
    tab,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { tab: string }) => (
    <a {...props} href={tab === 'home' ? '/' : `/${tab}`}>
      {children}
    </a>
  ),
}));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({
    activityName,
    activityParams,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    activityName?: string;
    activityParams: { noticeId?: string; diningId?: string };
  }) => {
    let href = `/notices/${activityParams.noticeId}`;

    if (activityName === 'TeamAttendanceGallery') {
      href = '/team-attendance/proofs';
    }

    if (activityName === 'DiningDetail') {
      href = `/dining/${activityParams.diningId}`;
    }

    return (
      <a {...props} href={href}>
        {children}
      </a>
    );
  },
}));

const url = `${apiBaseUrl}/api/sessions/current-week`;
const teamPhotoUrl = `${apiBaseUrl}/api/sessions/42/team-attendance-photos`;
const response = {
  ...currentWeekFixture,
  session: {
    ...currentWeekFixture.session,
    sessionId: 42,
    name: '설계 리뷰',
    location: null,
    attendanceStatus: 'AVAILABLE',
  },
};
const teamResponse = {
  ...response,
  session: {
    ...response.session,
    type: 'TEAM' as const,
    canSubmitTeamPhoto: true,
    location: null,
    roadAddress: null,
    latitude: null,
    longitude: null,
    detailAddress: null,
  },
};
const pendingTeamResponse = {
  ...teamResponse,
  session: {
    ...teamResponse.session,
    attendanceStatus: 'PENDING_APPROVAL',
    canSubmitTeamPhoto: false,
  },
};
const submittedPhoto = (status: 'PENDING' | 'APPROVED' | 'REJECTED') => ({
  photo: {
    photoId: 1,
    teamId: 1,
    teamName: 'YAPP+',
    status,
    rejectionReason: null,
    imageUrl: 'https://image.yapp.test/team-attendance.jpg',
    imageUrlExpiresAt: null,
    uploadedAt: '2026-11-07T05:00:00Z',
    uploadedTime: '14:00',
    submittedAt: '2026-11-07T05:00:00Z',
    uploader: { userId: 1, name: '김야뿌' },
    selectedMemberCount: 3,
    selectedMe: true,
  },
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-06T15:00:00Z'));
  vi.stubEnv('VITE_API_MOCKING', 'true');
  server.use(
    http.get(url, () => HttpResponse.json(response)),
    http.get(`${apiBaseUrl}/api/afterparties`, () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
  );
});
function renderHome(
  {
    publishStartupContent,
    ...props
  }: React.ComponentProps<typeof HomePage> & {
    publishStartupContent?: StartupContentPublisher;
  } = {},
  native = false,
) {
  const client = createAppQueryClient();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));

  if (native) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
    client.setQueryData([...nativeSessionQueryOptions(true).queryKey], {
      status: 'SIGNED_IN',
      session: {
        userId: 1,
        sessionId: 'test-session',
        tokenVersion: 1,
        accessToken: 'test-token',
        expiresAt: 9999999999,
      },
    });
  }
  const renderTree = (active = true) => (
    <QueryClientProvider client={client}>
      {native ? (
        <NativeAuthSessionProvider>
          <ScreenActiveContext value={active}>
            <StartupContentPublisherContext value={publishStartupContent}>
              <HomePage {...props} />
            </StartupContentPublisherContext>
          </ScreenActiveContext>
        </NativeAuthSessionProvider>
      ) : (
        <ScreenActiveContext value={active}>
          <StartupContentPublisherContext value={publishStartupContent}>
            <HomePage {...props} />
          </StartupContentPublisherContext>
        </ScreenActiveContext>
      )}
    </QueryClientProvider>
  );
  const utils = render(renderTree());

  return { ...utils, client, renderTree, events };
}
async function renderDemo() {
  const user = userEvent.setup();
  const { events } = renderHome({ initialSession: 'team' });
  await user.click(screen.getByRole('button', { name: '정기 세션 화면으로 전환' }));

  return events;
}

function homeDining(overrides: Partial<AppAfterpartyListItemResponse> = {}) {
  return {
    ...fakeAppAfterpartyListItemResponse(),
    afterpartyId: 42,
    title: '홈 뒤풀이',
    state: 'OPEN',
    startsAt: '2026-11-10T10:00:00Z',
    deadline: '2026-11-09T15:00:00Z',
    respondedCount: 0,
    ...overrides,
  } satisfies AppAfterpartyListItemResponse;
}

afterEach(() => {
  onlineManager.setOnline(true);
  focusManager.setFocused(undefined);
  vi.unstubAllEnvs();
  mockPush.mockClear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('HomePage', () => {
  it('운영 홈에서 진행 중 첫 페이지의 마감 전 첫 뒤풀이를 상세 링크로 표시한다', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_MOCKING', 'false');
    const requests: string[] = [];
    const detailRequests = vi.fn<() => Response>(() => new HttpResponse(null, { status: 500 }));
    server.use(
      http.get(url, () => HttpResponse.json({ ...response, session: null })),
      http.get(`${apiBaseUrl}/api/afterparties/:id`, detailRequests),
      http.get(`${apiBaseUrl}/api/afterparties`, ({ request }) => {
        requests.push(new URL(request.url).search);

        return HttpResponse.json({
          items: [
            homeDining({ afterpartyId: 1, title: '마감됨', deadline: '2026-11-06T15:00:00Z' }),
            homeDining({ title: '첫 번째 뒤풀이' }),
            homeDining({
              afterpartyId: 43,
              title: '더 임박한 뒤풀이',
              deadline: '2026-11-07T15:00:00Z',
            }),
          ],
          nextCursor: 'another-page',
        });
      }),
    );
    renderHome({}, true);

    expect(await screen.findByRole('link', { name: '첫 번째 뒤풀이 투표하기' })).toHaveAttribute(
      'href',
      '/dining/42',
    );
    expect(
      screen.queryByRole('link', { name: '더 임박한 뒤풀이 투표하기' }),
    ).not.toBeInTheDocument();
    expect(requests).toEqual(['?filter=OPEN']);
    expect(detailRequests).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('heading', { name: '이번 주 예정된 세션이 없어요' }),
    ).toBeVisible();
  });

  it('실제 노출된 배너만 활성·전면 구간과 뒤풀이별로 기록하고 클릭은 최신 응답을 쓴다', async ({
    onTestFinished,
  }) => {
    const user = userEvent.setup();
    let intersect!: (ratio: number) => void;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { intersectionRatio: number }[]) => void) {
          intersect = (intersectionRatio) => callback([{ intersectionRatio }]);
        }

        observe = vi.fn<() => void>();
        disconnect = vi.fn<() => void>();
      },
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    let item: Omit<ReturnType<typeof homeDining>, 'response'> & { response?: string | null } = {
      ...homeDining(),
      response: 'UNANSWERED',
    };
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties`, () =>
        HttpResponse.json({ items: [item], nextCursor: null }),
      ),
    );
    const { client, events, renderTree, rerender } = renderHome();
    const bannerEvents = () => events.filter((event) => event.name.startsWith('dining_banner_'));
    const banner = await screen.findByRole('link', { name: /투표하기/ });
    intersect(0);
    expect(bannerEvents()).toEqual([]);
    intersect(1);
    intersect(0);
    intersect(1);
    const key = list7QueryKey({ query: { filter: 'OPEN' } });
    item = { ...item, title: '변경', response: 'NOT_ATTENDING' };
    await act(() => client.invalidateQueries({ queryKey: key }));
    await screen.findByRole('link', { name: '변경 투표하기' });
    intersect(1);
    banner.addEventListener('click', (event) => event.preventDefault());
    await user.click(banner);
    const view = 'dining_banner_viewed';
    const answered = { dining_id: '42', has_responded: true };
    expect(bannerEvents()).toEqual([
      { name: view, properties: { dining_id: '42', has_responded: false } },
      { name: 'dining_banner_clicked', properties: answered },
    ]);
    rerender(renderTree(false));
    intersect(1);
    rerender(renderTree(true));
    intersect(1);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    intersect(1);
    visibility.mockRestore();
    document.dispatchEvent(new Event('visibilitychange'));
    intersect(1);

    for (const [afterpartyId, rawResponse] of [
      [43, 'UNKNOWN'],
      [44, null],
      [45, undefined],
    ] as const) {
      item = { ...item, afterpartyId, title: String(afterpartyId), response: rawResponse };
      await act(() => client.invalidateQueries({ queryKey: key }));
      await screen.findByRole('link', { name: `${afterpartyId} 투표하기` });
      intersect(1);
    }
    expect(bannerEvents().slice(2)).toEqual([
      { name: view, properties: answered },
      { name: view, properties: answered },
      { name: view, properties: { dining_id: '43' } },
      { name: view, properties: { dining_id: '44' } },
      { name: view, properties: { dining_id: '45' } },
    ]);
  });

  it.each(['빈 목록', '모두 마감'] as const)(
    '뒤풀이 %s이면 배너를 표시하지 않는다',
    async (state) => {
      server.use(
        http.get(`${apiBaseUrl}/api/afterparties`, () =>
          HttpResponse.json({
            items: state === '빈 목록' ? [] : [homeDining({ deadline: '2026-11-06T14:59:59Z' })],
            nextCursor: null,
          }),
        ),
      );
      const { client } = renderHome();
      await waitFor(() =>
        expect(client.getQueryState(list7QueryKey({ query: { filter: 'OPEN' } }))?.status).toBe(
          'success',
        ),
      );
      expect(screen.queryByRole('link', { name: /투표하기/ })).not.toBeInTheDocument();
    },
  );

  it('뒤풀이 조회 중에도 세션·공지는 표시하고 조회 완료 후 배너를 표시한다', async () => {
    let release: (() => void) | undefined;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties`, async () => {
        await waiting;

        return HttpResponse.json({ items: [homeDining()], nextCursor: null });
      }),
    );
    renderHome();
    expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
    expect(await screen.findByRole('link', { name: '6주차 세션 안내' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /투표하기/ })).not.toBeInTheDocument();
    act(() => release?.());
    expect(await screen.findByRole('link', { name: '홈 뒤풀이 투표하기' })).toBeVisible();
  });

  it.each(['서버 오류', '필수 제목 누락'] as const)(
    '뒤풀이 조회 실패(%s)는 배너만 숨기고 홈을 당기면 복구한다',
    async (failure) => {
      let failed = true;
      server.use(
        http.get(`${apiBaseUrl}/api/afterparties`, () => {
          if (failed && failure === '서버 오류') {
            return new HttpResponse(null, { status: 503 });
          }

          return HttpResponse.json({
            items: [homeDining(failed ? { title: undefined } : {})],
            nextCursor: null,
          });
        }),
      );
      const { client, rerender, renderTree } = renderHome();
      expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
      expect(await screen.findByRole('link', { name: '6주차 세션 안내' })).toBeVisible();
      await waitFor(() => expect(client.isFetching()).toBe(0));
      expect(screen.queryByRole('link', { name: /투표하기/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      rerender(renderTree(false));
      failed = false;
      rerender(renderTree(true));
      pullToRefresh(screen.getByRole('main'));
      expect(await screen.findByRole('link', { name: '홈 뒤풀이 투표하기' })).toBeVisible();
    },
  );

  it('뒤풀이 수동 갱신 실패 시 이전 배너를 유지한다', async () => {
    let failed = false;
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties`, () =>
        failed
          ? new HttpResponse(null, { status: 503 })
          : HttpResponse.json({ items: [homeDining()], nextCursor: null }),
      ),
    );
    const { client } = renderHome();
    expect(await screen.findByRole('link', { name: '홈 뒤풀이 투표하기' })).toBeVisible();
    failed = true;
    pullToRefresh(screen.getByRole('main'));
    await waitFor(() =>
      expect(client.getQueryState(list7QueryKey({ query: { filter: 'OPEN' } }))?.status).toBe(
        'error',
      ),
    );
    expect(screen.getByRole('link', { name: '홈 뒤풀이 투표하기' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('뒤풀이 인증 오류는 숨기지 않고 앱의 상위 인증 경계로 전달한다', async () => {
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties`, () => new HttpResponse(null, { status: 401 })),
    );
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ErrorBoundaryPolicyProvider policy={{ shouldRethrow: isAuthenticationError }}>
          <ErrorBoundary fallback={<p role="alert">상위 인증 처리</p>}>
            <HomeDiningBanner />
          </ErrorBoundary>
        </ErrorBoundaryPolicyProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('상위 인증 처리');
  });

  it('홈을 당겨 새 뒤풀이를 반영하고 다시 당길 때 마감됐으면 숨긴다', async () => {
    let items: AppAfterpartyListItemResponse[] = [];
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties`, () =>
        HttpResponse.json({ items, nextCursor: null }),
      ),
    );
    const { client, rerender, renderTree } = renderHome();
    const key = list7QueryKey({ query: { filter: 'OPEN' } });
    await waitFor(() => expect(client.getQueryState(key)?.status).toBe('success'));
    rerender(renderTree(false));
    items = [homeDining()];
    vi.setSystemTime(new Date('2026-11-06T15:01:00Z'));
    rerender(renderTree(true));
    pullToRefresh(screen.getByRole('main'));
    expect(await screen.findByRole('link', { name: '홈 뒤풀이 투표하기' })).toBeVisible();
    rerender(renderTree(false));
    vi.setSystemTime(new Date('2026-11-09T15:00:00Z'));
    rerender(renderTree(true));
    pullToRefresh(screen.getByRole('main'));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: /투표하기/ })).not.toBeInTheDocument(),
    );
  });

  it.each(['일반 브라우저', '정적 시연'] as const)(
    '%s에서도 운영 뒤풀이를 조회한다',
    async (mode) => {
      const request = vi.fn<() => Response>(() =>
        HttpResponse.json({ items: [homeDining()], nextCursor: null }),
      );
      server.use(http.get(`${apiBaseUrl}/api/afterparties`, request));

      if (mode === '일반 브라우저') {
        vi.stubEnv('VITE_API_MOCKING', 'false');
      }

      if (mode === '정적 시연') {
        vi.stubEnv('VITE_STATIC_CONTENT', 'true');
      }
      renderHome();
      expect(await screen.findByRole('link', { name: '홈 뒤풀이 투표하기' })).toBeVisible();
      expect(request).toHaveBeenCalledTimes(1);
    },
  );

  it('명시적 미리보기는 전달받은 배너만 표시하고 운영 뒤풀이를 조회하지 않는다', async () => {
    const user = userEvent.setup();
    const request = vi.fn<() => Response>(() =>
      HttpResponse.json({ items: [homeDining()], nextCursor: null }),
    );
    server.use(http.get(`${apiBaseUrl}/api/afterparties`, request));
    const { client, events } = renderHome({ dining: { id: '7', title: '미리보기 뒤풀이' } });
    const banner = screen.getByRole('link', { name: '미리보기 뒤풀이 투표하기' });
    expect(banner).toHaveAttribute('href', '/dining/7');
    banner.addEventListener('click', (event) => event.preventDefault());
    await user.click(banner);
    expect(events.some((event) => event.name.startsWith('dining_banner_'))).toBe(false);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(request).not.toHaveBeenCalled();
  });
  it('홈에 개발용 화면 목록 링크를 노출하지 않는다', async () => {
    await renderDemo();
    expect(screen.queryByRole('link', { name: '개발용 화면 목록' })).not.toBeInTheDocument();
  });

  it('이번 주 공지 3개가 각각의 공지 상세 페이지로 연결된다', async () => {
    await renderDemo();
    const notices = within(screen.getByRole('region', { name: '이번 주 공지' }));
    expect(notices.getByRole('heading', { level: 2, name: '이번 주 공지' })).toBeInTheDocument();
    expect(await notices.findByRole('link', { name: '6주차 세션 안내' })).toHaveAttribute(
      'href',
      '/notices/1',
    );
    expect(notices.getByRole('link', { name: '사용자 테스트 결과 제출' })).toHaveAttribute(
      'href',
      '/notices/2',
    );
    expect(notices.getByRole('link', { name: '운영진 전달 사항' })).toHaveAttribute(
      'href',
      '/notices/3',
    );
    expect(screen.queryByText('아직 공지사항이 없어요')).not.toBeInTheDocument();
  });

  it.each(['empty', 'past'] as const)(
    '이번 주 공지가 없으면 장식 이미지와 안내를 표시한다 (%s)',
    async (state) => {
      const items = state === 'empty' ? [] : memberNoticeFixture.slice(4);
      server.use(
        http.get(`${apiBaseUrl}/api/posts`, () =>
          HttpResponse.json({ totalPostCount: items.length, items, nextCursor: null }),
        ),
      );
      renderHome();

      const section = screen.getByRole('region', { name: '이번 주 공지' });
      expect(await within(section).findByRole('status')).toHaveTextContent(
        '아직 공지사항이 없어요',
      );
      const graphic = within(section).getByAltText('');
      expect(graphic).toHaveAttribute('src', '/images/notices/graphic-none.svg');
      expect(graphic).toHaveAttribute('width', '66');
      expect(graphic).toHaveAttribute('height', '54');
      expect(within(section).queryByRole('img')).not.toBeInTheDocument();
      expect(within(section).queryByRole('link')).not.toBeInTheDocument();
    },
  );

  it('정기 세션과 팀 세션 모드를 토글할 수 있다', async () => {
    const user = userEvent.setup();
    await renderDemo();
    const toggleButton = screen.getByRole('button', { name: '팀 세션 화면으로 전환' });
    expect(toggleButton).toBeInTheDocument();

    // 팀 세션 전환
    await user.click(toggleButton);
    expect(
      screen.getByRole('heading', { level: 2, name: '이번 주는 팀 세션이에요' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '인증 사진 올리기' })).toBeInTheDocument();
  });

  it('세션 정보, 주간 캘린더, 출석하기 버튼을 렌더링한다', async () => {
    await renderDemo();
    expect(screen.getByText('DMC 첨단산업센터')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: '이번 주는 유저 플로우 리뷰 세션이에요' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('주간 일정')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '출석하기' })).toBeInTheDocument();
  });

  it('일정 및 출결 보고 바로가기 카드를 제공하고 일반 브라우저 보고를 막는다', async () => {
    await renderDemo();
    const navigation = within(screen.getByRole('navigation', { name: '홈 바로가기' }));
    expect(navigation.getByRole('link', { name: '전체 세션 확인하기' })).toHaveAttribute(
      'href',
      '/schedule',
    );
    expect(navigation.getByRole('button', { name: '출결 보고 준비 중' })).toBeDisabled();
    expect(screen.queryByText('세션 시작 전에 미리 보고해 주세요')).not.toBeInTheDocument();
  });

  it('출석하기 버튼 클릭 시 출석 코드 바텀시트가 열린다', async () => {
    const user = userEvent.setup();
    await renderDemo();
    const attendanceBtn = screen.getByRole('button', { name: '출석하기' });
    await user.click(attendanceBtn);

    expect(mockPush).toHaveBeenCalledWith('AttendanceCode', {});
  });

  it('일반 브라우저의 출결 보고 버튼은 목업 설정과 무관하게 이동하지 않는다', async () => {
    const user = userEvent.setup();
    const events = await renderDemo();
    const reportBtn = screen.getByRole('button', { name: '출결 보고 준비 중' });
    await user.click(reportBtn);
    expect(events.some(({ name }) => name === 'attendance_report_started')).toBe(false);

    expect(mockPush).not.toHaveBeenCalled();
  });
});

it('홈은 전체 일정 없이 주간 세션을 조회한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-06T15:00:00Z'));
  const scheduleRequest = vi.fn<() => void>();
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => {
      scheduleRequest();

      return HttpResponse.json({ ...scheduleFixture, sessions: [] });
    }),
  );
  renderHome();
  expect(
    await screen.findByRole('heading', { level: 2, name: '오늘은 설계 리뷰 세션이에요' }),
  ).toBeVisible();
  expect(screen.queryByText('오후 1시 30분 시작')).not.toBeInTheDocument();
  const date = screen.getByLabelText('2026-11-07 세션 예정');
  expect(date).toHaveAttribute('aria-current', 'date');
  expect(date).toHaveClass(calendarDateBadgeActive);
  expect(
    screen.getByLabelText('주간 일정').getElementsByClassName(calendarDateBadgeActive),
  ).toHaveLength(1);
  expect(screen.getByLabelText('2026-11-01')).toHaveTextContent('1');
  expect(screen.getByRole('button', { name: '출석하기' })).toBeEnabled();
  expect(screen.queryByText('출석했어요!')).not.toBeInTheDocument();
  expect(scheduleRequest).not.toHaveBeenCalled();
});

it.each([
  ['LATE', 'CHECKED_IN', '지각', '지각했어요'],
  ['LATE_AND_EARLY_LEAVE', 'CHECKED_IN', '지각', '지각했어요'],
  ['ABSENT', 'NOT_OPEN', '결석', '결석했어요'],
  ['PRESENT', 'CHECKED_IN', '출석 완료', '출석했어요!'],
  ['EARLY_LEAVE', 'CHECKED_IN', '출석 완료', '출석했어요!'],
])(
  '서버 판정 %s를 달력과 버튼에 표시한다',
  async (displayStatus, attendanceStatus, label, button) => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({
          ...response,
          session: {
            ...response.session,
            attendanceStatus,
            attendanceDisplayStatus: displayStatus,
          },
        }),
      ),
    );
    renderHome();

    expect(await screen.findByLabelText(`2026-11-07 ${label}`)).toBeVisible();
    expect(screen.getByRole('button', { name: button })).toBeDisabled();
  },
);

it('홈 재조회로 정정된 결석이 이전 지각을 대체한다', async () => {
  let displayStatus = 'LATE';
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        session: {
          ...response.session,
          attendanceStatus: displayStatus === 'LATE' ? 'CHECKED_IN' : 'NOT_OPEN',
          attendanceDisplayStatus: displayStatus,
        },
      }),
    ),
  );
  const { client } = renderHome();
  expect(await screen.findByRole('button', { name: '지각했어요' })).toBeDisabled();
  displayStatus = 'ABSENT';
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  expect(await screen.findByLabelText('2026-11-07 결석')).toBeVisible();
  expect(screen.getByRole('button', { name: '결석했어요' })).toBeDisabled();
  expect(screen.queryByText('지각했어요')).not.toBeInTheDocument();
});

it.each(['UNDECIDED', 'EXCUSED_ABSENCE', null])(
  '판정이 %s이면 기존 출석 상태에 따른 안내를 유지한다',
  async (attendanceDisplayStatus) => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({
          ...response,
          session: { ...response.session, attendanceStatus: 'NOT_OPEN', attendanceDisplayStatus },
        }),
      ),
    );
    renderHome();

    expect(await screen.findByLabelText('2026-11-07 세션 예정')).toBeVisible();
    expect(screen.queryByText('결석했어요')).not.toBeInTheDocument();
    expect(screen.queryByText('지각했어요')).not.toBeInTheDocument();
  },
);

it('팀 세션에서 운영진이 지정한 결석을 달력과 버튼에 표시한다', async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...teamResponse,
        session: {
          ...teamResponse.session,
          attendanceStatus: 'NOT_OPEN',
          attendanceDisplayStatus: 'ABSENT',
          canSubmitTeamPhoto: false,
        },
      }),
    ),
  );
  renderHome();

  expect(await screen.findByLabelText('2026-11-07 결석')).toBeVisible();
  expect(screen.getByRole('button', { name: '결석했어요' })).toBeDisabled();
});

it.each(['REGULAR', 'TEAM'])(
  '%s 출석 완료일은 오늘의 원 대신 배지와 출석 문구를 표시한다',
  async (type) => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({
          ...response,
          session: { ...response.session, type, attendanceStatus: 'CHECKED_IN' },
        }),
      ),
    );
    renderHome();

    const date = await screen.findByLabelText('2026-11-07 출석 완료');
    expect(date).toHaveAttribute('dateTime', '2026-11-07');
    expect(date).toHaveAttribute('aria-current', 'date');
    expect(date).toHaveTextContent('7');
    expect(date).not.toHaveClass(calendarDateBadgeActive);
    expect(within(date).getByText('2026-11-07 출석 완료')).toBeInTheDocument();
    expect(within(date).getByAltText('')).toHaveAttribute(
      'src',
      '/images/home/calendar-attendance-complete.svg',
    );
    expect(within(screen.getByLabelText('주간 일정')).getByText('출석')).toBeVisible();
    expect(screen.queryByLabelText('2026-11-07 세션 예정')).not.toBeInTheDocument();
  },
);

it('같은 주의 지난 출석 완료일을 유지하고 오늘은 별도의 원으로 강조한다', async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        session: { ...response.session, date: '2026-11-04', attendanceStatus: 'CHECKED_IN' },
      }),
    ),
  );
  renderHome();

  const completedDate = await screen.findByLabelText('2026-11-04 출석 완료');
  expect(completedDate).toHaveTextContent('4');
  expect(within(completedDate).getByAltText('')).toBeInTheDocument();
  expect(completedDate).not.toHaveAttribute('aria-current');
  const today = screen.getByLabelText('2026-11-07');
  expect(today).toHaveAttribute('aria-current', 'date');
  expect(today).toHaveClass(calendarDateBadgeActive);
});

it('완료 배지 안에 두 자리의 실제 세션 날짜를 표시한다', async () => {
  vi.setSystemTime(new Date('2026-11-14T03:00:00Z'));
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        weekStartDate: '2026-11-08',
        weekEndDate: '2026-11-14',
        session: { ...response.session, date: '2026-11-14', attendanceStatus: 'CHECKED_IN' },
      }),
    ),
  );
  renderHome();

  const date = await screen.findByLabelText('2026-11-14 출석 완료');
  expect(date).toHaveTextContent('14');
  expect(within(date).getByAltText('')).toBeInTheDocument();
});

it.each(['AVAILABLE', 'NOT_OPEN', 'NOT_ELIGIBLE', 'PENDING_APPROVAL'])(
  '%s 상태는 완료 배지와 출석 문구를 표시하지 않는다',
  async (attendanceStatus) => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({
          ...teamResponse,
          session: { ...teamResponse.session, attendanceStatus },
        }),
      ),
      http.get(teamPhotoUrl, () => HttpResponse.json({ photo: null })),
    );
    renderHome();

    const date = await screen.findByLabelText('2026-11-07 세션 예정');

    if (attendanceStatus === 'PENDING_APPROVAL') {
      await screen.findByRole('button', { name: '인증 사진 검토 중' });
    }
    expect(date).toHaveClass(calendarDateBadgeActive);
    expect(within(date).queryByAltText('')).not.toBeInTheDocument();
    expect(within(screen.getByLabelText('주간 일정')).queryByText('출석')).not.toBeInTheDocument();
  },
);

it('오늘과 세션 예정일이 다르면 한국 시간의 오늘만 원형으로 강조한다', async () => {
  vi.setSystemTime(new Date('2026-11-05T15:00:00Z'));
  renderHome();
  await screen.findByRole('heading', { name: /설계 리뷰/ });
  const today = screen.getByLabelText('2026-11-06');
  expect(today).toHaveAttribute('aria-current', 'date');
  expect(today).toHaveClass(calendarDateBadgeActive);
  const sessionDate = screen.getByLabelText('2026-11-07 세션 예정');
  expect(sessionDate).not.toHaveAttribute('aria-current');
  expect(sessionDate).not.toHaveClass(calendarDateBadgeActive);
  expect(
    screen.getByLabelText('주간 일정').getElementsByClassName(calendarDateBadgeActive),
  ).toHaveLength(1);
});

it('오늘이 응답의 주간 범위 밖이면 어느 날짜도 원형으로 강조하지 않는다', async () => {
  vi.setSystemTime(new Date('2026-11-08T15:00:00Z'));
  renderHome();
  await screen.findByRole('heading', { name: /설계 리뷰/ });
  const calendar = screen.getByLabelText('주간 일정');
  expect(calendar.getElementsByClassName(calendarDateBadgeActive)).toHaveLength(0);
  expect(calendar.querySelector('[aria-current="date"]')).not.toBeInTheDocument();
});

it('홈은 활성·전면 구간마다 한 번만 기록하고 복귀 시 최신 세션과 한국 날짜를 사용한다', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get');
  function changeVisibility(state: DocumentVisibilityState) {
    visibility.mockReturnValue(state);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }

  const { client, events, renderTree, rerender, unmount } = renderHome();
  await screen.findByRole('heading', { name: /설계 리뷰/ });
  expect(events).toHaveLength(1);
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        session: { ...response.session, attendanceStatus: 'CHECKED_IN' },
      }),
    ),
  );
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  await screen.findByLabelText('2026-11-07 출석 완료');
  expect(events).toHaveLength(1);

  changeVisibility('hidden');
  vi.setSystemTime(new Date('2026-11-07T15:00:00Z'));
  changeVisibility('visible');
  expect(events).toHaveLength(2);
  expect(events[1]).toMatchObject({
    name: 'home_viewed',
    properties: { session_state: 'CHECKED_IN', days_to_session: -1 },
  });
  rerender(renderTree(false));
  changeVisibility('hidden');
  changeVisibility('visible');
  expect(events).toHaveLength(2);
  rerender(renderTree(true));
  expect(events).toHaveLength(3);
  unmount();
  changeVisibility('hidden');
  changeVisibility('visible');
  expect(events).toHaveLength(3);
});

it('개발 미리보기의 시연 카드는 홈 노출을 기록하지 않는다', () => {
  const { events } = renderHome({ initialSession: 'team' });
  expect(screen.getByText('이번 주는 팀 세션이에요')).toBeVisible();
  expect(events).toEqual([]);
});

it('세션 없는 주에도 응답의 달력을 표시한다', async () => {
  server.use(http.get(url, () => HttpResponse.json({ ...response, session: null })));
  const publishStartupContent = vi.fn<StartupContentPublisher>(() => () => {});
  const { events } = renderHome({ publishStartupContent });
  expect(await screen.findByText('이번 주 예정된 세션이 없어요')).toBeVisible();
  expect(events.map((event) => event.name)).toEqual(['home_viewed']);
  expect(publishStartupContent).toHaveBeenCalledExactlyOnceWith('ready');
  expect(screen.getByLabelText('2026-11-07')).toBeVisible();
  expect(screen.getByLabelText('2026-11-07')).toHaveClass(calendarDateBadgeActive);
  expect(
    screen.getByLabelText('주간 일정').getElementsByClassName(calendarDateBadgeActive),
  ).toHaveLength(1);
  expect(screen.queryByRole('button', { name: '출석하기' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/출석 완료$/)).not.toBeInTheDocument();
  expect(within(screen.getByLabelText('주간 일정')).queryByText('출석')).not.toBeInTheDocument();
});

it('로딩과 오류를 카드에 한정하고 키보드 재시도로 복구한다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const pending = holdResponse();
  server.use(
    http.get(url, async () => {
      await pending.ready;

      return HttpResponse.json({}, { status: 500 });
    }),
  );
  const publishStartupContent = vi.fn<StartupContentPublisher>(() => () => {});
  const { events } = renderHome({ publishStartupContent });
  expect(screen.getByRole('region', { name: '이번 주 세션을 불러오고 있어요' })).toBeVisible();
  expect(events).toEqual([]);
  expect(screen.getByRole('navigation', { name: '홈 바로가기' })).toBeVisible();
  pending.release();
  expect(await screen.findByRole('alert')).toHaveTextContent('이번 주 세션을 불러오지 못했어요');
  expect(events).toEqual([]);
  expect(publishStartupContent).toHaveBeenCalledExactlyOnceWith('failed');
  server.use(http.get(url, () => HttpResponse.json(response)));
  await user.tab();
  expect(screen.getByRole('button', { name: '다시 시도' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
  expect(events.map((event) => event.name)).toEqual(['home_viewed']);
  expect(publishStartupContent).toHaveBeenLastCalledWith('ready');
});

it('공지 조회 오류가 세션 카드를 막지 않고 재시도로 복구된다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(
    http.get(`${apiBaseUrl}/api/posts`, () =>
      HttpResponse.json({ code: 'NOTICE_UNAVAILABLE' }, { status: 500 }),
    ),
  );
  renderHome();

  expect(await screen.findByRole('heading', { name: '오늘은 설계 리뷰 세션이에요' })).toBeVisible();
  expect(await screen.findByRole('alert')).toHaveTextContent('이번 주 공지를 불러오지 못했어요');

  server.use(
    http.get(`${apiBaseUrl}/api/posts`, () =>
      HttpResponse.json({
        totalPostCount: memberNoticeFixture.length,
        items: memberNoticeFixture,
        nextCursor: null,
      }),
    ),
  );
  await user.click(screen.getByRole('button', { name: '다시 시도' }));

  expect(await screen.findByText('6주차 세션 안내')).toBeVisible();
  expect(screen.getByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
});

it('주간 공지 재조회 실패는 기존 공지와 세션을 유지한다', async () => {
  const { client } = renderHome();
  expect(await screen.findByText('6주차 세션 안내')).toBeVisible();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(
    http.get(`${apiBaseUrl}/api/posts`, () =>
      HttpResponse.json({ code: 'NOTICE_UNAVAILABLE' }, { status: 500 }),
    ),
  );
  await act(() =>
    client.invalidateQueries({ queryKey: memberNoticeListQueryOptions('ALL').queryKey }),
  );

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('6주차 세션 안내')).toBeVisible();
  expect(screen.getByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
});

it('주간 세션 재조회 실패는 기존 카드와 액션을 유지한다', async () => {
  const { client } = renderHome();
  await screen.findByRole('heading', { name: /설계 리뷰/ });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(http.get(url, () => HttpResponse.json({}, { status: 500 })));
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '출석하기' })).toBeVisible();
  expect(screen.getByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
  expect(screen.getByRole('link', { name: '전체 세션 확인하기' })).toBeVisible();
  server.use(http.get(url, () => HttpResponse.json(response)));
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
});

it('일반 브라우저는 모의 URL 상태로 API나 성공 흐름을 실행하지 않는다', async () => {
  vi.stubEnv('VITE_API_MOCKING', 'false');
  const request = vi.fn<() => void>();
  server.use(
    http.get(url, () => {
      request();

      return HttpResponse.json(response);
    }),
  );
  const { events } = renderHome({ initialSession: 'team', initialAttendance: 'attended' });
  expect(await screen.findByText('세션은 YAPP+ 앱에 로그인한 후 확인할 수 있어요.')).toBeVisible();
  expect(events).toEqual([]);
  expect(screen.getByRole('button', { name: '출결 보고 준비 중' })).toBeDisabled();
  expect(screen.queryByText('이번 주는 팀 세션이에요')).not.toBeInTheDocument();
  expect(screen.queryByText('세션 시작 전에 미리 보고해 주세요')).not.toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
  expect(mockPush).not.toHaveBeenCalled();
});

it('로그인 WebView는 실제 출석과 출결 보고 진입을 허용한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('VITE_API_MOCKING', 'false');
  let authorization: string | null = null;
  server.use(
    http.get(url, ({ request }) => {
      authorization = request.headers.get('Authorization');

      return HttpResponse.json(response);
    }),
  );
  const { events } = renderHome({ initialSession: 'team', initialAttendance: 'attended' }, true);
  expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
  expect(authorization).toBe('Bearer test-token');
  expect(screen.getByRole('button', { name: '출석하기' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: '출결 보고하기' }));
  expect(events.filter(({ name }) => name === 'attendance_report_started')).toEqual([
    {
      name: 'attendance_report_started',
      properties: { entry: 'home', session_id: '42', days_before_session: 0 },
    },
  ]);
  expect(mockPush).toHaveBeenCalledWith('AttendanceReport', {});
  expect(screen.queryByText('출석했어요!')).not.toBeInTheDocument();
});

it('분석 전송에 실패해도 출결 보고 시트를 연다', async () => {
  const user = userEvent.setup();
  const { client } = renderHome({}, true);
  await screen.findByRole('heading', { name: /설계 리뷰/ });
  configureAnalyticsCapture(client, () => {
    throw new Error('분석 전송 실패');
  });
  await user.click(screen.getByRole('button', { name: '출결 보고하기' }));
  expect(mockPush).toHaveBeenCalledExactlyOnceWith('AttendanceReport', {});
});

it('기간 내 출결 보고 안내는 홈이 비활성화되면 제거되고 복귀하면 다시 표시한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('VITE_API_MOCKING', 'false');
  const view = renderHome({}, true);

  expect(await screen.findByText('세션 시작 전에 미리 보고해 주세요')).toBeVisible();
  await user.pointer({ target: document.body, keys: '[MouseLeft>]' });
  expect(screen.getByText('세션 시작 전에 미리 보고해 주세요')).toBeVisible();

  view.rerender(view.renderTree(false));
  expect(screen.queryByText('세션 시작 전에 미리 보고해 주세요')).not.toBeInTheDocument();

  view.rerender(view.renderTree(true));
  expect(await screen.findByText('세션 시작 전에 미리 보고해 주세요')).toBeVisible();
});

it('세션이 없으면 출결 보고 진입을 막고 세션 유무가 바뀌면 카드와 안내를 갱신한다', async () => {
  const user = userEvent.setup();
  server.use(http.get(url, () => HttpResponse.json({ ...response, session: null })));
  const { client, events } = renderHome({}, true);

  const button = await screen.findByRole('button', { name: '출결 보고 · 보고할 세션 없음' });
  expect(button).toBeDisabled();
  expect(within(button).getByText('보고할 세션 없음')).toBeVisible();
  expect(screen.queryByText('세션 시작 전에 미리 보고해 주세요')).not.toBeInTheDocument();
  await user.click(button);
  screen.getByRole('link', { name: /전체 세션 확인하기/ }).focus();
  await user.tab();
  expect(button).not.toHaveFocus();
  await user.keyboard('{Enter} ');
  expect(mockPush).not.toHaveBeenCalled();
  expect(events.some(({ name }) => name === 'attendance_report_started')).toBe(false);

  server.use(http.get(url, () => HttpResponse.json(response)));
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  const enabledButton = await screen.findByRole('button', { name: '출결 보고하기' });
  expect(enabledButton).toBeEnabled();
  expect(await screen.findByText('세션 시작 전에 미리 보고해 주세요')).toBeVisible();
  enabledButton.focus();
  await user.keyboard('{Enter}');
  expect(mockPush).toHaveBeenCalledExactlyOnceWith('AttendanceReport', {});
  mockPush.mockClear();

  server.use(http.get(url, () => HttpResponse.json({ ...response, session: null })));
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  expect(
    await screen.findByRole('button', { name: '출결 보고 · 보고할 세션 없음' }),
  ).toBeDisabled();
  expect(screen.queryByText('세션 시작 전에 미리 보고해 주세요')).not.toBeInTheDocument();
  await user.keyboard('{Enter} ');
  expect(mockPush).not.toHaveBeenCalled();
});

it('세션 조회 중과 조회 실패를 보고할 세션 없음으로 표시하지 않는다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const pending = holdResponse();
  server.use(
    http.get(url, async () => {
      await pending.ready;

      return HttpResponse.json({}, { status: 500 });
    }),
  );
  const { events } = renderHome({}, true);
  expect(screen.getByRole('region', { name: '이번 주 세션을 불러오고 있어요' })).toBeVisible();
  expect(screen.getByRole('button', { name: '출결 보고하기' })).toBeEnabled();
  expect(screen.queryByText('보고할 세션 없음')).not.toBeInTheDocument();
  pending.release();
  expect(await screen.findByRole('alert')).toHaveTextContent('이번 주 세션을 불러오지 못했어요');
  expect(screen.queryByText('보고할 세션 없음')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '출결 보고하기' }));
  expect(events.filter(({ name }) => name === 'attendance_report_started')).toStrictEqual([
    { name: 'attendance_report_started', properties: { entry: 'home' } },
  ]);
  expect(mockPush).toHaveBeenCalledExactlyOnceWith('AttendanceReport', {});
});

it('세션 없음 조회 뒤 재조회가 실패해도 보고 오류 확인 진입을 막지 않는다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(http.get(url, () => HttpResponse.json({ ...response, session: null })));
  const { client } = renderHome({}, true);
  expect(
    await screen.findByRole('button', { name: '출결 보고 · 보고할 세션 없음' }),
  ).toBeDisabled();
  server.use(http.get(url, () => HttpResponse.json({}, { status: 500 })));
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  expect(await screen.findByRole('button', { name: '출결 보고하기' })).toBeEnabled();
  expect(screen.queryByText('보고할 세션 없음')).not.toBeInTheDocument();
});

it.each(['화면 복귀', '앱 복귀'])(
  'fresh 주간 캐시는 %s 시 유지하고 직접 당기면 갱신한다',
  async (trigger) => {
    let calls = 0;
    server.use(
      http.get(url, () => {
        calls += 1;

        return HttpResponse.json({
          ...response,
          session: {
            ...response.session,
            attendanceStatus: calls === 1 ? 'CHECKED_IN' : 'AVAILABLE',
          },
        });
      }),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    const tree = (active: boolean) => (
      <QueryClientProvider client={client}>
        <ScreenActiveContext value={active}>
          <HomePage />
        </ScreenActiveContext>
      </QueryClientProvider>
    );
    const view = render(tree(true));
    expect(await screen.findByRole('button', { name: '출석했어요!' })).toBeDisabled();
    expect(screen.getByLabelText('2026-11-07 출석 완료')).toBeVisible();
    expect(within(screen.getByLabelText('주간 일정')).getByText('출석')).toBeVisible();

    if (trigger === '화면 복귀') {
      view.rerender(tree(false));
      act(() => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
      });
      view.rerender(tree(true));
    } else {
      act(() => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
      });
    }
    expect(client.isFetching()).toBe(0);
    expect(calls).toBe(1);
    pullToRefresh(screen.getByRole('main'));
    expect(await screen.findByRole('button', { name: '출석하기' })).toBeEnabled();
    expect(screen.queryByLabelText('2026-11-07 출석 완료')).not.toBeInTheDocument();
    expect(screen.getByLabelText('2026-11-07 세션 예정')).toHaveClass(calendarDateBadgeActive);
    expect(within(screen.getByLabelText('주간 일정')).queryByText('출석')).not.toBeInTheDocument();
    expect(calls).toBe(2);
  },
);

it('주 경계가 지나고 캐시가 오래되면 앱 전면 복귀 시 새 주를 조회한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-07T14:59:29.900Z'));
  let calls = 0;
  server.use(
    http.get(url, () => {
      calls += 1;

      return HttpResponse.json(
        calls === 1
          ? { ...response, session: { ...response.session, attendanceStatus: 'CHECKED_IN' } }
          : { weekStartDate: '2026-11-08', weekEndDate: '2026-11-14', session: null },
      );
    }),
  );
  renderHome();
  await screen.findByRole('heading', { name: /설계 리뷰/ });
  expect(screen.getByLabelText('2026-11-07 출석 완료')).toBeVisible();
  vi.setSystemTime(new Date('2026-11-07T15:00:00Z'));
  expect(calls).toBe(1);
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await waitFor(() => expect(screen.getByText('이번 주 예정된 세션이 없어요')).toBeVisible());
  expect(calls).toBe(2);
  expect(screen.queryByLabelText(/출석 완료$/)).not.toBeInTheDocument();
  expect(within(screen.getByLabelText('주간 일정')).queryByText('출석')).not.toBeInTheDocument();
  expect(screen.getByLabelText('2026-11-08')).toHaveAttribute('aria-current', 'date');
  expect(screen.getByLabelText('2026-11-08')).toHaveClass(calendarDateBadgeActive);
  expect(
    screen.getByLabelText('주간 일정').getElementsByClassName(calendarDateBadgeActive),
  ).toHaveLength(1);
});

it('프로덕션에서는 목업 플래그가 있어도 시연 상태를 활성화하지 않는다', async () => {
  vi.stubEnv('DEV', false);
  renderHome({ initialSession: 'team', initialAttendance: 'attended' });
  expect(await screen.findByText('세션은 YAPP+ 앱에 로그인한 후 확인할 수 있어요.')).toBeVisible();
  expect(screen.queryByRole('button', { name: '정기 세션 화면으로 전환' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '출결 보고 준비 중' })).toBeDisabled();
});

it('주가 바뀌어도 30초 이내 캐시를 유지하고 직접 당기면 새 주를 조회한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-07T15:00:01Z'));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  const weeklySessionQueryKey = [...find6Options().queryKey];
  client.setQueryData(weeklySessionQueryKey, response, {
    updatedAt: Date.parse('2026-11-07T14:59:59Z'),
  });
  server.use(
    http.get(url, () =>
      HttpResponse.json({ weekStartDate: '2026-11-08', weekEndDate: '2026-11-14', session: null }),
    ),
  );
  render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
  expect(client.isFetching({ queryKey: weeklySessionQueryKey })).toBe(0);
  pullToRefresh(screen.getByRole('main'));
  expect(await screen.findByText('이번 주 예정된 세션이 없어요')).toBeVisible();
  expect(screen.getByLabelText('2026-11-08')).toHaveAttribute('aria-current', 'date');
});

it('주간 재조회 실패 뒤 다음 갱신으로 카드를 복구한다', async () => {
  const { client } = renderHome();
  await screen.findByText(/설계 리뷰/);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(http.get(url, () => HttpResponse.error()));
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText(/설계 리뷰/)).toBeVisible();
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        session: { ...response.session, name: '복구된 주간 세션' },
      }),
    ),
  );
  await act(() => client.invalidateQueries({ queryKey: find6Options().queryKey }));
  expect(await screen.findByText(/복구된 주간 세션/)).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it.each([
  ['REGULAR', '2026-01-02T14:59:59Z', '00:00', '3일 00:00에 세션이 시작돼요'],
  ['REGULAR', '2026-01-02T15:00:00Z', '13:30:45', '13:10에 출석할 수 있어요'],
  ['TEAM', '2026-01-02T14:59:59Z', '00:00:00', '3일 00:00에 세션이 시작돼요'],
  ['TEAM', '2026-01-02T15:00:00Z', '09:05', '09:05에 출석할 수 있어요'],
  ['TEAM', '2026-01-02T15:00:00Z', '00:10', '00:10에 출석할 수 있어요'],
  ['REGULAR', '2026-01-02T15:00:00Z', '00:10', '2일 23:50에 출석할 수 있어요'],
  ['REGULAR', '2026-01-03T09:00:00Z', '14:00', '출석이 마감됐어요'],
  ['TEAM', '2026-01-03T09:00:00Z', '14:00', '출석이 마감됐어요'],
])('%s 출석 전에는 한국 날짜(%s)에 맞는 안내를 표시한다', async (type, now, startTime, label) => {
  vi.setSystemTime(new Date(now));
  const photoRequest = vi.fn<() => void>();
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        weekStartDate: '2025-12-28',
        weekEndDate: '2026-01-03',
        session: {
          ...teamResponse.session,
          type,
          date: '2026-01-03',
          endDate: '2026-01-03',
          startTime,
          endTime: '18:00:00',
          attendanceStatus: 'NOT_OPEN',
        },
      }),
    ),
    http.get(teamPhotoUrl, () => {
      photoRequest();

      return HttpResponse.json(submittedPhoto('PENDING'));
    }),
  );
  const user = userEvent.setup();
  renderHome({}, true);

  const button = await screen.findByRole('button', {
    name: label,
  });
  expect(button).toBeDisabled();
  expect(screen.queryByText(/시작$/)).not.toBeInTheDocument();
  await user.click(button);
  expect(mockPush).not.toHaveBeenCalled();
  expect(photoRequest).not.toHaveBeenCalled();
});

it.each(['NOT_ELIGIBLE'])('서버 상태 %s에서는 출석을 시작할 수 없다', async (attendanceStatus) => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({ ...response, session: { ...response.session, attendanceStatus } }),
    ),
  );
  renderHome({}, true);
  await screen.findByRole('heading', { name: /설계 리뷰/ });
  expect(screen.queryByRole('button', { name: '출석하기' })).not.toBeInTheDocument();
  expect(mockPush).not.toHaveBeenCalled();
});

it('기본 목업은 정규 세션의 코드 출석으로 진입하고 팀 사진 진입점을 숨긴다', async () => {
  server.use(http.get(url, () => HttpResponse.json(currentWeekFixture)));
  const user = userEvent.setup();
  renderHome();
  await user.click(await screen.findByRole('button', { name: '출석하기' }));
  expect(mockPush).toHaveBeenCalledWith('AttendanceCode', {});
  expect(screen.queryByRole('button', { name: '인증 사진 업로드하기' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '팀 세션 화면으로 전환' })).not.toBeInTheDocument();
});

it('AVAILABLE 팀 세션은 사진 조회 없이 팀 사진 안내로 이동한다', async () => {
  const photoRequest = vi.fn<() => void>();
  server.use(
    http.get(url, () => HttpResponse.json(teamResponse)),
    http.get(teamPhotoUrl, () => {
      photoRequest();

      return HttpResponse.json(submittedPhoto('PENDING'));
    }),
  );
  const user = userEvent.setup();
  renderHome({}, true);

  await user.click(await screen.findByRole('button', { name: '인증 사진 업로드하기' }));

  expect(mockPush).toHaveBeenCalledWith('TeamAttendanceGuide', { sessionId: '42' });
  expect(photoRequest).not.toHaveBeenCalled();
});

it.each([
  ['ABSENT', '결석했어요'],
  ['CHECKED_IN', '출석했어요!'],
  ['NOT_ELIGIBLE', '출석 대상이 아니에요'],
])('TEAM %s는 사진 조회 없이 출석 상태를 표시한다', async (attendanceStatus, label) => {
  const photoRequest = vi.fn<() => void>();
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...teamResponse,
        session: { ...teamResponse.session, attendanceStatus },
      }),
    ),
    http.get(teamPhotoUrl, () => {
      photoRequest();

      return HttpResponse.json(submittedPhoto('PENDING'));
    }),
  );
  renderHome({}, true);

  expect(await screen.findByRole('button', { name: label })).toBeDisabled();
  expect(photoRequest).not.toHaveBeenCalled();
});

it('TEAM 사진을 불러오는 동안 주간 세션 카드와 사진 영역의 로딩 상태를 함께 표시한다', async () => {
  let releasePhoto!: () => void;
  const photoRequest = new Promise<void>((resolve) => {
    releasePhoto = resolve;
  });
  server.use(
    http.get(url, () => HttpResponse.json(pendingTeamResponse)),
    http.get(teamPhotoUrl, async () => {
      await photoRequest;

      return HttpResponse.json({ photo: null });
    }),
  );
  renderHome({}, true);

  expect(await screen.findByRole('heading', { name: '오늘은 설계 리뷰 세션이에요' })).toBeVisible();
  expect(screen.getByRole('region', { name: '인증 사진을 확인하고 있어요' })).toBeInTheDocument();

  act(() => {
    releasePhoto();
  });
  expect(await screen.findByRole('button', { name: '인증 사진 검토 중' })).toBeDisabled();
});

it.each([
  ['PENDING', '운영진이 확인하고 있어요'],
  ['APPROVED', '팀 인증이 완료됐어요'],
  ['REJECTED', '팀 인증 사진이 반려됐어요'],
] as const)('TEAM 세션의 %s 사진은 제출 상태 행으로 표시한다', async (status, title) => {
  server.use(
    http.get(url, () => HttpResponse.json(pendingTeamResponse)),
    http.get(teamPhotoUrl, () => HttpResponse.json(submittedPhoto(status))),
  );
  renderHome({}, true);

  expect(await screen.findByRole('status')).toHaveTextContent(
    `${title}14:00 김야뿌 업로드 (참석 3명)`,
  );
  expect(screen.queryByRole('button', { name: '인증 사진 업로드하기' })).not.toBeInTheDocument();
  expect(mockPush).not.toHaveBeenCalled();
});

it.each([
  ['HTTP 오류', () => HttpResponse.json({}, { status: 500 })],
  ['네트워크 오류', () => HttpResponse.error()],
])('TEAM 사진 조회 %s는 사진 상태 오류 안내로 바꾼다', async (_, errorResponse) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(
    http.get(url, () => HttpResponse.json(pendingTeamResponse)),
    http.get(teamPhotoUrl, errorResponse),
  );
  renderHome({}, true);

  expect(await screen.findByRole('alert')).toHaveTextContent('인증 사진 상태를 불러오지 못했어요');
  expect(screen.queryByRole('button', { name: '인증 사진 업로드하기' })).not.toBeInTheDocument();
  expect(mockPush).not.toHaveBeenCalled();
});

it('TEAM 사진 첫 조회가 실패해도 홈을 당기면 검토 중 사진을 복구한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(
    http.get(url, () => HttpResponse.json(pendingTeamResponse)),
    http.get(teamPhotoUrl, () => new HttpResponse(null, { status: 503 })),
  );
  renderHome({}, true);
  expect(await screen.findByRole('alert')).toHaveTextContent('인증 사진 상태를 불러오지 못했어요');

  server.use(http.get(teamPhotoUrl, () => HttpResponse.json(submittedPhoto('PENDING'))));
  vi.setSystemTime(Date.now() + 1_000);
  pullToRefresh(screen.getByRole('main'));
  expect(await screen.findByRole('status')).toHaveTextContent('운영진이 확인하고 있어요');
});

it('TEAM 사진 재조회 실패는 기존 검토 상태를 유지한다', async () => {
  server.use(
    http.get(url, () => HttpResponse.json(pendingTeamResponse)),
    http.get(teamPhotoUrl, () => HttpResponse.json(submittedPhoto('PENDING'))),
  );
  const { client } = renderHome({}, true);
  expect(await screen.findByRole('status')).toHaveTextContent('운영진이 확인하고 있어요');

  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(http.get(teamPhotoUrl, () => HttpResponse.error()));
  await act(async () => {
    await client.invalidateQueries({ queryKey: find1QueryKey({ path: { sessionId: 42 } }) });
  });

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('운영진이 확인하고 있어요');
  expect(screen.queryByRole('button', { name: '인증 사진 업로드하기' })).not.toBeInTheDocument();
});

// 공지의 첫 대기·캐시 재시도 모두 세션과 탐색 영역을 유지해야 합니다.
it.each([false, true])(
  '공지 갱신과 초기 오류 재시도는 캐시 유무에 따른 기본 표시를 유지한다 (cache=%s)',
  async (cached) => {
    const user = userEvent.setup();
    const postsUrl = `${apiBaseUrl}/api/posts`;
    vi.spyOn(console, 'error').mockImplementation(() => {});

    if (!cached) {
      server.use(http.get(postsUrl, () => HttpResponse.json({}, { status: 500 })));
    }
    const publishStartupContent = vi.fn<StartupContentPublisher>(() => () => {});
    const { client } = renderHome({ publishStartupContent });

    if (cached) {
      await screen.findByText('6주차 세션 안내');
      server.use(http.get(postsUrl, () => HttpResponse.json({}, { status: 500 })));
      await act(() =>
        client.invalidateQueries({ queryKey: memberNoticeListQueryOptions('ALL').queryKey }),
      );
    }

    if (!cached) {
      await screen.findByRole('alert');
    }
    expect(screen.queryByRole('alert') !== null).toBe(!cached);
    let finish: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.get(postsUrl, async () => {
        await pending;

        return HttpResponse.json({
          totalPostCount: memberNoticeFixture.length,
          items: memberNoticeFixture,
          nextCursor: null,
        });
      }),
    );

    if (cached) {
      void client.invalidateQueries({ queryKey: memberNoticeListQueryOptions('ALL').queryKey });
    } else {
      await user.click(screen.getByRole('button', { name: '다시 시도' }));
    }
    const content = cached
      ? await screen.findByText('6주차 세션 안내')
      : await screen.findByRole('region', { name: '이번 주 공지를 불러오고 있어요' });
    expect(content).toBeVisible();
    expect(screen.queryByLabelText('이번 주 공지를 불러오고 있어요') !== null).toBe(!cached);
    expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
    expect(screen.getByRole('navigation', { name: '홈 바로가기' })).toBeVisible();
    expect(publishStartupContent).toHaveBeenLastCalledWith('ready');
    await act(async () => {
      finish?.();
      await pending;
    });
    await waitFor(() =>
      expect(client.getQueryState(memberNoticeListQueryOptions('ALL').queryKey)?.fetchStatus).toBe(
        'idle',
      ),
    );
    expect(await screen.findByText('6주차 세션 안내')).toBeVisible();
    expect(screen.queryByLabelText('이번 주 공지를 불러오고 있어요')).not.toBeInTheDocument();
  },
);

it('공지 최초 조회는 카드 스켈레톤을 표시하고 준비된 세션은 사용할 수 있다', async () => {
  let finish: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/posts`, async () => {
      await pending;

      return HttpResponse.json({
        totalPostCount: memberNoticeFixture.length,
        items: memberNoticeFixture,
        nextCursor: null,
      });
    }),
  );
  renderHome();
  const loading = await screen.findByRole('region', { name: '이번 주 공지를 불러오고 있어요' });
  expect(loading).toHaveAttribute('aria-busy', 'true');
  expect(loading.querySelector('.seed-skeleton')).toBeVisible();
  expect(within(loading).queryByRole('link')).not.toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: /설계 리뷰/ })).toBeVisible();
  expect(screen.getByRole('navigation', { name: '홈 바로가기' })).toBeVisible();
  await act(async () => {
    finish?.();
    await pending;
  });
  expect(await screen.findByText('6주차 세션 안내')).toBeVisible();
  expect(screen.queryByLabelText('이번 주 공지를 불러오고 있어요')).not.toBeInTheDocument();
});

it.each([
  [
    '2026-11-06T15:00:00Z',
    ' 설계 리뷰 세션 ',
    'REGULAR',
    '교육장',
    '오늘은 설계 리뷰 세션이에요',
    '교육장',
  ],
  [
    '2026-11-06T14:59:59Z',
    '설계 리뷰',
    'REGULAR',
    ' ',
    '이번 주는 설계 리뷰 세션이에요',
    '장소 미정',
  ],
  ['2026-11-06T15:00:00Z', '세션', 'TEAM', null, '오늘은 세션이 있어요', '팀별 자율 장소'],
])('한국 날짜와 장소를 표시한다: %s', async (now, name, type, location, title, venue) => {
  vi.setSystemTime(new Date(now));
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        session: { ...response.session, name, type, location, latitude: null, longitude: null },
      }),
    ),
  );
  renderHome();
  expect(await screen.findByRole('heading', { name: title })).toBeVisible();
  expect(screen.getByText(venue)).toBeVisible();
  expect(screen.queryByRole('link', { name: /카카오맵에서 보기/ })).not.toBeInTheDocument();
});

it('장소 행은 좌표 링크로 키보드 접근할 수 있다', async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        session: {
          ...response.session,
          location: '교육장',
          roadAddress: '서울 중구 세종대로 110',
          latitude: 37.5665,
          longitude: 126.978,
        },
      }),
    ),
  );
  renderHome();
  const link = await screen.findByRole('link', { name: '교육장 카카오맵에서 보기' });
  expect(link).toHaveAttribute(
    'href',
    `https://m.map.kakao.com/scheme/search?q=${encodeURIComponent('서울 중구 세종대로 110')}&p=37.5665,126.978`,
  );
  await userEvent.setup().tab();
  expect(link).toHaveFocus();
});

it.each([
  ['AVAILABLE', true],
  ['AVAILABLE', false],
  ['REJECTED', true],
  ['REJECTED', false],
])(
  '%s 카드의 제출 가능 여부는 서버 권한 %s를 따른다',
  async (attendanceStatus, canSubmitTeamPhoto) => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({
          ...teamResponse,
          session: { ...teamResponse.session, attendanceStatus, canSubmitTeamPhoto },
        }),
      ),
    );
    renderHome({}, true);
    const button = await screen.findByRole('button', { name: '인증 사진 업로드하기' });
    expectControlEnabled(button, canSubmitTeamPhoto);
  },
);

it.each([null, { ...response.session, type: 'REGULAR', attendanceStatus: 'PENDING_APPROVAL' }])(
  '세션이 없거나 정기 세션이면 팀 사진을 조회하지 않는다: %j',
  async (session) => {
    const photoRequest = vi.fn<() => void>();
    server.use(
      http.get(url, () => HttpResponse.json({ ...response, session })),
      http.get(teamPhotoUrl, () => {
        photoRequest();

        return HttpResponse.json(submittedPhoto('PENDING'));
      }),
    );
    renderHome({}, true);
    await waitFor(() =>
      expect(screen.queryByLabelText('이번 주 세션을 불러오고 있어요')).not.toBeInTheDocument(),
    );
    expect(photoRequest).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: '인증 사진 업로드하기' })).not.toBeInTheDocument();
  },
);

it('홈의 제출 사진 URL이 없으면 상태 안내는 유지하고 전체보기 버튼은 제공하지 않는다', async () => {
  server.use(
    http.get(url, () => HttpResponse.json(pendingTeamResponse)),
    http.get(teamPhotoUrl, () =>
      HttpResponse.json({ photo: { ...submittedPhoto('PENDING').photo, imageUrl: null } }),
    ),
  );
  renderHome({}, true);
  expect(await screen.findByRole('status')).toHaveTextContent('운영진이 확인하고 있어요');
  expect(
    screen.queryByRole('button', { name: '제출한 팀 인증 사진 전체보기' }),
  ).not.toBeInTheDocument();
});

it('팀 인증 배너를 뒤풀이와 이번 주 세션 사이에 표시한다', async () => {
  vi.setSystemTime(new Date('2026-11-07T05:00:00Z'));
  server.use(http.get(url, () => HttpResponse.json(teamResponse)));
  renderHome({ dining: { id: '7', title: '뒤풀이' } }, true);

  const dining = screen.getByRole('link', { name: '뒤풀이 투표하기' });
  const banner = await screen.findByRole('link', { name: '이번 주 팀별 인증 모아보기 확인하기' });
  expect(banner).toHaveAttribute('href', '/team-attendance/proofs');
  expect(dining.nextElementSibling).toBe(banner);
  const sessionCard = await screen.findByRole('region', { name: '이번 주 세션' });
  expect(banner.nextElementSibling).toBe(sessionCard);
});
