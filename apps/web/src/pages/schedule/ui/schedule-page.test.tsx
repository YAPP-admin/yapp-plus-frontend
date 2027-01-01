import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { createAppQueryClient } from '@/app/providers';
import { find9Options } from '@yapp-plus/api/generated';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { holdResponse } from '@/shared/testing/hold-response';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NativeAuthSessionProvider, nativeSessionQueryOptions } from '@/features/auth';
import { apiBaseUrl, server } from '../../../mocks/server';
import { createSessionHandlers, scheduleFixture } from '../../../mocks/session-handlers';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { SchedulePage } from './schedule-page';

const response = {
  ...scheduleFixture,
  sessions: [
    {
      roadAddress: null,
      latitude: null,
      longitude: null,
      detailAddress: null,
      sessionId: 2,
      name: '기획 세션',
      date: '2026-11-07',
      endDate: '2026-11-07',
      dayOfWeek: 'SATURDAY',
      location: '커뮤니티홀',
      startTime: '13:30:00',
      endTime: '18:00:00',
      type: 'REGULAR',
    },
    {
      roadAddress: null,
      latitude: null,
      longitude: null,
      detailAddress: null,
      sessionId: 1,
      name: '팀 세션',
      date: '2026-11-14',
      endDate: '2026-11-14',
      dayOfWeek: 'SATURDAY',
      location: null,
      startTime: '13:00',
      endTime: '17:00',
      type: 'TEAM',
    },
  ],
};
const url = `${apiBaseUrl}/api/generations/current/sessions`;

beforeEach(() => {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  server.use(http.get(url, () => HttpResponse.json(response)));
});
afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function renderPage(native = false, active = true) {
  const client = createAppQueryClient();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));

  if (native) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
    client.setQueryData([...nativeSessionQueryOptions(true).queryKey], {
      status: 'SIGNED_IN',
      session: {
        userId: 1,
        roadAddress: null,
        latitude: null,
        longitude: null,
        detailAddress: null,
        sessionId: 'test-session',
        tokenVersion: 1,
        accessToken: 'test-token',
        expiresAt: 9999999999,
      },
    });
  }
  const page = (isActive: boolean) => (
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <ScreenActiveContext value={isActive}>
          <SchedulePage />
        </ScreenActiveContext>
      </NativeAuthSessionProvider>
    </QueryClientProvider>
  );
  const view = render(page(active));

  return {
    client,
    events,
    ...view,
    setActive: (value: boolean) => view.rerender(page(value)),
  };
}

it('로딩 후 서버 순서·분·장소·정규 세션 칩을 표시한다', async () => {
  const pending = holdResponse();
  server.use(
    http.get(url, async () => {
      await pending.ready;

      return HttpResponse.json(response);
    }),
  );
  const { events } = renderPage();
  expect(await screen.findByRole('region', { name: '일정을 불러오고 있어요' })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
  expect(events).toEqual([]);
  pending.release();
  const list = await screen.findByRole('list', { name: '세션 일정 목록' });
  expect(
    within(list)
      .getAllByRole('article')
      .map((item) => within(item).getByRole('heading').textContent),
  ).toEqual(['기획 세션', '팀 세션']);
  expect(screen.queryByRole('region', { name: '일정을 불러오고 있어요' })).not.toBeInTheDocument();
  expect(screen.getByText('오후 1시 30분 ~ 오후 6시')).toBeVisible();
  expect(screen.getByText('-')).toBeVisible();
  expect(screen.getAllByText('정규 세션')).toHaveLength(1);
});

it('빈 목록을 오류와 구분한다', async () => {
  server.use(http.get(url, () => HttpResponse.json({ ...response, sessions: [] })));
  const { events } = renderPage();
  expect(await screen.findByText('등록된 세션 일정이 없어요')).toBeVisible();
  expect(events).toEqual([{ name: 'schedule_tab_viewed' }]);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('최초 실패 후 키보드로 재시도할 수 있다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(http.get(url, () => HttpResponse.json({ code: 'FAILED' }, { status: 500 })));
  const { events } = renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('앗, 오류가 발생했어요!');
  expect(events).toEqual([]);
  server.use(http.get(url, () => HttpResponse.json(response)));
  await user.tab();
  expect(screen.getByRole('button', { name: '다시 시도' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(await screen.findByText('기획 세션')).toBeVisible();
  expect(events).toEqual([{ name: 'schedule_tab_viewed' }]);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('재조회 실패는 기존 목록을 유지하고 다음 갱신으로 복구한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { client } = renderPage();
  await screen.findByText('기획 세션');
  server.use(http.get(url, () => HttpResponse.json({ code: 'FAILED' }, { status: 500 })));
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('기획 세션')).toBeVisible();
  server.use(http.get(url, () => HttpResponse.json(response)));
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  expect(await screen.findByText('기획 세션')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('비목업 브라우저에서는 API를 호출하지 않는다', async () => {
  vi.stubEnv('VITE_API_MOCKING', 'false');
  const request = vi.fn<() => void>();
  server.use(
    http.get(url, () => {
      request();

      return HttpResponse.json(response);
    }),
  );
  const { events } = renderPage();
  expect(await screen.findByText('일정은 YAPP+ 앱에 로그인한 후 확인할 수 있어요.')).toBeVisible();
  expect(request).not.toHaveBeenCalled();
  expect(events).toEqual([]);
});

it('준비된 일정은 활성·전면 구간마다 한 번만 기록하고 화면을 떠나면 구독을 해제한다', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  function changeVisibility(state: DocumentVisibilityState) {
    visibility.mockReturnValue(state);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }

  const { client, events, setActive, unmount } = renderPage(false, false);
  await screen.findByText('기획 세션');
  expect(events).toEqual([]);
  setActive(true);
  expect(events).toHaveLength(1);
  setActive(true);
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  expect(events).toHaveLength(1);
  setActive(false);
  setActive(true);
  expect(events).toHaveLength(2);
  changeVisibility('hidden');
  expect(events).toHaveLength(2);
  changeVisibility('visible');
  expect(events).toHaveLength(3);
  changeVisibility('visible');
  unmount();
  changeVisibility('hidden');
  changeVisibility('visible');
  expect(events).toHaveLength(3);
});

it('로그인된 WebView는 Provider 토큰으로 조회한다', async () => {
  vi.stubEnv('VITE_API_MOCKING', 'false');
  let authorization: string | null = null;
  server.use(
    http.get(url, ({ request }) => {
      authorization = request.headers.get('Authorization');

      return HttpResponse.json(response);
    }),
  );
  renderPage(true);
  expect(await screen.findByText('기획 세션')).toBeVisible();
  expect(authorization).toBe('Bearer test-token');
});

it('시간 경과만으로 바꾸지 않고 재조회 시 지난 일정 표시를 갱신한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-07T08:59:59.900Z'));
  const { client } = renderPage();
  const item = await screen.findByRole('article', { name: '11.7 (토) 기획 세션' });
  vi.setSystemTime(new Date('2026-11-07T09:00:00Z'));
  expect(item).toHaveAccessibleName('11.7 (토) 기획 세션');
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  await waitFor(() => expect(item).toHaveAccessibleName('11.7 (토) 기획 세션 (종료)'));
});

it.each([
  ['2026-11-23', '다음 날 '],
  ['2026-11-25', '11.25 '],
])('서버 종료일 %s을 표시하고 그 시각에만 종료 처리한다', async (endDate, endDateLabel) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-21T10:00:00+09:00'));
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        sessions: [
          {
            ...response.sessions[0],
            name: '얍크샵',
            date: '2026-11-22',
            endDate,
            startTime: '14:30',
            endTime: '10:00',
          },
        ],
      }),
    ),
  );
  const { client } = renderPage();
  const item = await screen.findByRole('article', { name: '11.22 (일) 얍크샵' });
  expect(within(item).getByText(`오후 2시 30분 ~ ${endDateLabel}오전 10시`)).toBeVisible();
  vi.setSystemTime(new Date(`${endDate}T09:59:59+09:00`));
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  expect(item).toHaveAccessibleName('11.22 (일) 얍크샵');
  vi.setSystemTime(new Date(`${endDate}T10:00:00+09:00`));
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  await waitFor(() => expect(item).toHaveAccessibleName('11.22 (일) 얍크샵 (종료)'));
});

it('개발용 오류 시나리오에서 재시도하면 정상 목록으로 복구한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(...createSessionHandlers(apiBaseUrl, 'error'));
  const user = userEvent.setup();
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('앗, 오류가 발생했어요!');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('list', { name: '세션 일정 목록' })).toBeVisible();
});

it('개발용 빈 시나리오에서 빈 화면을 표시한다', async () => {
  server.use(...createSessionHandlers(apiBaseUrl, 'empty'));
  renderPage();
  expect(await screen.findByText('등록된 세션 일정이 없어요')).toBeVisible();
});

it('네트워크 재조회 실패는 기존 목록을 유지하고 다음 갱신으로 복구한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { client } = renderPage();
  await screen.findByText('기획 세션');
  server.use(http.get(url, () => HttpResponse.error()));
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('기획 세션')).toBeVisible();
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        ...response,
        sessions: [{ ...response.sessions[0], name: '복구된 일정' }],
      }),
    ),
  );
  await act(() => client.invalidateQueries({ queryKey: find9Options().queryKey }));
  expect(await screen.findByText('복구된 일정')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
