/** 대표 이미지를 올린 뒤 소모임을 만들고 목록을 갱신합니다. */
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { create8Mutation, presignThumbnailMutation } from '@yapp-plus/api/generated';
import { uploadImage } from '~/shared/lib/upload-image';
import type { GatheringFormOutput } from './gathering-form';

/** 개설 기수를 모르는 소모임은 모든 기수에 표시되므로 기수·탭·검색어와 관계없이 목록을 갱신합니다. */
const GATHERING_LISTS_KEY = [{ _id: 'list3' }];

export function useCreateGathering() {
  const client = useQueryClient();
  const presign = useMutation(presignThumbnailMutation());
  const create = useMutation({
    ...create8Mutation(),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: GATHERING_LISTS_KEY });
    },
  });

  // 이미지를 올린 뒤 저장만 실패했으면 다시 저장할 때 같은 이미지를 또 올리지 않습니다.
  const uploadedRef = useRef<{ file: File; imageKey: string }>(undefined);

  return async ({ image: [file], leader: [leader], ...values }: GatheringFormOutput) => {
    if (uploadedRef.current?.file !== file) {
      const imageKey = await uploadImage(file, (metadata) =>
        presign.mutateAsync({
          body: {
            ...metadata,
            contentType: file.type === 'image/png' ? 'image/png' : 'image/jpeg',
          },
        }),
      );
      uploadedRef.current = { file, imageKey };
    }

    await create.mutateAsync({
      body: {
        title: values.title,
        description: values.description || null,
        openChatUrl: values.openChatUrl || null,
        thumbnailReference: uploadedRef.current.imageKey,
        startDate: values.startDate,
        endDate: values.endDate,
        leaderUserId: leader.id,
        memberUserIds: values.members.map(({ id }) => id),
        participationTarget: {
          generationIds: values.generationIds.map(Number),
          memberCategories: values.memberCategories,
        },
      },
    });
  };
}

/** 저장 실패를 관리자가 다음에 할 일로 바꿉니다. */
export function getCreateErrorMessage(error: unknown) {
  const status = error instanceof ApiError ? error.status : undefined;

  if (status === 400) {
    return '입력한 내용으로 만들 수 없어요. 활동 기간과 참여 대상을 확인해 주세요.';
  }

  if (status === 401) {
    return '로그인이 만료되었어요. 다시 로그인해 주세요.';
  }

  if (status === 422) {
    return '참여할 수 없는 회원이 있어요. 모임장과 멤버를 확인해 주세요.';
  }

  return '저장하지 못했어요. 목록에 이미 만들어졌는지 확인한 뒤 다시 시도해 주세요.';
}
