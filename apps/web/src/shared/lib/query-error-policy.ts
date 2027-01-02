/** 최초 조회 실패와 인증 오류만 가까운 ErrorBoundary에 전달한다. */
import { ApiError } from '@yapp-plus/api';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useErrorBoundaryPolicy } from '@/shared/ui/error-boundary-policy';

export type QueryErrorPolicyState = {
  error: unknown;
  isFetching: boolean;
  isFetchNextPageError?: boolean;
  data?: unknown;
};

/**
 * 마지막 성공 데이터가 있으면 일반 재조회 실패를 숨긴다.
 * 인증 오류는 데이터 유무와 관계없이 전달하고 추가 페이지의 일반 실패는 목록이 처리한다.
 */
export function shouldThrowQueryError(
  { error, isFetching, data, isFetchNextPageError = false }: QueryErrorPolicyState,
  shouldRethrow: (error: unknown) => boolean = () => false,
) {
  const authenticationError =
    shouldRethrow(error) || (error instanceof ApiError && error.status === 401);

  return (
    error != null &&
    !isFetching &&
    (authenticationError || (data === undefined && !isFetchNextPageError))
  );
}

/**
 * QueryErrorResetBoundary가 재시도를 연 직후에는 이전 오류를 다시 던지지 않는다.
 * TanStack Query가 새 요청을 시작해 성공하거나 다시 완료된 오류를 전달하게 한다.
 */
export function useThrowQueryError(state: QueryErrorPolicyState | QueryErrorPolicyState[] = []) {
  const { isReset } = useQueryErrorResetBoundary();
  const { shouldRethrow } = useErrorBoundaryPolicy();

  if (isReset()) {
    return;
  }
  const states = Array.isArray(state) ? state : [state];
  const failure = states.find((query) => shouldThrowQueryError(query, shouldRethrow));

  if (failure) {
    throw failure.error;
  }
}
