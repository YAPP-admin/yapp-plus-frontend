/** 작성자와 수정 권한을 확인하고 기존 글을 대상으로 새 사진을 예약합니다. */
import { reservePhoto, type GatheringActivityPostDetailResponse } from '@yapp-plus/api/generated';
import { nativeSessionQueryKey, useNativeAuthSession } from '@/features/auth';
import { useMoimPhotoUpload } from '@/features/moim-post-editor';

type Target = {
  gatheringId: string;
  post: Pick<GatheringActivityPostDetailResponse, 'id' | 'authorId'>;
  canWrite: boolean;
};

/** 새 사진의 참조만 선택 순서로 반환합니다. 기존 사진과의 병합은 수정 화면이 담당합니다. */
export function useStudyCertPhotoUpload({ gatheringId, post, canWrite }: Target) {
  const { phase, session, apiOptions } = useNativeAuthSession();
  const postId = String(post.id);

  return useMoimPhotoUpload({
    target: `${gatheringId}/${postId}`,
    reservationStatus: 201,
    session: phase === 'SIGNED_IN' ? session : undefined,
    sessionQueryKey: nativeSessionQueryKey,
    canWrite:
      canWrite &&
      /^[1-9]\d*$/.test(gatheringId) &&
      session?.userId === post.authorId &&
      Number.isSafeInteger(post.id) &&
      post.id > 0,
    reserve: (body, signal) =>
      reservePhoto({
        ...apiOptions,
        path: { gatheringId, postId },
        body,
        signal,
        throwOnError: true,
      }),
  });
}
