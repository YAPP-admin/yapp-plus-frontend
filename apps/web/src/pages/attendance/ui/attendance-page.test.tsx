import { Activity } from 'react';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { QueryClientProvider } from '@tanstack/react-query';
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { createAppQueryClient } from '@/app/providers';
import { NativeAuthSessionProvider } from '@/features/auth';
import { memberScoreQueryOptions } from '@/features/member-attendance';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { apiBaseUrl, server } from '../../../mocks/server';
import {
  createMemberAttendanceHandlers,
  historyFixture,
  scoreFixture,
} from '../../../mocks/member-attendance-handlers';
import { historyQueryOptions } from '../model/history-query';
import { AttendancePage } from './attendance-page';

const navigation = vi.hoisted(() => ({
  back: vi.fn<() => void>(),
  replace: vi.fn<() => void>(),
  isActive: true,
}));
vi.mock('@stackflow/react', () => ({
  useFlow: () => navigation,
  useActivity: () => ({ isRoot: true, isActive: navigation.isActive }),
}));
let intersect: (() => void) | undefined;
const disconnect = vi.fn<() => void>();
beforeEach(() => {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  navigation.isActive = true;
  intersect = undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = () => callback([{ isIntersecting: true }]);
      }

      observe = vi.fn<() => void>();
      disconnect() {
        intersect = undefined;
        disconnect();
      }
    },
  );
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, () => HttpResponse.json(historyFixture)),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function renderPage() {
  const client = createAppQueryClient();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));
  const view = render(
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <AttendancePage />
      </NativeAuthSessionProvider>
    </QueryClientProvider>,
    { onCaughtError: vi.fn<(error: unknown) => void>() },
  );

  return { client, events, ...view };
}
it('헤더를 제외한 본문에서만 출석 내역과 점수를 새로고침한다', async () => {
  const { client } = renderPage();
  const summary = await screen.findByRole('region', { name: '세션 현황 요약' });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  pullToRefresh(screen.getByRole('heading', { name: '출석 내역' }));
  expect(invalidate).not.toHaveBeenCalled();
  pullToRefresh(summary);
  expect(invalidate).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(client.isFetching()).toBe(0));
});
it('실제 집계·전체 배지와 미지원 진행률을 표시한다', async () => {
  renderPage();
  expect(await screen.findByText('12회')).toBeVisible();
  expect(screen.getByText('5회')).toBeVisible();

  for (const label of [
    '출석',
    '지각 1시간',
    '결석',
    '조퇴 1시간',
    '지각 3시간',
    '공결',
    '검토중',
    '반려',
    '미제출',
    '미선택',
  ]) {
    expect(screen.getByText(label)).toBeVisible();
  }
  expect(screen.getAllByText('미확정')).toHaveLength(2);
  expect(screen.getByText('—')).toBeVisible();
});
it('지각과 조퇴가 함께 있으면 각각의 배지를 표시한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, () =>
      HttpResponse.json({
        ...historyFixture,
        items: [
          {
            sessionId: 1,
            sessionName: '팀 세션',
            attendanceDetails: ['LATE_ONE_HOUR', 'UNEXCUSED_EARLY_LEAVE_THREE_HOUR'],
            staffDecisionStatus: null,
          },
        ],
        nextCursor: null,
      }),
    ),
  );
  renderPage();
  expect(await screen.findByText('지각 1시간')).toBeVisible();
  expect(screen.getByText('무단 조퇴 3시간')).toBeVisible();
});
it.each([9, 10])('결석 %i회의 경고 경계를 적용한다', async (absentCount) => {
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-scores/me`, () =>
      HttpResponse.json({ ...scoreFixture, absentCount }),
    ),
  );
  renderPage();
  await screen.findByText('12회');
  await waitFor(() =>
    expect(screen.queryByText(/10번 이상 결석/)).toBe(
      absentCount === 10 ? screen.getByText('10번 이상 결석하면 제적처리 될 수 있어요.') : null,
    ),
  );
});

it.each(['ineligible', 'no-generation'])(
  '점수가 미제공되면 내역을 표시해도 기록하지 않는다 (%s)',
  async (state) => {
    server.use(...createMemberAttendanceHandlers(apiBaseUrl, state));
    const { client, events } = renderPage();
    await screen.findByText('세션 1');
    await waitFor(() =>
      expect(client.getQueryData(memberScoreQueryOptions().queryKey)).toMatchObject({
        status: 'unavailable',
      }),
    );
    expect(events).toEqual([]);
  },
);

it('결석 경고 재조회 실패는 기존 경고와 내역을 유지한다', async () => {
  const { client } = renderPage();
  expect(await screen.findByText('세션 1')).toBeVisible();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  server.use(http.get(`${apiBaseUrl}/api/attendance-scores/me`, () => HttpResponse.error()));
  await act(() => client.invalidateQueries({ queryKey: memberScoreQueryOptions().queryKey }));

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('세션 1')).toBeVisible();
});
it('점수 실패가 목록을 막지 않고 최초 내역 오류는 재시도로 복구한다', async () => {
  const user = userEvent.setup();
  let fail = true;
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-scores/me`, () => HttpResponse.error()),
    http.get(`${apiBaseUrl}/api/attendance-history`, () =>
      fail ? HttpResponse.error() : HttpResponse.json(historyFixture),
    ),
  );
  const { events } = renderPage();
  expect(await screen.findByText('출석 내역을 불러오지 못했어요.')).toBeVisible();
  fail = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('세션 1')).toBeVisible();
  expect(await screen.findByRole('button', { name: '경고 정보 다시 시도' })).toBeVisible();
  expect(events).toEqual([]);
});
it('마지막 빈 페이지에서만 빈 화면을 표시한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, () =>
      HttpResponse.json({ ...historyFixture, items: [] }),
    ),
  );
  renderPage();
  expect(await screen.findByText('아직 출석 내역이 없어요')).toBeVisible();
});
it('빈 중간 페이지 추가 요청은 중복을 막고 실패 시 자동 중단·수동 복구한다', async () => {
  const user = userEvent.setup();
  let calls = 0;
  let fail = true;
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, ({ request }) => {
      calls++;

      if (!new URL(request.url).searchParams.has('cursor')) {
        return HttpResponse.json({ ...historyFixture, items: [], nextCursor: 'next' });
      }

      return fail ? HttpResponse.error() : HttpResponse.json(historyFixture);
    }),
  );
  renderPage();
  await waitFor(() => expect(intersect).toBeDefined());
  expect(screen.queryByText('아직 출석 내역이 없어요')).not.toBeInTheDocument();
  act(() => {
    intersect?.();
    intersect?.();
  });
  await screen.findByRole('button', { name: '다시 시도' });
  expect(calls).toBe(2);
  act(() => intersect?.());
  expect(calls).toBe(2);
  fail = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('세션 1')).toBeVisible();
  expect(calls).toBe(3);
});
it('재조회 실패는 기존 목록과 요약을 유지한다', async () => {
  const { client } = renderPage();
  await screen.findByText('세션 1');
  server.use(http.get(`${apiBaseUrl}/api/attendance-history`, () => HttpResponse.error()));
  await act(async () => {
    await client.invalidateQueries({ queryKey: historyQueryOptions().queryKey });
  });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('세션 1')).toBeVisible();
  expect(screen.getByText('12회')).toBeVisible();
});

it('비활성 화면에서는 다음 페이지를 관찰하지 않는다', async () => {
  navigation.isActive = false;
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, () =>
      HttpResponse.json({ ...historyFixture, nextCursor: 'next' }),
    ),
  );
  renderPage();
  await screen.findByText('세션 1');
  expect(intersect).toBeUndefined();
});

it('내역 Skeleton·초기 실패 중에도 독립된 결석 경고를 표시한다', async () => {
  let finish: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, async () => {
      await pending;

      return HttpResponse.error();
    }),
    http.get(`${apiBaseUrl}/api/attendance-scores/me`, () =>
      HttpResponse.json({ ...scoreFixture, absentCount: 10 }),
    ),
  );
  const { events } = renderPage();
  expect(await screen.findByRole('region', { name: '출석 내역을 불러오고 있어요' })).toBeVisible();
  expect(await screen.findByText(/10번 이상 결석/)).toBeVisible();
  act(() => finish?.());
  expect(await screen.findByText('출석 내역을 불러오지 못했어요.')).toBeVisible();
  expect(screen.getByText(/10번 이상 결석/)).toBeVisible();
  expect(events).toMatchObject([
    { name: 'my_attendance_viewed', properties: { is_warning: true } },
  ]);
});
it('추가 로딩은 기존 목록과 ProgressCircle을 표시하고 완료 시 제거한다', async () => {
  let finish: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, async ({ request }) => {
      if (!new URL(request.url).searchParams.has('cursor')) {
        return HttpResponse.json({
          ...historyFixture,
          items: historyFixture.items.slice(0, 1),
          nextCursor: 'next',
        });
      }
      await pending;

      return HttpResponse.json({ ...historyFixture, items: historyFixture.items.slice(1) });
    }),
  );
  renderPage();
  await screen.findByText('세션 1');
  await waitFor(() => expect(intersect).toBeDefined());
  act(() => intersect?.());
  expect(
    await screen.findByRole('progressbar', { name: '다음 출석 내역을 불러오고 있어요' }),
  ).toBeVisible();
  expect(screen.getByText('세션 1')).toBeVisible();
  act(() => finish?.());
  expect(await screen.findByText('세션 2')).toBeVisible();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('화면 숨김은 observer를 해제하고 복귀 시 목록·스크롤을 유지하며 다시 관찰한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/attendance-history`, () =>
      HttpResponse.json({ ...historyFixture, nextCursor: 'next' }),
    ),
  );
  const client = createAppQueryClient();
  const page = (visible: boolean) => (
    <QueryClientProvider client={client}>
      <NativeAuthSessionProvider>
        <Activity mode={visible ? 'visible' : 'hidden'}>
          <div data-testid="scroll">
            <AttendancePage />
          </div>
        </Activity>
      </NativeAuthSessionProvider>
    </QueryClientProvider>
  );
  const view = render(page(true));
  await screen.findByText('세션 1');
  await waitFor(() => expect(intersect).toBeDefined());
  const scroll = screen.getByTestId('scroll');
  scroll.scrollTop = 120;
  const before = disconnect.mock.calls.length;
  view.rerender(page(false));
  await waitFor(() => expect(disconnect.mock.calls.length).toBeGreaterThan(before));
  expect(intersect).toBeUndefined();
  view.rerender(page(true));
  await waitFor(() => expect(intersect).toBeDefined());
  expect(screen.getByText('세션 1')).toBeVisible();
  expect(screen.getByTestId('scroll')).toBe(scroll);
  expect(scroll.scrollTop).toBe(120);
});
