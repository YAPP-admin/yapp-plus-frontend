/** 기존 글 없이 모임의 신규 인증 글에 사용할 사진을 예약합니다. */
import { reserveCreationPhoto } from '@yapp-plus/api/generated';
import { nativeSessionQueryKey, useNativeAuthSession } from '@/features/auth';
import { useMoimPhotoUpload } from '@/features/moim-post-editor';

type Target = { gatheringId: string; canWrite: boolean };

/** 활동 첫 페이지의 작성 권한을 받아 현재 작성 화면에서만 사진 참조를 보관합니다. */
export function useStudyCertCreationPhotoUpload({ gatheringId, canWrite }: Target) {
  const { phase, session, apiOptions } = useNativeAuthSession();

  return useMoimPhotoUpload({
    target: gatheringId,
    reservationStatus: 201,
    canWrite: canWrite && /^[1-9]\d*$/.test(gatheringId),
    session: phase === 'SIGNED_IN' ? session : undefined,
    sessionQueryKey: nativeSessionQueryKey,
    reserve: (body, signal) =>
      reserveCreationPhoto({
        ...apiOptions,
        path: { gatheringId },
        body,
        signal,
        throwOnError: true,
      }),
  });
}
