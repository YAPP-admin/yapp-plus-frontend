import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { list6InfiniteQueryKey, type AppGatheringCard } from '@yapp-plus/api/generated';
import { apiBaseUrl, server } from '@/mocks/server';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { CommunityMoim } from './community-moim';
import { moimThumbnailUrl } from './moim-thumbnail';

vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
const push = vi.hoisted(() => vi.fn<(name: string, params: object) => void>());
vi.mock('@stackflow/react', () => ({
  useActivity: () => ({ isActive: true }),
  useFlow: () => ({ push }),
}));

const study = {
  type: 'GATHERING',
  id: 7,
  title: '독서 모임',
  subtitle: '설명',
  thumbnailReference: 'gathering/cover',
  recruitmentStatus: 'CLOSED',
  recruitmentClosesAt: '2026-12-20T15:00:00Z',
  participantCount: 2,
  capacity: 5,
  status: 'ACTIVE',
  startDate: '2026-12-21',
  endDate: '2027-02-28',
  openChatUrl: null,
} satisfies AppGatheringCard;

const flash = {
  type: 'IMPROMPTU',
  id: 7,
  title: '저녁 번개',
  body: '함께 저녁 먹어요',
  thumbnailUrl: null,
  startsDate: '2027-01-02',
  startsTime: null,
  recruitmentStatus: 'CLOSED',
  participantCount: 3,
  capacity: 5,
} satisfies AppGatheringCard;

it('전체 목록은 한국 날짜 기준 내일부터 번개를 표시하고 같은 ID의 소모임과 구분한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-31T15:00:00Z'));

  try {
    server.use(
      http.get(`${apiBaseUrl}/api/gatherings`, () =>
        HttpResponse.json({
          items: [
            {
              ...flash,
              id: 8,
              title: '오전 번개',
              startsTime: '10:30',
              recruitmentStatus: 'RECRUITING',
              participantCount: 5,
              thumbnailUrl: 'https://example.com/flash.jpg',
            },
            study,
            flash,
            { ...flash, id: 9, title: '오늘 번개', startsDate: '2027-01-01', startsTime: '23:59' },
            { ...flash, id: 10, title: '지난 번개', startsDate: '2026-12-31' },
          ],
          nextCursor: null,
        }),
      ),
    );
    const user = userEvent.setup();
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <CommunityMoim />
      </QueryClientProvider>,
    );
    const evening = await screen.findByRole('button', { name: /저녁 번개/ });
    const cards = screen.getAllByRole('listitem');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent(/모집 중.*오전 번개.*10:30.*5 \/ 5명/);
    expect(cards[0]?.querySelector('img')).toHaveAttribute('src', 'https://example.com/flash.jpg');
    expect(cards[1]).toHaveTextContent('독서 모임');
    expect(cards[2]).toHaveTextContent(
      /마감.*저녁 번개.*함께 저녁 먹어요.*01\.02.*시간 추후 협의.*3 \/ 5명/,
    );
    await user.click(evening);
    expect(push).toHaveBeenCalledWith('FlashDetail', { impromptuId: '7' });
    await user.click(screen.getByRole('button', { name: /독서 모임/ }));
    expect(push).toHaveBeenCalledWith('StudyDetail', { gatheringId: '7' });
  } finally {
    vi.useRealTimers();
  }
});

it('한국 자정이 지나면 캐시된 번개도 새 요청 없이 목록에서 제외한다', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-01T14:59:59Z'));

  try {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(list6InfiniteQueryKey({ query: { filter: 'ALL' } }), {
      pages: [{ items: [flash], nextCursor: null }],
      pageParams: [{}],
    });
    render(
      <QueryClientProvider client={client}>
        <CommunityMoim />
      </QueryClientProvider>,
    );
    expect(screen.getByText('저녁 번개')).toBeVisible();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('아직 모임이 없어요.')).toBeVisible();
    expect(client.isFetching()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

it('비활성 화면에서는 요청하지 않고 탭 복귀 시 오래된 캐시도 유지한다', async () => {
  const requests = vi.fn<() => Response>(() => HttpResponse.json({ items: [], nextCursor: null }));
  server.use(http.get(`${apiBaseUrl}/api/gatherings`, requests));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  const view = (active: boolean) => (
    <QueryClientProvider client={client}>
      <ScreenActiveContext value={active}>
        <CommunityMoim />
      </ScreenActiveContext>
    </QueryClientProvider>
  );
  const { rerender } = render(view(false));
  expect(requests).not.toHaveBeenCalled();
  rerender(view(true));
  expect(await screen.findByText('아직 모임이 없어요.')).toBeVisible();
  expect(requests).toHaveBeenCalledTimes(1);
  rerender(view(false));
  act(() => {
    client.setQueriesData({}, (old) => old, { updatedAt: Date.now() - 31_000 });
  });
  rerender(view(true));
  expect(screen.getByText('아직 모임이 없어요.')).toBeVisible();
  expect(client.isFetching()).toBe(0);
  expect(requests).toHaveBeenCalledTimes(1);
});

it('당기면 선택된 필터만 갱신하고 번개 카드에서 상세로 이동한다', async () => {
  const requests: string[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, ({ request }) => {
      const filter = new URL(request.url).searchParams.get('filter') ?? '';
      requests.push(filter);

      const item =
        filter === 'IMPROMPTU'
          ? { ...flash, startsDate: '2099-02-28' }
          : { ...study, title: filter === 'ALL' ? '전체 모임' : '소모임 결과' };

      return HttpResponse.json({ items: [item], nextCursor: null });
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CommunityMoim />
    </QueryClientProvider>,
  );
  expect(screen.getByRole('region', { name: '모임을 불러오고 있어요', busy: true })).toBeVisible();
  expect(screen.queryByText('아직 모임이 없어요.')).not.toBeInTheDocument();
  expect(await screen.findByText('전체 모임')).toBeVisible();
  expect(screen.getByText(/12\.21/)).toBeVisible();
  expect(screen.queryByText(/undefined기/)).not.toBeInTheDocument();
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: '소모임' }));
  expect(await screen.findByText('소모임 결과')).toBeVisible();
  pullToRefresh(screen.getByText('소모임 결과'));
  await waitFor(() => expect(requests).toEqual(['ALL', 'GATHERING', 'GATHERING']));
  expect(screen.getByRole('radio', { name: '소모임' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: '번개' }));
  const evening = await screen.findByRole('button', { name: /저녁 번개/ });
  pullToRefresh(evening);
  await waitFor(() =>
    expect(requests).toEqual(['ALL', 'GATHERING', 'GATHERING', 'IMPROMPTU', 'IMPROMPTU']),
  );
  await user.click(evening);
  expect(push).toHaveBeenLastCalledWith('FlashDetail', { impromptuId: '7' });
  await user.click(screen.getByRole('button', { name: '번개 만들기' }));
  expect(await screen.findByText('번개 만들기는 아직 준비 중이에요')).toBeVisible();
  expect(requests).toHaveLength(5);
});

it('목록 재조회가 403이어도 마지막으로 조회한 목록을 표시한다', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, () =>
      HttpResponse.json({ items: [study], nextCursor: null }),
    ),
  );
  render(
    <QueryClientProvider client={client}>
      <CommunityMoim />
    </QueryClientProvider>,
  );
  const item = await screen.findByText('독서 모임');
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, () => new HttpResponse(null, { status: 403 }), {
      once: true,
    }),
  );
  pullToRefresh(item);
  const key = list6InfiniteQueryKey({ query: { filter: 'ALL' } });
  await waitFor(() => expect(client.getQueryState(key)?.error).toMatchObject({ status: 403 }));
  expect(item).toBeVisible();
  expect(screen.queryByText('모임을 볼 권한이 없어요')).not.toBeInTheDocument();
});

it('새 필터를 불러올 때 기존 결과 대신 로딩을 보이고 캐시된 필터는 복원한다', async () => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, async ({ request }) => {
      const filter = new URL(request.url).searchParams.get('filter');

      if (filter === 'GATHERING') {
        await gate;
      }

      return HttpResponse.json({
        items: [
          {
            type: 'GATHERING',
            id: 1,
            title: filter === 'ALL' ? '전체 결과' : '소모임 결과',
            subtitle: '',
            thumbnailReference: '',
            recruitmentStatus: 'RECRUITING',
            recruitmentClosesAt: '2026-12-20T15:00:00Z',
            participantCount: 1,
            capacity: null,
            status: 'ACTIVE',
            startDate: '2026-12-21',
            endDate: '2027-02-28',
            openChatUrl: null,
          },
        ],
        nextCursor: null,
      });
    }),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <CommunityMoim />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('전체 결과')).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: '소모임' }));
  expect(screen.getByRole('region', { name: '모임을 불러오고 있어요', busy: true })).toBeVisible();
  expect(screen.getByRole('radio', { name: '소모임' })).toBeChecked();
  expect(screen.queryByText('모임을 불러오고 있어요.')).not.toBeInTheDocument();
  expect(screen.queryByText('전체 결과')).not.toBeVisible();
  release?.();
  expect(await screen.findByText('소모임 결과')).toBeVisible();
  expect(screen.getByText('1명')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '전체' }));
  expect(screen.getByText('전체 결과')).toBeVisible();
  expect(screen.queryByRole('region', { busy: true })).not.toBeInTheDocument();
});

it('첫 페이지 실패 후 같은 필터를 유지하며 다시 조회한다', async () => {
  let calls = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, () => {
      calls += 1;

      return calls === 1
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json({ items: [], nextCursor: null });
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CommunityMoim />
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 모임이 없어요.')).toBeVisible();
  expect(screen.getByRole('radio', { name: '전체' })).toBeChecked();
  expect(calls).toBe(2);
});

it('필터별 커서로 이어 조회하고 첫 페이지에 표시할 번개가 없어도 다음 페이지를 불러온다', async () => {
  const requests: string[] = [];
  let release: (() => void) | undefined;
  const nextPage = new Promise<void>((resolve) => {
    release = resolve;
  });
  let loadMore: (() => void) | undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        loadMore = () => callback([{ isIntersecting: true }]);
      }

      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );

  try {
    server.use(
      http.get(`${apiBaseUrl}/api/gatherings`, async ({ request }) => {
        const url = new URL(request.url);
        requests.push(url.search);
        const next = url.searchParams.has('cursor');

        if (url.searchParams.get('filter') === 'IMPROMPTU') {
          return HttpResponse.json({
            items: [{ ...flash, startsDate: next ? '2099-02-28' : '2000-01-01' }],
            nextCursor: next ? null : 'more-flashes',
          });
        }

        if (next) {
          await nextPage;
        }

        return HttpResponse.json({
          items: [{ ...study, id: next ? 2 : 1, title: next ? '두 번째 모임' : '첫 번째 모임' }],
          nextCursor: next ? null : 'page-two',
        });
      }),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <CommunityMoim />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(loadMore).toBeDefined());
    loadMore?.();
    const loading = await screen.findByRole('region', {
      name: '모임을 더 불러오고 있어요',
      busy: true,
    });
    expect(screen.getByText('첫 번째 모임')).toBeVisible();
    release?.();
    expect(await screen.findByText('두 번째 모임')).toBeVisible();
    expect(loading).not.toBeInTheDocument();
    expect(requests).toHaveLength(2);
    expect(new URLSearchParams(requests[1]).get('cursor')).toBe('page-two');
    expect(new URLSearchParams(requests[1]).get('filter')).toBe('ALL');
    const previous = loadMore;
    await userEvent.setup().click(screen.getByRole('radio', { name: '번개' }));
    await waitFor(() => expect(loadMore).not.toBe(previous));
    expect(
      screen.getByRole('region', { name: '모임을 불러오고 있어요', busy: true }),
    ).toBeVisible();
    expect(screen.queryByText('아직 모임이 없어요.')).not.toBeInTheDocument();
    loadMore?.();
    expect(await screen.findByText('저녁 번개')).toBeVisible();
    expect(new URLSearchParams(requests[2]).has('cursor')).toBe(false);
    expect(new URLSearchParams(requests[3]).get('cursor')).toBe('more-flashes');
    expect(new URLSearchParams(requests[3]).get('filter')).toBe('IMPROMPTU');
  } finally {
    release?.();
    vi.unstubAllGlobals();
  }
});

it('목록과 상세에서 직접 표시할 수 있는 HTTPS 대표 이미지만 허용한다', () => {
  const url = 'https://example.com/cover.jpg';
  expect(moimThumbnailUrl(url)).toBe(url);

  for (const ref of ['gathering/cover', 'http://example.com/cover.jpg', '']) {
    expect(moimThumbnailUrl(ref)).toBeUndefined();
  }
});
