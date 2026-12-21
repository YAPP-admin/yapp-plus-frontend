/** 생성 API로 사진을 순서대로 업로드한 뒤 정산을 저장합니다. PUT에는 회원 인증을 전달하지 않습니다. */
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import {
  getSettlementSavedEvent,
  getSettlementSubmitErrorType,
  type SettlementAnalyticsOriginal,
} from './settlement-analytics';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calculateFileChecksum, useFileUpload } from '@/shared/lib/use-file-upload';
import { z } from 'zod';
import { ApiError } from '@yapp-plus/api';
import {
  create1Mutation,
  updateMutation,
  detailQueryKey,
  summaryQueryKey,
  recipientsInfiniteQueryKey,
  presign1Mutation,
  listQueryKey,
  list6InfiniteQueryKey,
  listInfiniteQueryKey,
  zSettlementPhotoUploadResponse,
  zSettlementDetailResponse,
  type CreateClientConfig,
  type SettlementWriteRequest,
} from '@yapp-plus/api/generated';
import type { SettlementProof } from './settlement-proofs';
import { isSettlementVotingOpen } from './settlement-voting-error';

const UPLOAD_DESTINATION = zSettlementPhotoUploadResponse.required().extend({
  imageId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  uploadUrl: z.url(),
});
const RECEIPT = zSettlementDetailResponse.pick({ settlementId: true }).extend({
  settlementId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

type UploadFailureType = 'checksum_failed' | 'presign_failed' | 'upload_failed';

class UploadStepError extends Error {
  constructor(readonly type: UploadFailureType) {
    super('증빙 업로드에 실패했어요.');
  }
}

async function runUploadStep<T>(type: UploadFailureType, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (isSettlementVotingOpen(error)) {
      throw error;
    }
    throw new UploadStepError(type);
  }
}

/** 실패 시 초안은 호출자가 유지합니다. 생성 응답이 불확실하면 중복 요청을 막고 상세 확인을 안내합니다. */
export function useSettlementSubmission(
  afterpartyId: number,
  apiOptions: ReturnType<CreateClientConfig>,
  editing?: {
    settlementId: number;
    expectedRevision: number;
    original?: SettlementAnalyticsOriginal;
  },
) {
  const queryClient = useQueryClient();
  const { uploadFile } = useFileUpload();
  const controllerRef = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    return () => controller.abort();
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const presign = useMutation({
    ...presign1Mutation(apiOptions),
    networkMode: 'always',
  });
  const create = useMutation({
    ...create1Mutation(apiOptions),
    networkMode: 'always',
  });

  const update = useMutation({ ...updateMutation(apiOptions), networkMode: 'always' });

  async function submit(
    body: Omit<SettlementWriteRequest, 'imageIds' | 'recipientIds' | 'recipientUserIds'> & {
      recipientUserIds: number[];
    },
    proofs: SettlementProof[],
    retainedImageIds: number[] = [],
  ) {
    const signal = controllerRef.current?.signal;
    if (!signal || signal.aborted) {
      return false;
    }
    setError(null);
    const imageIds: number[] = [...retainedImageIds];
    const properties = { dining_id: String(afterpartyId), is_edit: !!editing };
    try {
      for (const { file } of proofs) {
        const checksumSha256 = await runUploadStep('checksum_failed', () =>
          calculateFileChecksum(file, signal),
        );
        const destination = await runUploadStep('presign_failed', async () =>
          UPLOAD_DESTINATION.parse(
            await presign.mutateAsync({
              signal,
              path: { afterpartyId },
              body: {
                filename: file.name,
                contentType: file.type,
                sizeBytes: file.size,
                checksumSha256,
                ...(editing ? { settlementId: editing.settlementId } : {}),
              },
            }),
          ),
        );
        await runUploadStep('upload_failed', () => uploadFile(file, destination, signal));
        imageIds.push(destination.imageId);
      }
    } catch (cause) {
      if (signal.aborted) {
        return false;
      }
      if (!editing && isSettlementVotingOpen(cause)) {
        setError('투표가 마감된 후 정산할 수 있어요.');
        return false;
      }
      captureAnalyticsEvent(queryClient, {
        name: 'settlement_proof_upload_failed',
        properties: {
          ...properties,
          photo_count: proofs.length,
          error_type: cause instanceof UploadStepError ? cause.type : 'unknown',
        },
      });
      setError('사진을 업로드하지 못했어요. 선택한 사진을 유지했으니 다시 시도해 주세요.');
      return false;
    } finally {
      presign.reset();
    }

    try {
      signal.throwIfAborted();
      const receipt = RECEIPT.parse(
        editing
          ? await update.mutateAsync({
              signal,
              path: { afterpartyId, settlementId: editing.settlementId },
              body: { ...body, imageIds, expectedRevision: editing.expectedRevision },
            })
          : await create.mutateAsync({
              signal,
              path: { afterpartyId },
              body: { ...body, imageIds },
            }),
      );
      signal.throwIfAborted();
      captureAnalyticsEvent(
        queryClient,
        getSettlementSavedEvent(
          afterpartyId,
          receipt.settlementId,
          { ...body, imageIds },
          !!editing,
          editing?.original,
        ),
      );
    } catch (cause) {
      if (signal.aborted) {
        return false;
      }
      captureAnalyticsEvent(queryClient, {
        name: 'settlement_submit_failed',
        properties: { ...properties, error_type: getSettlementSubmitErrorType(cause) },
      });
      // 서버가 명시적으로 거절한 요청만 재시도합니다. 통신 실패는 생성 여부를 알 수 없습니다.
      if (!editing && isSettlementVotingOpen(cause)) {
        setError('투표가 마감된 후 정산할 수 있어요.');
      } else if (editing && cause instanceof ApiError && cause.status === 409) {
        setUncertain(true);
        setError('정산 정보나 송금 상태가 변경됐어요. 현황으로 돌아가 다시 수정해 주세요.');
        void queryClient.invalidateQueries({
          queryKey: detailQueryKey({
            ...apiOptions,
            path: { afterpartyId, settlementId: editing.settlementId },
          }),
        });
      } else if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
        setError(
          editing
            ? '정산을 수정하지 못했어요. 입력 내용을 확인한 뒤 다시 시도해 주세요.'
            : '정산을 등록하지 못했어요. 입력 내용을 확인한 뒤 다시 시도해 주세요.',
        );
      } else {
        setUncertain(true);
        setError(
          editing
            ? '수정 여부를 확인하지 못했어요. 현황으로 돌아가 확인해 주세요.'
            : '등록 여부를 확인하지 못했어요. 중복 요청하지 말고 회식 상세를 확인해 주세요.',
        );
      }
      return false;
    } finally {
      create.reset();
      update.reset();
    }
    // 저장 성공 후 재조회 실패를 저장 실패로 바꾸지 않습니다. 상세 진입 때 새로 조회합니다.
    const options = { ...apiOptions, path: { afterpartyId } };
    const detailOptions = editing
      ? { ...apiOptions, path: { afterpartyId, settlementId: editing.settlementId } }
      : null;
    const keys = [
      list6InfiniteQueryKey(apiOptions),
      listQueryKey(options),
      listInfiniteQueryKey(options),
      ...(detailOptions
        ? [
            detailQueryKey(detailOptions),
            summaryQueryKey(detailOptions),
            recipientsInfiniteQueryKey({ ...detailOptions, query: { paymentStatus: 'PAID' } }),
            recipientsInfiniteQueryKey({ ...detailOptions, query: { paymentStatus: 'UNPAID' } }),
          ]
        : []),
    ];
    keys.forEach((queryKey) => {
      void queryClient.invalidateQueries({ queryKey });
    });
    return !signal.aborted;
  }
  return { submit, error, uncertain };
}
