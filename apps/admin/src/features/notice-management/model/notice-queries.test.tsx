/** 저장 성공 시 캐시 무효화와 실패 시 기존 데이터 보존을 검증한다. */
import { act, renderHook, waitFor } from '@testing-library/react';
import { type QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import {
  detail3QueryKey,
  list1InfiniteQueryKey,
  recipients1InfiniteQueryKey,
} from '@yapp-plus/api/generated';
import { fakeAdminPostDetailResponse } from '@yapp-plus/api/generated/faker';
import { apiBaseUrl, server } from '~/mocks/server';
import { noticeContentSchema, noticeSchema } from './notice';
import {
  noticeMembersQueryOptions,
  noticeQueryOptions,
  noticesQueryOptions,
  useNoticeMutations,
  useAdminNoticeMutations,
} from './notice-queries';
import * as service from './notices';
import { createAdminQueryClient } from '../../../query-client';

vi.mock('./notices', () => ({
  listNotices: vi.fn<typeof service.listNotices>(),
  listNoticeMembers: vi.fn<typeof service.listNoticeMembers>(),
  getNotice: vi.fn<typeof service.getNotice>(),
  createNotice: vi.fn<typeof service.createNotice>(),
  updateNotice: vi.fn<typeof service.updateNotice>(),
  deleteNotice: vi.fn<typeof service.deleteNotice>(),
}));

const input = noticeContentSchema.parse({
  category: 'session',
  audience: 'all',
  title: '공지',
  bodyDocument: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: '본문' }] }],
  },
});

const saved = {
  ...input,
  id: 'notice-1',
  createdAt: '2026-10-23T00:00:00.000Z',
  readAtByMemberId: {},
  unansweredCount: 0,
};

const clients: QueryClient[] = [];

/** 테스트별로 캐시를 격리하고 자동 재시도를 끈다. */
function setup() {
  const client = createAdminQueryClient();
  clients.push(client);

  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }

  return { client, wrapper: Wrapper };
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  for (const client of clients) {
    client.clear();
  }

  clients.length = 0;
});

describe('공지 변경 후 캐시 처리', () => {
  it('실제 공지 수정은 해당 기수 목록과 해당 공지 상세·열람 캐시만 무효화한다', async () => {
    server.use(
      http.patch(`${apiBaseUrl}/api/admin/generations/33/posts/7`, () =>
        HttpResponse.json(fakeAdminPostDetailResponse()),
      ),
    );
    const { client, wrapper } = setup();
    const changed = [
      list1InfiniteQueryKey({ path: { generationId: 33 }, query: { type: 'SESSION' } }),
      detail3QueryKey({ path: { generationId: 33, postId: 7 } }),
      recipients1InfiniteQueryKey({ path: { generationId: 33, postId: 7 } }),
    ];
    const unchanged = [
      list1InfiniteQueryKey({ path: { generationId: 34 } }),
      detail3QueryKey({ path: { generationId: 33, postId: 8 } }),
      recipients1InfiniteQueryKey({ path: { generationId: 33, postId: 8 } }),
    ];

    for (const key of [...changed, ...unchanged]) {
      client.setQueryData(key, {});
    }
    const { result } = renderHook(() => useAdminNoticeMutations(33), { wrapper });
    await act(async () => {
      await result.current.update.mutateAsync({
        path: { generationId: 33, postId: 7 },
        body: { title: '변경한 제목', contentMarkdown: '본문', imageKeys: [] },
      });
    });

    for (const key of changed) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }

    for (const key of unchanged) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    }
  });

  it.each(['create', 'update'] as const)(
    '비활성 목록은 %s 성공 뒤 목록 재진입 때 최신 결과를 조회한다',
    async (kind) => {
      const { client, wrapper } = setup();
      const changed = { ...saved, title: '새 제목' };
      vi.mocked(service.listNotices).mockResolvedValueOnce([saved]).mockResolvedValue([changed]);
      vi.mocked(service.createNotice).mockResolvedValue(changed);
      vi.mocked(service.updateNotice).mockResolvedValue(changed);
      const { result: initialList, unmount } = renderHook(() => useQuery(noticesQueryOptions), {
        wrapper,
      });
      await waitFor(() => expect(initialList.current.data).toEqual([saved]));
      unmount();

      const { result: mutations } = renderHook(useNoticeMutations, { wrapper });
      await act(async () => {
        if (kind === 'create') {
          await mutations.current.create.mutateAsync(input);
        } else {
          await mutations.current.update.mutateAsync({ id: saved.id, input });
        }
      });

      expect(client.getQueryData(noticesQueryOptions.queryKey)).toEqual([saved]);
      expect(client.getQueryState(noticesQueryOptions.queryKey)?.isInvalidated).toBe(true);

      const { result: returnedList } = renderHook(() => useQuery(noticesQueryOptions), { wrapper });
      await waitFor(() => expect(returnedList.current.data).toEqual([changed]));
      expect(service.listNotices).toHaveBeenCalledTimes(2);
    },
  );

  it('생성·수정 성공은 목록과 상세를 무효화하고 삭제 성공은 대상 상세만 제거한다', async () => {
    const { client, wrapper } = setup();
    vi.mocked(service.createNotice).mockResolvedValue(saved);
    vi.mocked(service.updateNotice).mockResolvedValue(saved);
    vi.mocked(service.deleteNotice).mockResolvedValue(undefined);

    const { result } = renderHook(useNoticeMutations, { wrapper });

    for (const [kind, operation] of [
      ['create', () => result.current.create.mutate(input)],
      ['update', () => result.current.update.mutate({ id: saved.id, input })],
    ] as const) {
      client.setQueryData(noticesQueryOptions.queryKey, [saved]);
      client.setQueryData(noticeQueryOptions(saved.id).queryKey, saved);
      client.setQueryData(noticeMembersQueryOptions.queryKey, []);

      act(operation);
      await waitFor(() => expect(result.current[kind].isSuccess).toBe(true));

      expect(client.getQueryState(noticesQueryOptions.queryKey)?.isInvalidated).toBe(true);
      expect(client.getQueryState(noticeQueryOptions(saved.id).queryKey)?.isInvalidated).toBe(true);
      expect(client.getQueryState(noticeMembersQueryOptions.queryKey)?.isInvalidated).toBe(false);
    }

    const other = noticeSchema.parse({ ...saved, id: 'other' });
    client.setQueryData(noticeQueryOptions('other').queryKey, other);
    act(() => result.current.remove.mutate(saved.id));
    await waitFor(() => expect(result.current.remove.isSuccess).toBe(true));
    expect(client.getQueryState(noticeQueryOptions(saved.id).queryKey)).toBeUndefined();
    expect(client.getQueryData(noticeQueryOptions('other').queryKey)).toBeDefined();
  });

  it('변경 실패 시 기존 캐시를 유지하고 자동 재시도하지 않는다', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(noticesQueryOptions.queryKey, [saved]);
    client.setQueryData(noticeQueryOptions(saved.id).queryKey, saved);

    for (const mock of [service.createNotice, service.updateNotice, service.deleteNotice]) {
      vi.mocked(mock).mockRejectedValue(new Error('저장 실패'));
    }

    const { result } = renderHook(useNoticeMutations, { wrapper });

    for (const [kind, operation] of [
      ['create', () => result.current.create.mutate(input)],
      ['update', () => result.current.update.mutate({ id: saved.id, input })],
      ['remove', () => result.current.remove.mutate(saved.id)],
    ] as const) {
      act(operation);
      await waitFor(() => expect(result.current[kind].isError).toBe(true));
      expect(client.getQueryData(noticesQueryOptions.queryKey)).toEqual([saved]);
      expect(client.getQueryData(noticeQueryOptions(saved.id).queryKey)).toEqual(saved);
      expect(client.getQueryState(noticesQueryOptions.queryKey)?.isInvalidated).toBe(false);
    }

    expect(service.createNotice).toHaveBeenCalledTimes(1);
    expect(service.updateNotice).toHaveBeenCalledTimes(1);
    expect(service.deleteNotice).toHaveBeenCalledTimes(1);
  });
});
