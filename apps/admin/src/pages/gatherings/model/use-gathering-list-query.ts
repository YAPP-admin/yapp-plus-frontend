/** 선택 기수·탭별 소모임 목록을 20건씩 이어서 조회합니다. */
import { useInfiniteQuery } from '@tanstack/react-query';
import { list3InfiniteOptions } from '@yapp-plus/api/generated';
import type { GatheringListSearch } from './gathering-list-search';

export function useGatheringListQuery(generationId: number, { tab }: GatheringListSearch) {
  const query = { generationId: String(generationId), tab };

  return useInfiniteQuery({
    ...list3InfiniteOptions({ query }),
    initialPageParam: { query },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
