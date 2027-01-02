/** 대표 사진 예약·전송·번개 생성을 하나의 제출로 처리하고 서버 조회만 갱신합니다. */
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  create,
  detailQueryKey,
  list6InfiniteQueryKey,
  participantsQueryKey,
  presign1,
  zErrorResponse,
  type CreateImpromptuRequest,
} from '@yapp-plus/api/generated';
import { nativeSessionQueryKey, useNativeAuthSession } from '@/features/auth';
import { createFlashScheduleDraftSchema, getFlashStartTime } from '@/features/flash-form';
import type { FlashCreateDraft } from '@/pages/flash-create';
import { useMoimPhotoUpload } from '@/features/moim-post-editor';

type Attempt = { draft: FlashCreateDraft; signal: AbortSignal };

class CreateFailure extends Error {
  constructor(
    message: string,
    readonly reason: 'retry' | 'photo' | 'forbidden' | 'unknown' = 'retry',
  ) {
    super(message);
  }
}

// 서버 응답 본문은 Mutation 오류에 남기지 않습니다.
function knownApiFailure(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return new ApiError(401, undefined);
    }

    if (error.status === 403) {
      return new CreateFailure('가입 승인 상태를 확인해 주세요.', 'forbidden');
    }
    const { data } = zErrorResponse.pick({ code: true }).safeParse(error.body);

    if (data?.code === 'INVALID_IMPROMPTU_PHOTO') {
      return new CreateFailure('대표 사진을 다시 업로드해 주세요.', 'photo');
    }

    if (error.status === 400 || error.status === 415) {
      return new CreateFailure('대표 사진과 입력 내용을 확인해 주세요.');
    }
  }

  return undefined;
}

function createBody({ basic, schedule }: FlashCreateDraft, thumbnailReference: string) {
  return {
    title: basic.title,
    body: basic.body,
    thumbnailReference,
    startsDate: schedule.startsDate,
    startsTime: getFlashStartTime(schedule),
    recruitmentDeadlineDate: schedule.recruitmentDeadlineDate,
    recruitmentDeadlineTime: schedule.recruitmentDeadlineTime,
    capacity: Number(schedule.capacity),
    openChatUrl: schedule.openChatUrl.trim() ? schedule.openChatUrl : null,
  } satisfies CreateImpromptuRequest;
}

/** 사진을 전송한 뒤 번개를 등록하고 생성 결과가 확인된 경우에만 상세를 엽니다. */
export function useCreateFlash(isActive: boolean, onCreated: (id: string) => void) {
  const { session, apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const upload = useMoimPhotoUpload({
    session,
    sessionQueryKey: nativeSessionQueryKey,
    canWrite: isActive,
    reservationStatus: 200,
    reserve: (body, signal) => presign1({ ...apiOptions, body, signal, throwOnError: true }),
  });
  const attemptRef = useRef<Attempt | null>(null);

  function refreshLists() {
    for (const filter of ['ALL', 'IMPROMPTU'] as const) {
      const queryKey = list6InfiniteQueryKey({ ...apiOptions, query: { filter } });
      void client.invalidateQueries({ queryKey, exact: true });
    }
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const active = attemptRef.current;

      if (!active || upload.getActiveUploadSignal() !== active.signal) {
        throw new CreateFailure('등록을 중단했어요.');
      }
      const { draft, signal } = active;
      const [reference] = await upload
        .mutateAsync([{ id: 'cover', file: draft.basic.photo.file }])
        .catch((error: unknown) => {
          throw (
            knownApiFailure(error) ??
            new CreateFailure('대표 사진을 업로드하지 못했어요. 다시 시도해 주세요.')
          );
        });

      if (!reference || upload.getActiveUploadSignal() !== signal) {
        throw new CreateFailure('등록을 중단했어요.');
      }

      // 업로드 중 마감 시각이 지나면 새 일정을 입력한 뒤 같은 사진으로 다시 제출할 수 있습니다.
      if (!createFlashScheduleDraftSchema().safeParse(draft.schedule).success) {
        throw new CreateFailure('모집 마감 일시를 다시 확인해 주세요.');
      }

      try {
        const body = createBody(draft, reference);
        const { data, response } = await create({
          ...apiOptions,
          body,
          signal,
          throwOnError: true,
        });

        if (response.status !== 201 || !data?.id || !Number.isSafeInteger(data.id) || data.id < 1) {
          throw new Error('생성된 번개를 확인할 수 없어요.');
        }

        return String(data.id);
      } catch (error) {
        throw (
          knownApiFailure(error) ??
          new CreateFailure(
            '번개 생성 결과를 확인하지 못했어요. 모임 목록을 확인해 주세요.',
            'unknown',
          )
        );
      }
    },
    onSettled: (impromptuId, error) => {
      const signal = attemptRef.current?.signal;
      attemptRef.current = null;

      if (!signal || upload.getActiveUploadSignal() !== signal) {
        return;
      }

      const reason = error instanceof CreateFailure ? error.reason : undefined;

      if (reason === 'photo') {
        upload.clearUploaded();
      }

      if (impromptuId || reason === 'unknown') {
        refreshLists();
      }

      if (!impromptuId) {
        return;
      }

      for (const queryKey of [
        detailQueryKey({ ...apiOptions, path: { impromptuId } }),
        participantsQueryKey({ ...apiOptions, path: { id: impromptuId } }),
      ]) {
        void client.invalidateQueries({ queryKey, exact: true });
      }
      onCreated(impromptuId);
    },
  });
  const error = mutation.error;
  const canSubmit =
    isActive &&
    !mutation.isSuccess &&
    !(error instanceof ApiError) &&
    !(error instanceof CreateFailure && ['forbidden', 'unknown'].includes(error.reason));

  function submit(draft: FlashCreateDraft) {
    const signal = upload.getActiveUploadSignal();

    if (!signal || attemptRef.current || mutation.isPending) {
      return;
    }
    attemptRef.current = { draft, signal };
    mutation.mutate();
  }

  return {
    pending: mutation.isPending,
    error: error instanceof ApiError ? '로그인 상태를 확인해 주세요.' : error?.message,
    onSubmit: canSubmit ? submit : undefined,
  };
}
