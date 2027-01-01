/** 모임 초안의 새 사진을 순차 전송합니다. 예약 API와 최종 저장은 호출 화면이 담당합니다. */
import { useLayoutEffect, useRef } from 'react';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import type { GatheringPhotoReservationRequest } from '@yapp-plus/api/generated';
import type { AuthResult, AuthSession } from '@yapp-plus/app-bridge';
import { calculateFileChecksum, useFileUpload } from '@/shared/lib/use-file-upload';
import { parsePhotoReservation, validatePhoto, type MoimPostPhoto } from './photo-reservation';

type Target = {
  target?: string;
  reservationStatus: 200 | 201;
  session: Pick<AuthSession, 'userId' | 'sessionId'> | undefined;
  sessionQueryKey: QueryKey;
  canWrite: boolean;
  reserve: (
    body: GatheringPhotoReservationRequest,
    signal: AbortSignal,
  ) => Promise<{
    data: unknown;
    response: Response;
  }>;
};
type Photo = Pick<MoimPostPhoto, 'id' | 'file'>;
type Uploaded = { file: File; reference: string; expiresAt: number };
type Draft = {
  scope: string;
  signal: AbortSignal;
  uploaded: Map<string, Uploaded>;
  photos?: readonly Photo[];
};

// 전역 Mutation 오류 수집에 원본 응답, 서명 정보와 파일을 넘기지 않습니다.
class PhotoUploadError extends Error {
  constructor() {
    super('사진을 업로드하지 못했어요. 다시 시도해 주세요.');
    this.name = 'PhotoUploadError';
  }
}

function uploadError(error: unknown) {
  return error instanceof ApiError ? new ApiError(error.status, undefined) : new PhotoUploadError();
}

/** 파일 선택 순서로 참조를 반환합니다. 같은 계정·세션과 작성 대상에서만 유효한 성공분을 재사용합니다. */
export function useMoimPhotoUpload({
  target,
  reservationStatus,
  session,
  sessionQueryKey,
  canWrite,
  reserve,
}: Target) {
  const client = useQueryClient();
  const { uploadFile } = useFileUpload();
  const draftRef = useRef<Draft | null>(null);
  const allowed = (import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED) && !!session && canWrite;

  const scope = JSON.stringify([session?.userId, session?.sessionId, target, allowed]);

  function getActiveUploadSignal() {
    const draft = draftRef.current;
    const current = client.getQueryData<AuthResult>(sessionQueryKey);

    if (
      allowed &&
      draft?.scope === scope &&
      current?.status === 'SIGNED_IN' &&
      current.session.userId === session?.userId &&
      current.session.sessionId === session.sessionId
    ) {
      return draft.signal;
    }

    return undefined;
  }

  function assertUploadActive(signal: AbortSignal) {
    signal.throwIfAborted();

    if (getActiveUploadSignal() !== signal) {
      throw new Error('사진을 업로드할 권한을 확인해 주세요.');
    }
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const active = draftRef.current;

      if (!active?.photos || active.scope !== scope) {
        throw new Error('사진 업로드를 사용할 수 없어요.');
      }
      const { photos, uploaded, signal } = active;
      assertUploadActive(signal);
      const inputs = photos.map(({ id, file }) => ({ id, file, spec: validatePhoto(file) }));

      for (const id of uploaded.keys()) {
        if (!photos.some((photo) => photo.id === id)) {
          uploaded.delete(id);
        }
      }

      for (const { id, file, spec } of inputs) {
        const saved = uploaded.get(id);

        if (saved?.file === file && saved.expiresAt > Date.now()) {
          continue;
        }
        uploaded.delete(id);

        try {
          const checksumSha256 = await calculateFileChecksum(file, signal);
          assertUploadActive(signal);
          const { data, response } = await reserve({ ...spec, checksumSha256 }, signal);
          assertUploadActive(signal);

          if (response.status !== reservationStatus) {
            throw new Error('사진 예약에 실패했어요.');
          }
          const { reference, expiresAt, destination } = parsePhotoReservation(data);
          await uploadFile(file, destination, signal);
          assertUploadActive(signal);
          uploaded.set(id, { file, reference, expiresAt });
        } catch (error) {
          assertUploadActive(signal);

          throw uploadError(error);
        }
      }

      if (inputs.some(({ id }) => (uploaded.get(id)?.expiresAt ?? 0) <= Date.now())) {
        throw new Error('사진 업로드 기한이 지났어요. 다시 시도해 주세요.');
      }
    },
  });

  const { reset } = mutation;
  useLayoutEffect(() => {
    const controller = new AbortController();
    const uploaded = new Map<string, Uploaded>();
    draftRef.current = { scope, signal: controller.signal, uploaded };

    return () => {
      controller.abort();
      uploaded.clear();
      draftRef.current = null;
      reset();
    };
  }, [scope, reset]);

  async function mutateAsync(photos: readonly Photo[]) {
    const active = draftRef.current;

    // 같은 렌더에서 연속 호출되어도 첫 요청의 파일을 덮어쓰지 않습니다.
    if (!active || active.scope !== scope || mutation.isPending || active.photos) {
      throw new Error('사진 업로드를 시작할 수 없어요.');
    }
    active.photos = photos;

    try {
      await mutation.mutateAsync();
      assertUploadActive(active.signal);

      return photos.map(({ id }) => {
        const saved = active.uploaded.get(id);

        if (!saved) {
          throw new Error('사진 업로드 결과를 확인할 수 없어요.');
        }

        return saved.reference;
      });
    } finally {
      delete active.photos;
    }
  }
  function clearUploaded() {
    draftRef.current?.uploaded.clear();
  }

  return {
    mutateAsync,
    clearUploaded,
    getActiveUploadSignal,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}
