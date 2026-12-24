/** 선택 기수·탭·검색어별 소모임 목록을 20건씩 이어서 조회합니다. */
import { useInfiniteQuery } from '@tanstack/react-query';
import { list3InfiniteOptions } from '@yapp-plus/api/generated';
import type { GatheringListSearch } from './gathering-list-search';

/**
 * 검색어만 바뀌면 결과가 올 때까지 이전 목록을 유지합니다. 기수나 탭이 바뀌면 이전 목록과 건수를
 * 남기지 않습니다.
 */
export function useGatheringListQuery(generationId: number, { tab, q }: GatheringListSearch) {
  const query = { generationId: String(generationId), tab, query: q.trim() || undefined };

  return useInfiniteQuery({
    ...list3InfiniteOptions({ query }),
    initialPageParam: { query },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    placeholderData: (previousData, previousQuery) => {
      const previous = previousQuery?.queryKey[0].query;

      return previous?.generationId === query.generationId && previous.tab === tab
        ? previousData
        : undefined;
    },
  });
}
