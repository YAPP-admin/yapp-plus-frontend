/** 인증 상세에서 글의 읽기 권한과 사진 주소를 조회합니다. */
import { useQueryErrorResetBoundary, useSuspenseQuery } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { readPostOptions } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';

/** 열람할 수 없는 글은 이전 데이터가 있어도 상세 오류 화면으로 넘깁니다. */
export function useStudyCertPost(gatheringId: string, postId: string) {
  const { apiOptions } = useNativeAuthSession();
  const { isReset } = useQueryErrorResetBoundary();
  const query = useSuspenseQuery({
    ...readPostOptions({ ...apiOptions, path: { gatheringId, postId } }),
    meta: { hideDataOnForbidden: true },
    gcTime: 0,
  });
  useThrowQueryError(query);
  const { error } = query;

  if (
    !isReset() &&
    !query.isFetching &&
    error instanceof ApiError &&
    [400, 403, 404].includes(error.status)
  ) {
    throw error;
  }

  return query;
}
