/** 인증 댓글 등록과 관련 조회의 갱신을 담당합니다. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  create1Mutation,
  readInfiniteQueryKey,
  readPostQueryKey,
  read2InfiniteQueryKey,
} from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';

function isWritingRestricted(error: unknown) {
  return error instanceof ApiError && (error.status === 403 || error.status === 409);
}

function isUnknownResult(error: unknown) {
  return (
    error != null &&
    (!(error instanceof ApiError) || ![400, 401, 403, 404, 409, 415].includes(error.status))
  );
}

type Callbacks = {
  onSuccess: () => void;
  onError: (error: unknown) => void;
};

/** 등록 후 관련 조회를 갱신하고 결과를 확인하지 못하면 재전송을 제한합니다. */
export function useStudyCommentCreate(
  gatheringId: string,
  postId: string,
  onConfirmationError: () => void,
) {
  const { apiOptions } = useNativeAuthSession();
  const queryClient = useQueryClient();
  const path = { gatheringId, postId };
  const commentsQueryKey = readInfiniteQueryKey({ path });
  const postQueryKey = readPostQueryKey({ path });
  const activityQueryKey = read2InfiniteQueryKey({ path: { gatheringId } });

  async function refreshQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: commentsQueryKey }, { throwOnError: true }),
      queryClient.invalidateQueries({ queryKey: postQueryKey }, { throwOnError: true }),
      queryClient.invalidateQueries({ queryKey: activityQueryKey }, { throwOnError: true }),
    ]);
  }

  const confirmationMutation = useMutation({ mutationFn: refreshQueries });

  function confirmResult() {
    confirmationMutation.mutate(undefined, { onError: onConfirmationError });
  }

  const createCommentOptions = create1Mutation({ ...apiOptions, path });
  const createCommentMutation = useMutation({
    ...createCommentOptions,

    // 오프라인에서 요청이 보류됐다가 재연결 시 자동 전송되지 않도록 합니다.
    networkMode: 'always',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: commentsQueryKey });
      void queryClient.invalidateQueries({ queryKey: postQueryKey });
      void queryClient.invalidateQueries({ queryKey: activityQueryKey });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: commentsQueryKey });
        void queryClient.invalidateQueries({ queryKey: postQueryKey });
        void queryClient.invalidateQueries({ queryKey: activityQueryKey });
      } else if (isUnknownResult(error)) {
        confirmResult();
      }
    },
  });

  function submit(body: string, callbacks: Callbacks) {
    if (
      queryClient.isMutating({ mutationKey: createCommentOptions.mutationKey, exact: true }) > 0 ||
      isWritingRestricted(createCommentMutation.error) ||
      (isUnknownResult(createCommentMutation.error) && !confirmationMutation.isSuccess)
    ) {
      return;
    }
    confirmationMutation.reset();
    createCommentMutation.mutate({ path, body: { body } }, callbacks);
  }

  return {
    submit,
    confirmResult,
    closed: isWritingRestricted(createCommentMutation.error),
    highlighted: createCommentMutation.isSuccess
      ? String(createCommentMutation.data.comment.id)
      : undefined,
    submitting:
      createCommentMutation.isPending ||
      (isUnknownResult(createCommentMutation.error) && !confirmationMutation.isSuccess),
  };
}
