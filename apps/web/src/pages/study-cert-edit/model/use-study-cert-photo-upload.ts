/** 인증 수정 초안의 새 사진만 순차 전송합니다. 기존 사진과의 병합 및 글 저장은 호출 화면이 담당합니다. */
import { useLayoutEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { reservePhoto, type GatheringActivityPostDetailResponse } from '@yapp-plus/api/generated';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { nativeSessionQueryKey, useNativeAuthSession } from '@/features/auth';
import type { MoimPostPhoto } from '@/features/moim-post-editor';
import { calculateFileChecksum, useFileUpload } from '@/shared/lib/use-file-upload';
import { isUploadOrigin, uploadDestination, validatePhoto } from './photo-reservation';

type Target = {
  gatheringId: string;
  post: Pick<GatheringActivityPostDetailResponse, 'id' | 'authorId'>;
  /** 같은 모임의 활동 첫 페이지에서 확인한 현재 참여 및 활동 가능 여부입니다. */
  canWrite: boolean;
  /** 개발 저장소의 CORS와 서명 PUT을 확인한 뒤에만 지정합니다. */
  uploadOrigin: string | undefined;
};
type Uploaded = { file: File; reference: string; expiresAt: number };
type Draft = {
  scope: string;
  signal: AbortSignal;
  uploaded: Map<string, Uploaded>;
  photos?: readonly MoimPostPhoto[];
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

/** 새 파일의 선택 순서로 참조를 반환합니다. 같은 편집 세션에서 재시도할 때 유효한 성공분만 재사용합니다. */
export function useStudyCertPhotoUpload({ gatheringId, post, canWrite, uploadOrigin }: Target) {
  const { phase, session, apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const { uploadFile } = useFileUpload();
  const draft = useRef<Draft | null>(null);
  const postId = String(post.id);
  const allowed =
    (import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED) &&
    phase === 'SIGNED_IN' &&
    !!session &&
    session.userId === post.authorId &&
    canWrite &&
    /^[1-9]\d*$/.test(gatheringId) &&
    Number.isSafeInteger(post.id) &&
    post.id > 0;

  const scope = JSON.stringify([
    session?.userId,
    session?.sessionId,
    gatheringId,
    postId,
    allowed,
    uploadOrigin,
  ]);

  function checkSession(signal: AbortSignal) {
    signal.throwIfAborted();
    const current = client.getQueryData<AuthResult>(nativeSessionQueryKey);
    if (
      !allowed ||
      current?.status !== 'SIGNED_IN' ||
      current.session.userId !== session?.userId ||
      current.session.sessionId !== session.sessionId
    ) {
      throw new Error('인증 글을 수정할 권한을 확인해 주세요.');
    }
  }

  const mutation = useMutation({
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    mutationFn: async () => {
      const active = draft.current;
      if (!active?.photos || active.scope !== scope || !isUploadOrigin(uploadOrigin)) {
        throw new Error('사진 업로드를 사용할 수 없어요.');
      }
      const { photos, uploaded, signal } = active;
      checkSession(signal);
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
          checkSession(signal);
          const body = { ...spec, checksumSha256 };
          const { data, response } = await reservePhoto({
            ...apiOptions,
            path: { gatheringId, postId },
            body,
            signal,
            throwOnError: true,
          });
          checkSession(signal);
          if (response.status !== 201) {
            throw new Error('사진 예약에 실패했어요.');
          }
          await uploadFile(file, uploadDestination(uploadOrigin, data), signal);
          checkSession(signal);
          uploaded.set(id, {
            file,
            reference: data.reference,
            expiresAt: Date.parse(data.reservationExpiresAt),
          });
        } catch (error) {
          checkSession(signal);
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
    draft.current = { scope, signal: controller.signal, uploaded };
    return () => {
      controller.abort();
      uploaded.clear();
      draft.current = null;
      reset();
    };
  }, [scope, reset]);

  async function mutateAsync(photos: readonly MoimPostPhoto[]) {
    const active = draft.current;
    // 같은 렌더에서 연속 호출되어도 첫 요청의 파일을 덮어쓰지 않습니다.
    if (!active || active.scope !== scope || mutation.isPending || active.photos) {
      throw new Error('사진 업로드를 시작할 수 없어요.');
    }
    active.photos = photos;
    try {
      await mutation.mutateAsync();
      checkSession(active.signal);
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
    draft.current?.uploaded.clear();
  }
  return { mutateAsync, clearUploaded, isPending: mutation.isPending, error: mutation.error };
}
