/** 응답자가 여는 참석자 명단의 커서 조회와 화면 복귀·오류 정책을 연결합니다. */
import { infiniteQueryOptions, useSuspenseInfiniteQuery } from '@tanstack/react-query';
import { attendeesInfiniteOptions } from '@yapp-plus/api/generated';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useDiningAccess } from './dining-query';

/** 미응답 화면에서는 호출하지 않습니다. 다음 페이지 실패만 기존 항목을 유지합니다. */
export function useDiningAttendees(diningId: string) {
  const { apiOptions } = useDiningAccess();
  const path = { afterpartyId: Number(diningId) };
  const generated = attendeesInfiniteOptions({ ...apiOptions, path });
  const query = useSuspenseInfiniteQuery(
    infiniteQueryOptions({
      ...generated,
      queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
      initialPageParam: { path },
      getNextPageParam: (page) => page.nextCursor ?? undefined,
      select: ({ pages }) => ({
        attendingCount: pages[0]?.attendingCount,
        items: pages.flatMap((page) => page.items ?? []),
      }),
    }),
  );
  useRefetchOnScreenReturn(query);
  useThrowQueryError(query);
  return query;
}
