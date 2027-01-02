/** 사진 열람 권한이 거부되면 다른 화면의 이전 사진 캐시도 폐기합니다. */
import { type QueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { find7QueryKey, find8QueryKey, read1QueryKey } from '@yapp-plus/api/generated';

const galleryQueryIds = new Set<unknown>([
  Reflect.get(find7QueryKey()[0], '_id'),
  Reflect.get(find8QueryKey({ path: { generationId: 1 } })[0], '_id'),
  Reflect.get(read1QueryKey({ path: { sessionId: 1 } })[0], '_id'),
]);

function isGalleryQuery(query: { queryKey: readonly unknown[] }) {
  const key = query.queryKey[0];

  return typeof key === 'object' && key !== null && galleryQueryIds.has(Reflect.get(key, '_id'));
}

/** 사진 접근 거부인지 반환하고 다른 화면의 이전 성공 데이터를 제거합니다. */
export function handleGalleryAccessError(
  client: QueryClient,
  error: unknown,
  failed: { queryKey: readonly unknown[] },
) {
  if (!(error instanceof ApiError) || error.status !== 403 || !isGalleryQuery(failed)) {
    return false;
  }
  void client.resetQueries({
    predicate: (query) =>
      query !== failed &&
      isGalleryQuery(query) &&
      (query.state.data !== undefined || query.state.fetchStatus !== 'idle') &&
      !(query.state.error instanceof ApiError && query.state.error.status === 403),
  });

  return true;
}
