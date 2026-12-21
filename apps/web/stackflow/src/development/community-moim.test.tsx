import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { CommunityMoim } from './community-moim';
import { moimThumbnailUrl } from './moim-thumbnail';

vi.mock('@/features/auth', () => ({
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));
vi.mock('@stackflow/react', () => ({
  useActivity: () => ({ isActive: true }),
  useFlow: () => ({ push: vi.fn<() => void>() }),
}));

it('비활성 화면에서는 요청하지 않고 첫 활성화 이후 탭 복귀 시 캐시를 유지한다', async () => {
  const requests = vi.fn<() => Response>(() => HttpResponse.json({ items: [], nextCursor: null }));
  server.use(http.get(`${apiBaseUrl}/api/gatherings`, requests));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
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
  rerender(view(true));
  expect(screen.getByText('아직 모임이 없어요.')).toBeVisible();
  expect(requests).toHaveBeenCalledTimes(1);
});

it('서버 필터별 목록을 요청하고 번개에는 요청하지 않는다', async () => {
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
  expect(await screen.findByText('전체 모임')).toBeVisible();
  expect(screen.getByText(/12\.21/)).toBeVisible();
  expect(screen.queryByText(/undefined기/)).not.toBeInTheDocument();
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: '소모임' }));
  expect(await screen.findByText('소모임 결과')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '번개' }));
  expect(screen.getByText('번개는 아직 준비 중이에요.')).toBeVisible();
  await waitFor(() => expect(requests).toEqual(['ALL', 'GATHERING']));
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
            capacity: 2,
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
  expect(screen.getByText('모임을 불러오고 있어요.')).toBeVisible();
  expect(screen.queryByText('전체 결과')).not.toBeVisible();
  release?.();
  expect(await screen.findByText('소모임 결과')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '전체' }));
  expect(screen.getByText('전체 결과')).toBeVisible();
  expect(screen.queryByText('모임을 불러오고 있어요.')).not.toBeInTheDocument();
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
      http.get(`${apiBaseUrl}/api/gatherings`, ({ request }) => {
        const url = new URL(request.url);
        requests.push(url.search);
        return HttpResponse.json({
          items: [],
          nextCursor: url.searchParams.has('cursor') ? null : 'page-two',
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
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(new URLSearchParams(requests[1]).get('cursor')).toBe('page-two');
    expect(new URLSearchParams(requests[1]).get('filter')).toBe('ALL');
  } finally {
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
