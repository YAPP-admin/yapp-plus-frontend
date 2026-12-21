/** 개발 앱의 인증 글 좋아요 변경과 조회 갱신을 담당합니다. */
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  like,
  unlike,
  readPostQueryKey,
  read1InfiniteQueryKey,
  type GatheringActivityPostDetailResponse,
} from '@yapp-plus/api/generated';
import { Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { isAuthenticationError, useNativeAuthSession } from '@/features/auth';

const LIKE_DEBOUNCE_MS = 250;

function likesClosed(error: unknown) {
  return error instanceof ApiError && error.status === 409;
}

/** 서버에 저장하기 전 선택 상태를 표시하고 결과를 다시 확인합니다. */
export function useStudyPostLike(gatheringId: string, postId: string, likedByMe: boolean) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const snackbar = useSnackbarAdapter();
  const path = { gatheringId, postId };
  const detail = { queryKey: readPostQueryKey({ path }), exact: true };
  const activity = { queryKey: read1InfiniteQueryKey({ path: { gatheringId } }), exact: true };

  const mutationKey = ['gathering-post-like', gatheringId, postId] as const;
  const active = useIsMutating({ mutationKey, exact: true });
  const mutation = useMutation({
    mutationKey,
    mutationFn: async (selected: boolean) => {
      await new Promise((resolve) => setTimeout(resolve, LIKE_DEBOUNCE_MS));
      const { data } = await (selected ? unlike : like)({
        ...apiOptions,
        path,
        throwOnError: true,
      });
      return data;
    },
    onMutate: async (selected) => {
      await client.cancelQueries(detail);
      const previous = client.getQueryData<GatheringActivityPostDetailResponse>(detail.queryKey);
      client.setQueryData<GatheringActivityPostDetailResponse>(detail.queryKey, (post) =>
        post
          ? {
              ...post,
              likedByMe: !selected,
              likeCount: Math.max(0, post.likeCount + (selected ? -1 : 1)),
            }
          : post,
      );
      return previous;
    },
    onSuccess: (result) => {
      client.setQueryData<GatheringActivityPostDetailResponse>(detail.queryKey, (post) =>
        post ? { ...post, ...result } : post,
      );
    },
    onError: (error, _variables, previous) => {
      if (previous) {
        client.setQueryData(detail.queryKey, previous);
      }
      if (isAuthenticationError(error) || (error instanceof ApiError && error.status === 404)) {
        return;
      }
      const message = likesClosed(error)
        ? '현재 좋아요를 변경할 수 없는 소모임이에요.'
        : '좋아요 요청 중 문제가 발생했어요. 현재 상태를 확인해 주세요.';
      snackbar.create({
        render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
      });
    },
    onSettled: async (_result, error) => {
      if (error instanceof ApiError && error.status === 404) {
        void client.invalidateQueries({ ...activity, refetchType: 'none' });
        return;
      }
      if (likesClosed(error)) {
        return;
      }
      await Promise.all([client.invalidateQueries(detail), client.invalidateQueries(activity)]);
    },
  });

  if (mutation.error instanceof ApiError && mutation.error.status === 404) {
    throw mutation.error;
  }
  return {
    pending: mutation.isPending || active > 0,
    needsConfirmation: mutation.isError && !likesClosed(mutation.error),
    toggle: () => {
      if (!mutation.isPending && !client.isMutating({ mutationKey, exact: true })) {
        mutation.mutate(likedByMe);
      }
    },
  };
}
