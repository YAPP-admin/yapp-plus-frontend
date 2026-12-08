/** Suspense 조회와 저장 성공 이후 캐시 갱신을 연결한다. */
import {
  create4Mutation,
  delete2Mutation,
  detail2Options,
  detail2QueryKey,
  list1InfiniteOptions,
  list1InfiniteQueryKey,
  presign2Mutation,
  recipients1InfiniteOptions,
  recipients1InfiniteQueryKey,
  update3Mutation,
} from '@yapp-plus/api/generated';
import {
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useSuspenseQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { NoticeContent } from './notice';
import { API_TYPE_BY_NOTICE_CATEGORY } from './notice-api-display';
import {
  createNotice,
  deleteNotice,
  getNotice,
  listNoticeMembers,
  listNotices,
  updateNotice,
} from './notices';

const noticesKey = ['admin', 'notices'] as const;

export type NoticeListCategory = 'all' | 'session' | 'submission' | 'operation';

/** 생성 SDK의 cursor 응답을 TanStack Query infinite query로 바로 연결한다. */
export function adminNoticeListQueryOptions(generationId: number, category: NoticeListCategory) {
  const query = category === 'all' ? {} : { type: API_TYPE_BY_NOTICE_CATEGORY[category] };
  const generated = list1InfiniteOptions({ path: { generationId }, query });

  return {
    ...generated,
    retry: false,
    initialPageParam: { path: { generationId }, query: {} },
    getNextPageParam: (lastPage: { nextCursor: string | null }) => lastPage.nextCursor ?? undefined,
  };
}

/** 목록 페이지를 평탄화하되, API 응답의 SDK 타입을 그대로 화면에 전달한다. */
export function useAdminNoticeListQuery(generationId: number, category: NoticeListCategory) {
  const query = useInfiniteQuery(adminNoticeListQueryOptions(generationId, category));
  const pages = query.data?.pages ?? [];

  return {
    ...query,
    notices: pages.flatMap((page) => page.items),
    totalPostCount: pages[0]?.totalPostCount ?? 0,
  };
}

/** 상세 공지는 생성 SDK의 응답을 가공하지 않고 사용한다. */
export function useAdminNoticeQuery(generationId: number, noticeId: string) {
  return useSuspenseQuery(detail2Options({ path: { generationId, postId: Number(noticeId) } }));
}

export function adminNoticeRecipientsQueryOptions(generationId: number, noticeId: string) {
  const generated = recipients1InfiniteOptions({
    path: { generationId, postId: Number(noticeId) },
  });

  return {
    ...generated,
    retry: false,
    initialPageParam: {
      path: { generationId, postId: Number(noticeId) },
      query: {},
    },
    getNextPageParam: (lastPage: { nextCursor: string | null }) => lastPage.nextCursor ?? undefined,
  };
}

/** 수신자 조회는 상세 본문과 독립적으로 실패·재시도할 수 있게 non-suspense로 둔다. */
export function useAdminNoticeRecipientsQuery(generationId: number, noticeId: string) {
  const query = useInfiniteQuery(adminNoticeRecipientsQueryOptions(generationId, noticeId));
  const pages = query.data?.pages ?? [];

  return {
    ...query,
    recipients: pages.flatMap((page) => page.items),
    recipientCount: pages[0]?.recipientCount ?? 0,
    readCount: pages[0]?.readCount ?? 0,
  };
}

function invalidateGeneratedNoticeQueries(
  client: ReturnType<typeof useQueryClient>,
  generationId: number,
  postId?: number,
) {
  void client.invalidateQueries({
    queryKey: list1InfiniteQueryKey({ path: { generationId } }),
  });
  if (postId !== undefined) {
    const path = { generationId, postId };
    void client.invalidateQueries({ queryKey: detail2QueryKey({ path }) });
    void client.invalidateQueries({ queryKey: recipients1InfiniteQueryKey({ path }) });
  }
}

/** 생성 SDK mutation 옵션을 그대로 사용한다. 별도 API 어댑터나 응답 변환을 두지 않는다. */
export function useAdminNoticeMutations(generationId: number) {
  const client = useQueryClient();

  const create = useMutation({
    ...create4Mutation(),
    retry: false,
    onSuccess: (_, { path }) => invalidateGeneratedNoticeQueries(client, path.generationId),
  });
  const update = useMutation({
    ...update3Mutation(),
    retry: false,
    onSuccess: (_, { path }) =>
      invalidateGeneratedNoticeQueries(client, path.generationId, path.postId),
  });
  const remove = useMutation({
    ...delete2Mutation(),
    retry: false,
    onSuccess: (_, { path }) =>
      invalidateGeneratedNoticeQueries(client, path.generationId, path.postId),
  });
  const presign = useMutation({ ...presign2Mutation(), retry: false });

  return { create, update, remove, presign, generationId };
}

export const noticesQueryOptions = queryOptions({
  queryKey: noticesKey,
  queryFn: listNotices,
  retry: false,
});

export const noticeMembersQueryOptions = queryOptions({
  queryKey: ['admin', 'notice-members'],
  queryFn: listNoticeMembers,
  retry: false,
});

/** 상세 캐시 키는 목록 키 뒤에 ID를 붙인다. */
export const noticeQueryOptions = (id: string) =>
  queryOptions({ queryKey: [...noticesKey, id], queryFn: () => getNotice(id), retry: false });

/** 성공 시에만 관련 조회를 무효화한다. 실패 시 캐시를 먼저 바꾸지 않는다. */
export function useNoticeMutations() {
  const client = useQueryClient();

  const create = useMutation({
    mutationFn: createNotice,
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: noticesKey }),
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: NoticeContent }) => updateNotice(id, input),
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: noticesKey }),
  });

  const remove = useMutation({
    mutationFn: deleteNotice,
    retry: false,
    onSuccess: async (_, id) => {
      client.removeQueries({ queryKey: noticeQueryOptions(id).queryKey, exact: true });
      await client.invalidateQueries({ queryKey: noticesKey });
    },
  });

  return { create, update, remove };
}
