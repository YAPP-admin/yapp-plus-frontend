/** 인증 댓글 삭제와 관련 조회 갱신을 담당합니다. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  delete3Mutation,
  readInfiniteQueryKey,
  readPostQueryKey,
  read2InfiniteQueryKey,
} from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';

/** 삭제 응답에는 집계가 없어 댓글 목록과 글 상세, 활동 목록을 함께 무효화합니다. */
export function useStudyCommentDelete(gatheringId: string, postId: string) {
  const client = useQueryClient();
  const { apiOptions } = useNativeAuthSession();

  return useMutation({
    ...delete3Mutation(apiOptions),
    networkMode: 'always',
    onSuccess: () => {
      const path = { gatheringId, postId };
      void client.invalidateQueries({ queryKey: readInfiniteQueryKey({ path }) });
      void client.invalidateQueries({ queryKey: readPostQueryKey({ path }) });
      void client.invalidateQueries({ queryKey: read2InfiniteQueryKey({ path: { gatheringId } }) });
    },
  });
}
