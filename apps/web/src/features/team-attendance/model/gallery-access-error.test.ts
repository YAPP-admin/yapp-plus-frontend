/** 권한 거부 전에 시작한 사진 요청이 뒤늦게 이전 데이터를 채우지 못하게 합니다. */
import { queryOptions, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { find8QueryKey, read1QueryKey } from '@yapp-plus/api/generated';
import { expect, it } from 'vitest';
import { handleGalleryAccessError } from './gallery-access-error';

it('다른 사진 조회에서 403을 받으면 진행 중인 목록 조회를 취소한다', async () => {
  const client = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => handleGalleryAccessError(client, error, query),
    }),
    defaultOptions: { queries: { retry: false } },
  });
  let complete: ((value: string) => void) | undefined;
  const pending = new Promise<string>((resolve) => {
    complete = resolve;
  });
  const key = find8QueryKey({ path: { generationId: 1 } });

  // 지연 응답은 요청 식별자가 아닌 테스트 입력입니다.
  // eslint-disable-next-line query/exhaustive-deps
  const delayed = queryOptions({ queryKey: key, queryFn: () => pending });
  const oldRequest = client.fetchQuery(delayed).catch(() => undefined);
  await expect(
    client.fetchQuery(
      queryOptions({
        queryKey: read1QueryKey({ path: { sessionId: 1 } }),
        queryFn: () => Promise.reject(new ApiError(403, {})),
      }),
    ),
  ).rejects.toBeInstanceOf(ApiError);
  complete?.('이전 사진');
  await oldRequest;
  expect(client.getQueryData(key)).toBeUndefined();
});
