/** 개발 앱의 인증 글 좋아요 변경과 조회 갱신을 담당합니다. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  likeMutation,
  unlikeMutation,
  readPostQueryKey,
  read2InfiniteQueryKey,
  type GatheringActivityPostDetailResponse,
  type GatheringPostLikeResponse,
} from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';

const LIKE_DEBOUNCE_MS = 250;

function likesClosed(error: unknown) {
  return error instanceof ApiError && error.status === 409;
}

/** 서버에 저장하기 전 선택 상태를 표시하고 결과를 다시 확인합니다. */
export function useStudyPostLike(gatheringId: string, postId: string, likedByMe: boolean) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const path = { gatheringId, postId };
  const detail = { queryKey: readPostQueryKey({ path }) };
  const activity = { queryKey: read2InfiniteQueryKey({ path: { gatheringId } }) };

  const options = { ...apiOptions, path };
  const addOptions = likeMutation(options);
  const removeOptions = unlikeMutation(options);

  async function optimisticUpdate(selected: boolean) {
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
    await new Promise((resolve) => {
      setTimeout(resolve, LIKE_DEBOUNCE_MS);
    });

    return { previous };
  }

  const callbacks = {
    onSuccess: (result: GatheringPostLikeResponse) => {
      client.setQueryData<GatheringActivityPostDetailResponse>(detail.queryKey, (post) =>
        post ? { ...post, ...result } : post,
      );
    },
    onError: (
      _error: unknown,
      _variables: unknown,
      rollback: { previous: GatheringActivityPostDetailResponse | undefined } | undefined,
    ) => {
      if (rollback?.previous) {
        client.setQueryData(detail.queryKey, rollback.previous);
      }
    },
    onSettled: async (_result: GatheringPostLikeResponse | undefined, error: unknown) => {
      if (error instanceof ApiError && error.status === 404) {
        void client.invalidateQueries({ ...activity, refetchType: 'none' });

        return;
      }

      if (likesClosed(error)) {
        return;
      }
      await Promise.all([client.invalidateQueries(detail), client.invalidateQueries(activity)]);
    },
  };

  const add = useMutation({ ...addOptions, ...callbacks, onMutate: () => optimisticUpdate(false) });
  const remove = useMutation({
    ...removeOptions,
    ...callbacks,
    onMutate: () => optimisticUpdate(true),
  });
  const error = add.error ?? remove.error;

  if (error instanceof ApiError && error.status === 404) {
    throw error;
  }

  return {
    pending: add.isPending || remove.isPending,
    needsConfirmation: Boolean(error) && !likesClosed(error),
    toggle: (onError: (error: unknown) => void) => {
      if (add.isPending || remove.isPending) {
        return;
      }
      add.reset();
      remove.reset();
      (likedByMe ? remove : add).mutate({ path }, { onError });
    },
  };
}
