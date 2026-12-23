/** 최초 실패와 권한 오류가 앱의 재조회 스낵바를 중복 표시하지 않는지 검증합니다. */
import {
  focusManager,
  InfiniteQueryObserver,
  type QueryClient,
  QueryObserver,
  useQueryClient,
} from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { ApiError } from '@yapp-plus/api';
import { useEffect } from 'react';
import { expect, it, vi } from 'vitest';
import { Providers } from './providers';

function ReadClient({ onClient }: { onClient: (client: QueryClient) => void }) {
  const client = useQueryClient();
  useEffect(() => {
    onClient(client);
  }, [client, onClient]);

  return null;
}

function mount() {
  const clients: QueryClient[] = [];
  render(
    <Providers>
      <ReadClient onClient={(client) => clients.push(client)} />
    </Providers>,
  );
  const [client] = clients;

  if (!client) {
    throw new Error('회원 웹 QueryClient가 준비되지 않았어요.');
  }

  return client;
}

function observeFailure(
  client: QueryClient,
  key: string,
  status: number,
  cached = true,
  hideDataOnForbidden = false,
) {
  const queryKey = [key, status];

  if (cached) {
    client.setQueryData(queryKey, '기존 데이터');
  }
  const observer = new QueryObserver(client, {
    queryKey,
    queryFn: () => Promise.reject(new ApiError(status, undefined)),
    staleTime: Infinity,
    refetchOnMount: false,
    meta: { hideDataOnForbidden },
  });
  const unsubscribe = observer.subscribe(() => {});

  return { observer, unsubscribe };
}

it('동시 재조회 실패는 저장된 데이터를 유지하고 스낵바 하나를 표시한다', async () => {
  const client = mount();
  const first = observeFailure(client, 'first', 503);
  const second = observeFailure(client, 'second', 503);

  await act(async () => {
    await Promise.all([first.observer.refetch(), second.observer.refetch()]);
  });

  expect(await screen.findByText(/새로고침하지 못했어요/)).toBeVisible();
  expect(first.observer.getCurrentResult().data).toBe('기존 데이터');
  first.unsubscribe();
  second.unsubscribe();
  client.clear();
});

it('앱 전면 복귀로 오래된 조회가 실패해도 스낵바를 표시한다', async () => {
  const client = mount();
  const queryKey = ['foreground'];
  client.setQueryData(queryKey, '기존 데이터', { updatedAt: 1 });
  const observer = new QueryObserver(client, {
    queryKey,
    queryFn: () => Promise.reject(new ApiError(503, undefined)),
    refetchOnMount: false,
  });
  const unsubscribe = observer.subscribe(() => {});

  try {
    focusManager.setFocused(false);
    act(() => focusManager.setFocused(true));

    expect(await screen.findByText(/새로고침하지 못했어요/)).toBeVisible();
    expect(observer.getCurrentResult().data).toBe('기존 데이터');
  } finally {
    unsubscribe();
    client.clear();
    focusManager.setFocused(undefined);
  }
});

it('숨겨진 문서에서 재조회가 실패하면 스낵바를 표시하지 않는다', async () => {
  const visibility = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const client = mount();
  const { observer, unsubscribe } = observeFailure(client, 'hidden-document', 503);

  try {
    await act(async () => {
      await observer.refetch();
    });
    expect(observer.getCurrentResult().error).toMatchObject({ status: 503 });
    expect(screen.queryByText(/새로고침하지 못했어요/)).not.toBeInTheDocument();
  } finally {
    visibility.mockRestore();
    unsubscribe();
    client.clear();
  }
});

it.each([
  [401, true, false],
  [403, false, false],
  [503, false, false],
  [403, true, true],
] as const)(
  '스낵바 대상이 아닌 %i 실패는 안내하지 않는다 (캐시: %s)',
  async (status, cached, hideDataOnForbidden) => {
    const client = mount();
    const { observer, unsubscribe } = observeFailure(
      client,
      'excluded',
      status,
      cached,
      hideDataOnForbidden,
    );

    await act(async () => {
      await observer.refetch();
    });

    expect(observer.getCurrentResult().error).toMatchObject({ status });
    expect(screen.queryByText(/새로고침하지 못했어요/)).not.toBeInTheDocument();
    unsubscribe();
    client.clear();
  },
);

it('기존 데이터가 있는 403 재조회 실패는 스낵바를 표시한다', async () => {
  const client = mount();
  const { observer, unsubscribe } = observeFailure(client, 'access-refetch', 403);
  await act(async () => {
    await observer.refetch();
  });
  expect(observer.getCurrentResult().data).toBe('기존 데이터');
  expect(await screen.findByText(/새로고침하지 못했어요/)).toBeVisible();
  unsubscribe();
  client.clear();
});

it('다음 페이지 실패는 앱 스낵바 대신 목록에만 전달한다', async () => {
  const client = mount();
  const queryKey = ['items'];
  client.setQueryData(queryKey, { pages: [[1]], pageParams: [0] });
  const observer = new InfiniteQueryObserver(client, {
    queryKey,
    queryFn: () => Promise.reject(new ApiError(503, undefined)),
    initialPageParam: 0,
    getNextPageParam: () => 1,
    staleTime: Infinity,
  });
  const unsubscribe = observer.subscribe(() => {});

  await act(async () => {
    await observer.fetchNextPage();
  });

  expect(observer.getCurrentResult().isFetchNextPageError).toBe(true);
  expect(screen.queryByText(/새로고침하지 못했어요/)).not.toBeInTheDocument();
  unsubscribe();
  client.clear();
});
