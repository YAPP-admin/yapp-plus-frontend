import { useEffect } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { list10InfiniteOptions } from '@yapp-plus/api/generated';

type UseMemberImportRosterQueryOptions = {
  generationId: number;
  enabled: boolean;
};

/** 현재 기수의 사전 명단을 마지막 페이지까지 조회하고 원본 조회 상태와 평탄화된 명단을 반환한다. */
export function useMemberImportRosterQuery({
  generationId,
  enabled,
}: UseMemberImportRosterQueryOptions) {
  const query = useInfiniteQuery({
    ...list10InfiniteOptions({ path: { generationId } }),
    enabled,
    initialPageParam: { path: { generationId } },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;

  useEffect(() => {
    if (enabled && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [enabled, fetchNextPage, hasNextPage, isFetchingNextPage]);

  return {
    query,
    rosterEntries: query.data?.pages.flatMap((page) => page.items) ?? [],
    isFetchingAllPages: enabled && (query.isPending || query.isFetching || query.hasNextPage),
  };
}
