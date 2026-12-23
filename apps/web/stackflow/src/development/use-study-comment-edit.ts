/** 인증 댓글 수정과 댓글 목록 갱신을 담당합니다. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { edit1Mutation, readInfiniteQueryKey } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';

/** 수정 성공 후 해당 게시물의 댓글 목록만 무효화합니다. */
export function useStudyCommentEdit(gatheringId: string, postId: string) {
  const client = useQueryClient();
  const { apiOptions } = useNativeAuthSession();

  return useMutation({
    ...edit1Mutation(apiOptions),
    networkMode: 'always',
    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: readInfiniteQueryKey({ path: { gatheringId, postId } }),
      });
    },
  });
}
