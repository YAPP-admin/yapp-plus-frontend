import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { memberNotificationFixture } from '@/mocks/member-notification-handlers';
import { QueryClientProvider, focusManager } from '@tanstack/react-query';
import { createAppQueryClient } from '@/app/providers';
import { NativeAuthSessionProvider } from '@/features/auth';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '../../../mocks/server';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { alertsInfiniteQueryOptions, invalidateAlertsForPush } from '../model/alerts-query';
import { AlertsPage } from './alerts-page';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';

vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({
    activityName: _activityName,
    activityParams,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    activityName: string;
    activityParams: { noticeId: string };
  }) => (
    <a {...props} href={`/notices/${activityParams.noticeId}`}>
      {children}
    </a>
  ),
}));

const observer = vi.hoisted(() => ({ trigger: undefined as (() => void) | undefined }));
vi.mock('@stackflow/react', () => ({
  useActivity: () => ({ isActive: true, isRoot: true }),
  useFlow: () => ({
    pop: vi.fn<() => void>(),
    replace: vi.fn<(name: string, params: object) => void>(),
  }),
}));

beforeEach(() => {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  observer.trigger = undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        observer.trigger = () => callback([{ isIntersecting: true }]);
      }

      observe = vi.fn<() => void>();
      disconnect = () => {
        observer.trigger = undefined;
      };
    },
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function renderPage() {
  const client = createAppQueryClient();
  const capture = vi.fn<(event: AnalyticsEvent) => void>();
  configureAnalyticsCapture(client, capture);
  const content = (active: boolean) => (
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <ScreenActiveContext value={active}>
          <AlertsPage />
        </ScreenActiveContext>
      </NativeAuthSessionProvider>
    </QueryClientProvider>
  );
  const view = render(content(true));

  return {
    client,
    capture,
    ...view,
    setActive: (active: boolean) => view.rerender(content(active)),
  };
}

it('일반 알림을 표시하고 POST 알림만 공지 상세 링크로 연결한다', async () => {
  renderPage();
  const list = await screen.findByRole('list', { name: '알림 목록' });
  expect(within(list).getByText('내일 오후 2시, 정기 세션이 열려요.')).toBeVisible();
  expect(within(list).getByText('11월 6일')).toBeVisible();
  expect(screen.getByRole('link', { name: /공지 알림: 새 공지가 올라왔어요/ })).toHaveAttribute(
    'href',
    '/notices/2',
  );
  expect(screen.queryByRole('link', { name: /정기 세션/ })).not.toBeInTheDocument();
});

it('번개 일정 알림을 표시하되 공지 상세로 연결하지 않는다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/users/me/notifications`, () =>
      HttpResponse.json({
        items: [
          {
            ...memberNotificationFixture[0],
            type: 'IMPROMPTU_SCHEDULE',
            navigationTarget: 'IMPROMPTU_DETAIL',
            postId: null,
            impromptuId: 7,
            content: '저녁 번개 일정이 바뀌었어요.',
          },
        ],
        nextCursor: null,
      }),
    ),
  );
  renderPage();
  expect(await screen.findByText('저녁 번개 일정이 바뀌었어요.')).toBeVisible();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('일반 알림과 공지 ID가 없는 알림을 눌러도 기록하지 않는다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/users/me/notifications`, () =>
      HttpResponse.json({
        items: memberNotificationFixture.map((item) => ({ ...item, postId: null })),
        nextCursor: null,
      }),
    ),
  );
  const { capture } = renderPage();
  const list = within(await screen.findByRole('list', { name: '알림 목록' }));
  expect(list.queryByRole('link')).not.toBeInTheDocument();
  await user.click(list.getByText(/새 공지가 올라왔어요/));
  await user.click(list.getByText(/정기 세션이 열려요/));
  expect(capture).not.toHaveBeenCalled();
});

it('관찰 지점에서 다음 알림을 이어 붙인다', async () => {
  renderPage();
  await screen.findByText('내일 오후 2시, 정기 세션이 열려요.');
  act(() => observer.trigger?.());
  expect(await screen.findByText('이번 주 세션은 3층 세미나실에서 진행해요.')).toBeVisible();
});

it('빈 목록을 안내한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/users/me/notifications`, () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
  );
  renderPage();
  expect(await screen.findByText('아직 알림이 없어요')).toBeVisible();
});

it('초기 조회 오류를 재시도로 복구한다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const url = `${apiBaseUrl}/api/users/me/notifications`;
  server.use(http.get(url, () => HttpResponse.json({ code: 'FAILED' }, { status: 503 })));
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('앗, 오류가 발생했어요!');
  server.use(http.get(url, () => HttpResponse.json({ items: [], nextCursor: null })));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 알림이 없어요')).toBeVisible();
});

it('재조회 실패는 기존 알림을 유지한다', async () => {
  const { client } = renderPage();
  await screen.findByText('내일 오후 2시, 정기 세션이 열려요.');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(
    http.get(`${apiBaseUrl}/api/users/me/notifications`, () =>
      HttpResponse.json({ code: 'FAILED' }, { status: 503 }),
    ),
  );

  await act(async () => {
    await client.invalidateQueries({ queryKey: alertsInfiniteQueryOptions().queryKey });
  });

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('내일 오후 2시, 정기 세션이 열려요.')).toBeVisible();
});

it('다음 페이지 일반 오류는 기존 알림을 유지하고 수동 재시도로만 복구한다', async () => {
  const user = userEvent.setup();
  let fail = true;
  let calls = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/users/me/notifications`, ({ request }) => {
      calls += 1;

      if (!new URL(request.url).searchParams.has('cursor')) {
        return HttpResponse.json({
          items: [
            {
              id: 1,
              content: '첫 알림',
              sentDate: '2026-11-07',
              type: 'GENERAL',
              postId: null,
              sessionId: null,
              reminderKind: null,
              navigationTarget: null,
              settlementId: null,
              afterpartyId: null,
              title: null,
              settlementKind: null,
              impromptuId: null,
            },
          ],
          nextCursor: 'next',
        });
      }

      if (fail) {
        return HttpResponse.error();
      }

      return HttpResponse.json({
        items: [
          {
            id: 2,
            content: '다음 알림',
            sentDate: '2026-11-06',
            type: 'GENERAL',
            postId: null,
            sessionId: null,
            reminderKind: null,
            navigationTarget: null,
            settlementId: null,
            afterpartyId: null,
            title: null,
            settlementKind: null,
            impromptuId: null,
          },
        ],
        nextCursor: null,
      });
    }),
  );
  renderPage();
  expect(await screen.findByText('첫 알림')).toBeVisible();

  act(() => {
    observer.trigger?.();
    observer.trigger?.();
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('다음 알림을 불러오지 못했어요');
  expect(screen.getByText('첫 알림')).toBeVisible();
  expect(calls).toBe(2);
  act(() => observer.trigger?.());
  expect(calls).toBe(2);

  fail = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('다음 알림')).toBeVisible();
  expect(calls).toBe(3);
});

it('로그인하지 않은 브라우저에서는 목록을 조회하지 않는다', async () => {
  vi.stubEnv('VITE_API_MOCKING', 'false');
  renderPage();

  expect(await screen.findByText('알림은 YAPP+ 앱에 로그인한 후 확인할 수 있어요.')).toBeVisible();
});

it.each(['직접 당기기', '앱 전면 복귀'])(
  '숨겨진 알림함에서 받은 푸시는 화면 복귀 후 %s 때 갱신한다',
  async (trigger) => {
    const { client, setActive } = renderPage();
    const list = await screen.findByRole('list', { name: '알림 목록' });
    const key = alertsInfiniteQueryOptions().queryKey;
    const refresh = vi.fn<() => Response>(() => HttpResponse.json({ items: [], nextCursor: null }));
    server.use(http.get(`${apiBaseUrl}/api/users/me/notifications`, refresh));
    setActive(false);
    await invalidateAlertsForPush(client, false);
    setActive(true);
    expect(client.isFetching({ queryKey: key })).toBe(0);
    expect(refresh).not.toHaveBeenCalled();
    expect(list).toBeVisible();

    try {
      if (trigger === '직접 당기기') {
        pullToRefresh(list);
      } else {
        act(() => focusManager.setFocused(false));
        act(() => focusManager.setFocused(true));
      }
      expect(await screen.findByText('아직 알림이 없어요')).toBeVisible();
      expect(refresh).toHaveBeenCalledOnce();
    } finally {
      focusManager.setFocused(undefined);
    }
  },
);
