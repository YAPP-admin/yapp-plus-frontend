/** 인증 상세 진입과 화면 복귀 시 글의 읽기 권한과 사진 주소를 확인합니다. */
import { useQueryErrorResetBoundary, useSuspenseQuery } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { readPostOptions } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';

/** 잘못된 주소나 삭제된 글은 이전 데이터가 있어도 상세 오류 화면으로 넘깁니다. */
export function useStudyCertPost(gatheringId: string, postId: string) {
  const { apiOptions } = useNativeAuthSession();
  const { isReset } = useQueryErrorResetBoundary();
  const query = useSuspenseQuery({
    ...readPostOptions({ ...apiOptions, path: { gatheringId, postId } }),
    gcTime: 0,
    refetchOnMount: true,
  });
  useRefetchOnScreenReturn(query, 'always');
  useThrowQueryError(query);
  const { error } = query;
  if (
    !isReset() &&
    !query.isFetching &&
    error instanceof ApiError &&
    [400, 404].includes(error.status)
  ) {
    throw error;
  }
  return query;
}
