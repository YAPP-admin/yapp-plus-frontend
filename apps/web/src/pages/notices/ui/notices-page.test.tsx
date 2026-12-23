import { QueryClientProvider } from '@tanstack/react-query';
import { createAppQueryClient } from '@/app/providers';
import { NativeAuthSessionProvider } from '@/features/auth';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '../../../mocks/server';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { memberNoticeListInfiniteQueryOptions } from '@/features/member-notice';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { NoticesPage } from './notices-page';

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
  useActivity: () => ({ isActive: true }),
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
  const content = (active: boolean) => (
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <ScreenActiveContext value={active}>
          <ControlledNotices />
        </ScreenActiveContext>
      </NativeAuthSessionProvider>
    </QueryClientProvider>
  );
  const view = render(content(true));

  return { client, ...view, setActive: (active: boolean) => view.rerender(content(active)) };
}

function ControlledNotices() {
  const [category, setCategory] = useState<'ALL' | 'SESSION' | 'ASSIGNMENT' | 'OPERATION'>('ALL');

  return <NoticesPage category={category} onCategoryChange={setCategory} />;
}

it('서버 공지를 표시하고 상세 링크를 연결한다', async () => {
  renderPage();
  const list = await screen.findByRole('list', { name: '공지사항 목록' });
  expect(within(list).getByRole('heading', { name: '6주차 세션 안내' })).toBeVisible();
  expect(within(list).getByText('2026.11.07.(토)')).toBeVisible();
  expect(screen.getByRole('link', { name: '세션 공지: 6주차 세션 안내' })).toHaveAttribute(
    'href',
    '/notices/1',
  );
});

it('탭 전환 시 유형별 API 결과를 새로 표시한다', async () => {
  const user = userEvent.setup();
  renderPage();
  await screen.findByText('6주차 세션 안내');
  await user.click(screen.getByRole('tab', { name: '과제' }));
  const list = await screen.findByRole('list', { name: '공지사항 목록' });
  expect(within(list).getByText('사용자 테스트 결과 제출')).toBeVisible();
  expect(within(list).queryByText('6주차 세션 안내')).not.toBeInTheDocument();
});

it('분류 탭에서는 당겨도 갱신하지 않고 빈 본문에서는 갱신한다', async () => {
  const read = vi.fn<() => Response>(() =>
    HttpResponse.json({ totalPostCount: 0, items: [], nextCursor: null }),
  );
  server.use(http.get(`${apiBaseUrl}/api/posts`, read));
  const { client } = renderPage();
  const empty = await screen.findByText('아직 작성된 공지사항이 없어요');
  pullToRefresh(screen.getByRole('tab', { name: '전체' }));
  expect(client.isFetching()).toBe(0);
  pullToRefresh(empty);
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
});

it('추가 조회 후 당기면 첫 페이지부터 새 커서를 따라 기존 세 페이지를 갱신한다', async () => {
  renderPage();
  await screen.findByText('6주차 세션 안내');
  act(() => observer.trigger?.());
  expect(await screen.findByText('5주차 세션 안내')).toBeVisible();
  act(() => observer.trigger?.());
  const last = await screen.findByText('3주차 세션 안내');
  const cursors: (string | null)[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/posts`, ({ request }) => {
      cursors.push(new URL(request.url).searchParams.get('cursor'));
      const postId = cursors.length;

      return HttpResponse.json({
        totalPostCount: 3,
        items: [
          {
            postId,
            title: `새 공지 ${postId}`,
            createdDate: '2026-11-07',
            type: 'SESSION',
            daysUntilDeadline: null,
          },
        ],
        nextCursor: postId < 3 ? `next-${postId}` : null,
      });
    }),
  );
  pullToRefresh(screen.getByRole('list', { name: '공지사항 목록' }));
  expect(await screen.findByText('새 공지 3')).toBeVisible();
  expect(last).not.toBeInTheDocument();
  expect(cursors).toEqual([null, 'next-1', 'next-2']);
});

it('초기 조회 오류를 ResultSection의 재시도로 복구한다', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const url = `${apiBaseUrl}/api/posts`;
  server.use(http.get(url, () => HttpResponse.json({ code: 'FAILED' }, { status: 500 })));
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('앗, 오류가 발생했어요!');
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        totalPostCount: 0,
        items: [],
        nextCursor: null,
      }),
    ),
  );
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 작성된 공지사항이 없어요')).toBeVisible();
});

it('재조회 실패는 기존 공지와 탭을 유지한다', async () => {
  const { client } = renderPage();
  await screen.findByText('6주차 세션 안내');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(
    http.get(`${apiBaseUrl}/api/posts`, () =>
      HttpResponse.json({ code: 'FAILED' }, { status: 503 }),
    ),
  );

  await act(async () => {
    await client.invalidateQueries({ queryKey: memberNoticeListInfiniteQueryOptions().queryKey });
  });

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('6주차 세션 안내')).toBeVisible();
  expect(screen.getByRole('tab', { name: '세션' })).toBeVisible();
  await waitFor(() => expect(observer.trigger).toBeDefined());
  server.resetHandlers();
  act(() => observer.trigger?.());
  expect(await screen.findByText('5주차 세션 안내')).toBeVisible();
});

it('다음 페이지 일반 오류는 기존 공지를 유지하고 수동 재시도로만 복구한다', async () => {
  const user = userEvent.setup();
  let fail = true;
  let calls = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/posts`, ({ request }) => {
      calls += 1;

      if (!new URL(request.url).searchParams.has('cursor')) {
        return HttpResponse.json({
          totalPostCount: 2,
          items: [
            {
              postId: 1,
              type: 'SESSION',
              title: '첫 공지',
              createdDate: '2026-11-07',
              daysUntilDeadline: null,
            },
          ],
          nextCursor: 'next',
        });
      }

      if (fail) {
        return HttpResponse.error();
      }

      return HttpResponse.json({
        totalPostCount: 2,
        items: [
          {
            postId: 2,
            type: 'SESSION',
            title: '다음 공지',
            createdDate: '2026-11-06',
            daysUntilDeadline: null,
          },
        ],
        nextCursor: null,
      });
    }),
  );
  renderPage();
  expect(await screen.findByText('첫 공지')).toBeVisible();

  act(() => {
    observer.trigger?.();
    observer.trigger?.();
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('다음 공지사항을 불러오지 못했어요');
  expect(screen.getByText('첫 공지')).toBeVisible();
  expect(calls).toBe(2);
  act(() => observer.trigger?.());
  expect(calls).toBe(2);

  fail = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('다음 공지')).toBeVisible();
  expect(calls).toBe(3);
});

it('비활성 탭에서는 추가 조회 관찰을 해제하고 복귀하면 다시 연결한다', async () => {
  const { setActive } = renderPage();
  await screen.findByText('6주차 세션 안내');
  await waitFor(() => expect(observer.trigger).toBeDefined());
  setActive(false);
  expect(observer.trigger).toBeUndefined();
  expect(screen.queryByText('5주차 세션 안내')).not.toBeInTheDocument();
  setActive(true);
  await waitFor(() => expect(observer.trigger).toBeDefined());
  act(() => observer.trigger?.());
  expect(await screen.findByText('5주차 세션 안내')).toBeVisible();
});
