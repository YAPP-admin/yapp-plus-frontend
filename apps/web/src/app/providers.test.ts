/** 업무 Mutation의 인증 전파 기본 정책을 검증한다. */
import { MutationObserver, queryOptions } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { find7QueryKey, read1QueryKey } from '@yapp-plus/api/generated';
import { afterEach, expect, it, vi } from 'vitest';
import { nativeSessionQueryKey } from '@/features/auth';
import { createAppQueryClient } from './providers';
import { reportWebError } from './monitoring';

vi.mock('./monitoring', () => ({ reportWebError: vi.fn<typeof reportWebError>() }));

const signedInSession = {
  status: 'SIGNED_IN' as const,
  session: {
    userId: 1,
    sessionId: 'session-1',
    tokenVersion: 1,
    accessToken: 'test',
    expiresAt: 999999,
  },
};

afterEach(() => vi.restoreAllMocks());

it('업무 Mutation의 401만 인증 상태를 갱신하고 상위 전파 대상으로 표시한다', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('YAPPPlusWebView');
  const client = createAppQueryClient();
  client.setQueryData(nativeSessionQueryKey, signedInSession);
  const error = new ApiError(401, {});
  const mutation = new MutationObserver(client, {
    mutationFn: () => Promise.reject(error),
  });

  await expect(mutation.mutate()).rejects.toBe(error);

  expect(client.getQueryData(nativeSessionQueryKey)).toEqual({
    status: 'ERROR',
    code: 'AUTH_REQUIRED',
    retryable: false,
  });
  const throwOnError = client.getDefaultOptions().mutations?.throwOnError;
  expect(typeof throwOnError === 'function' && throwOnError(error)).toBe(true);
  expect(typeof throwOnError === 'function' && throwOnError(new ApiError(403, {}))).toBe(false);
});

it('조회와 업무 변경 실패를 보고 경계로 전달하되 native 인증 작업은 그대로 처리한다', async () => {
  const client = createAppQueryClient();
  const queryError = new ApiError(503, {});
  await expect(
    // 독립 QueryClient에서 동일 오류 인스턴스의 보고 여부만 검증합니다.
    // oxlint-disable-next-line query/exhaustive-deps
    client.fetchQuery({ queryKey: ['failing-query'], queryFn: () => Promise.reject(queryError) }),
  ).rejects.toBe(queryError);
  expect(reportWebError).toHaveBeenCalledWith(queryError);
  const mutationError = new Error('변경 실패');
  await expect(
    new MutationObserver(client, { mutationFn: () => Promise.reject(mutationError) }).mutate(),
  ).rejects.toBe(mutationError);
  expect(reportWebError).toHaveBeenCalledWith(mutationError);
  vi.mocked(reportWebError).mockClear();
  await expect(
    new MutationObserver(client, {
      meta: { authOperation: true },
      mutationFn: () => Promise.reject(mutationError),
    }).mutate(),
  ).rejects.toBe(mutationError);
  expect(reportWebError).not.toHaveBeenCalled();
  client.clear();
});

it('이번 주 현황의 대상 없음만 보고하지 않고 다른 조회 오류는 보고한다', async () => {
  vi.mocked(reportWebError).mockClear();
  const client = createAppQueryClient();
  const missing = new ApiError(404, { code: 'TEAM_PHOTO_NOT_FOUND' });
  const unrelated = new ApiError(404, { code: 'OTHER' });
  const progressKey = find7QueryKey();
  // 테스트의 오류 인스턴스는 서버 요청을 식별하는 값이 아닙니다.
  // oxlint-disable-next-line query/exhaustive-deps
  const missingProgress = queryOptions({
    queryKey: progressKey,
    queryFn: () => Promise.reject(missing),
  });
  await expect(client.fetchQuery(missingProgress)).rejects.toBe(missing);
  expect(reportWebError).not.toHaveBeenCalled();
  client.setQueryData(progressKey, { sessionId: 1 });
  await expect(client.fetchQuery({ ...missingProgress, staleTime: 0 })).rejects.toBe(missing);
  expect(reportWebError).not.toHaveBeenCalled();

  await expect(
    client.fetchQuery(
      // oxlint-disable-next-line query/exhaustive-deps
      queryOptions({ queryKey: progressKey, queryFn: () => Promise.reject(unrelated) }),
    ),
  ).rejects.toBe(unrelated);
  expect(reportWebError).toHaveBeenCalledWith(unrelated);
  vi.mocked(reportWebError).mockClear();
  await expect(
    client.fetchQuery(
      // oxlint-disable-next-line query/exhaustive-deps
      queryOptions({
        queryKey: read1QueryKey({ path: { sessionId: 1 } }),
        queryFn: () => Promise.reject(missing),
      }),
    ),
  ).rejects.toBe(missing);
  expect(reportWebError).toHaveBeenCalledWith(missing);
  client.clear();
});
