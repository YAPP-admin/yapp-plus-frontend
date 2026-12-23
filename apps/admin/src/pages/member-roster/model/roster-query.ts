/** 사전 명단의 생성 SDK 옵션에 커서 탐색 정책을 연결합니다. */
import { list11InfiniteOptions, type GenerationRosterListResponse } from '@yapp-plus/api/generated';

/** 기수별 캐시를 사용하며 마지막 페이지의 null 커서에서 조회를 종료합니다. */
export function rosterQueryOptions(generationId: number) {
  const generated = list11InfiniteOptions({
    path: { generationId },
  });

  return {
    ...generated,

    // 생성 타입의 skipToken을 제외해 Suspense의 함수 queryFn 계약을 충족합니다.
    queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
    initialPageParam: { path: { generationId } },
    getNextPageParam: (lastPage: GenerationRosterListResponse) => lastPage.nextCursor ?? undefined,
  };
}
