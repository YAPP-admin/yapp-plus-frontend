/** 홈의 독립 영역을 병렬로 갱신하고 사진은 최신 세션의 키만 무효화합니다. */
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { find1QueryKey, type CurrentWeekSessionResponse } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import { memberNoticeListQueryOptions } from '@/features/member-notice';
import { homeDiningQueryOptions } from './home-dining-query';

/** 홈이 사용하는 첫 페이지들만 갱신하며 공지·뒤풀이 탭의 무한 목록은 유지합니다. */
export function useHomeRefresh(
  refetchWeek?: UseQueryResult<CurrentWeekSessionResponse, unknown>['refetch'],
) {
  const client = useQueryClient();
  const { apiOptions } = useNativeAuthSession();

  async function refreshWeek() {
    const week = await refetchWeek?.();
    const session = week?.isSuccess ? week.data.session : undefined;

    if (session?.type !== 'TEAM') {
      return;
    }

    // 새 세션의 첫 사진 조회는 세션 ID를 구독하는 사진 쿼리가 담당합니다.
    await client.invalidateQueries(
      {
        queryKey: find1QueryKey({ ...apiOptions, path: { sessionId: session.sessionId } }),
        exact: true,
      },
      { cancelRefetch: false },
    );
  }

  return async () => {
    await Promise.all([
      refreshWeek(),
      client.invalidateQueries({
        queryKey: memberNoticeListQueryOptions('ALL', apiOptions).queryKey,
        exact: true,
      }),
      client.invalidateQueries({
        queryKey: homeDiningQueryOptions(apiOptions).queryKey,
        exact: true,
      }),
    ]);
  };
}
