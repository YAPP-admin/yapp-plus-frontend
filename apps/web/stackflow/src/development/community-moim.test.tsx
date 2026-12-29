import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { fakeGatheringCardResponse } from '@yapp-plus/api/generated/faker';
import { apiBaseUrl, server } from '@/mocks/server';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { CommunityMoim } from './community-moim';
import { moimThumbnailUrl } from './moim-thumbnail';

vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@stackflow/react', () => ({
  useActivity: () => ({ isActive: true }),
  useFlow: () => ({ push: vi.fn<() => void>() }),
}));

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

it('당기면 선택된 서버 필터만 갱신하고 번개에는 요청하지 않는다', async () => {
  const requests: string[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, ({ request }) => {
      const filter = new URL(request.url).searchParams.get('filter') ?? '';
      requests.push(filter);

      return HttpResponse.json({
        items: [
          {
            type: 'GATHERING',
            id: 7,
            title: filter === 'ALL' ? '전체 모임' : '소모임 결과',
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
          },
        ],
        nextCursor: null,
      });
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CommunityMoim />
    </QueryClientProvider>,
  );
  expect(screen.getByRole('region', { name: '모임을 불러오고 있어요', busy: true })).toBeVisible();
  expect(screen.queryByText('아직 모임이 없어요.')).toBeNull();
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
  expect(screen.getByText('번개는 아직 준비 중이에요.')).toBeVisible();
  expect(screen.queryByRole('region', { busy: true })).toBeNull();
  await user.click(screen.getByRole('button', { name: '번개 만들기' }));
  expect(await screen.findByText('번개 만들기는 아직 준비 중이에요')).toBeVisible();
  expect(requests).toHaveLength(3);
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
  expect(screen.queryByText('모임을 불러오고 있어요.')).toBeNull();
  expect(screen.queryByText('전체 결과')).not.toBeVisible();
  release?.();
  expect(await screen.findByText('소모임 결과')).toBeVisible();
  expect(screen.getByText('1명')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '전체' }));
  expect(screen.getByText('전체 결과')).toBeVisible();
  expect(screen.queryByRole('region', { busy: true })).toBeNull();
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

it('다음 페이지 요청에 같은 필터와 서버 커서를 전달한다', async () => {
  const requests: string[] = [];
  let release: (() => void) | undefined;
  const nextPage = new Promise<void>((resolve) => {
    release = resolve;
  });
  let observerCallback: IntersectionObserverCallback | undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        observerCallback = callback;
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

        if (next) {
          await nextPage;
        }

        return HttpResponse.json({
          items: [
            {
              ...fakeGatheringCardResponse(),
              id: next ? 2 : 1,
              participantCount: 2,
              capacity: 5,
              title: next ? '두 번째 모임' : '첫 번째 모임',
              thumbnailReference: '',
              recruitmentClosesAt: '2026-12-20T15:00:00Z',
            },
          ],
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
    await waitFor(() => expect(observerCallback).toBeDefined());
    const rect = new DOMRect();
    observerCallback?.(
      [
        {
          isIntersecting: true,
          boundingClientRect: rect,
          intersectionRatio: 1,
          intersectionRect: rect,
          rootBounds: null,
          target: document.body,
          time: 0,
        },
      ],
      new IntersectionObserver(() => {}),
    );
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
