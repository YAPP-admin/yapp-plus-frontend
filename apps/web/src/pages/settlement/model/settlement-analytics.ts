/** 정산 작성과 저장 이벤트의 허용 속성을 구성합니다. 계좌·명단·사진 원문은 비교에만 사용합니다. */
import { ApiError } from '@yapp-plus/api';
import type { SettlementWriteRequest } from '@yapp-plus/api/generated';
import { ZodError } from 'zod';
import { calculateSettlementShare } from '@/features/settlement';

/** 초안에서 사용자가 실제로 도달할 수 있는 작성 단계입니다. */
export type SettlementStep = 'roster' | 'amount';

/** 증빙 처리 중 실패를 확인한 작업입니다. */
export type UploadFailureType = 'checksum_failed' | 'presign_failed' | 'upload_failed';
type SubmitFailureType =
  | 'invalid_response'
  | 'conflict'
  | 'client_error'
  | 'server_error'
  | 'unknown';

type DraftProperties = { dining_id: string; is_edit: boolean };
type SettlementStartedEvent =
  | { name: 'settlement_create_started'; properties: { dining_id: string } }
  | { name: 'settlement_edit_started'; properties: { dining_id: string; settlement_id: string } };
type SettlementRosterConfirmedEvent = {
  name: 'settlement_roster_confirmed';
  properties: DraftProperties & { participant_count: number };
};
type SettlementAbandonedEvent = {
  name: 'settlement_create_abandoned';
  properties: DraftProperties & { step: SettlementStep };
};
type SettlementProofUploadFailedEvent = {
  name: 'settlement_proof_upload_failed';
  properties: DraftProperties & { photo_count: number; error_type: UploadFailureType | 'unknown' };
};
type SettlementSubmitFailedEvent = {
  name: 'settlement_submit_failed';
  properties: DraftProperties & { error_type: SubmitFailureType };
};
type SettlementCreatedEvent = {
  name: 'settlement_created';
  properties: {
    settlement_id: string;
    dining_id: string;
    participant_count: number;
    per_person_amount: number;
    is_amount_edited: boolean;
    proof_photo_count: number;
  };
};
type SettlementEditedEvent = {
  name: 'settlement_edited';
  properties: { settlement_id: string; edited_fields?: string };
};

/** 편집 시작 시 고정한 전송 계약이다. imageIds는 기존 증빙의 ID 목록이다. */
export type SettlementAnalyticsOriginal = SettlementWriteRequest;

/** 수정 초안에만 검증한 정산 ID를 포함합니다. */
export function createSettlementStartedEvent(
  draft:
    | { diningId: number; isEdit: false }
    | { diningId: number; isEdit: true; settlementId: number },
): SettlementStartedEvent {
  const diningId = String(draft.diningId);

  return draft.isEdit
    ? {
        name: 'settlement_edit_started',
        properties: { dining_id: diningId, settlement_id: String(draft.settlementId) },
      }
    : { name: 'settlement_create_started', properties: { dining_id: diningId } };
}

function draftProperties(diningId: number, isEdit: boolean): DraftProperties {
  return { dining_id: String(diningId), is_edit: isEdit };
}

/** 검증한 송금 대상 수에 정산자 한 명을 더합니다. */
export function createSettlementRosterConfirmedEvent(
  diningId: number,
  isEdit: boolean,
  recipientCount: number,
): SettlementRosterConfirmedEvent {
  return {
    name: 'settlement_roster_confirmed',
    properties: { ...draftProperties(diningId, isEdit), participant_count: recipientCount + 1 },
  };
}

/** 미저장 초안에서 가장 멀리 도달한 단계를 기록합니다. */
export function createSettlementAbandonedEvent(
  diningId: number,
  isEdit: boolean,
  step: SettlementStep,
): SettlementAbandonedEvent {
  return {
    name: 'settlement_create_abandoned',
    properties: { ...draftProperties(diningId, isEdit), step },
  };
}

/** 기존 증빙을 제외한 새 사진 수와 실패 단계만 받습니다. */
export function createSettlementProofUploadFailedEvent(
  diningId: number,
  isEdit: boolean,
  photoCount: number,
  errorType: UploadFailureType | 'unknown',
): SettlementProofUploadFailedEvent {
  return {
    name: 'settlement_proof_upload_failed',
    properties: {
      ...draftProperties(diningId, isEdit),
      photo_count: photoCount,
      error_type: errorType,
    },
  };
}

/** 서버 본문과 오류 메시지 없이 확인 가능한 저장 실패 유형만 반환한다. */
function getSettlementSubmitErrorType(error: unknown): SubmitFailureType {
  if (error instanceof ZodError || error instanceof SyntaxError) {
    return 'invalid_response';
  }

  if (error instanceof ApiError) {
    if (error.status === 409) {
      return 'conflict';
    }

    if (error.status >= 400 && error.status < 500) {
      return 'client_error';
    }

    if (error.status >= 500 && error.status < 600) {
      return 'server_error';
    }
  }

  return 'unknown';
}

/** 응답 검증 실패와 서버 거절을 구분하고 오류 원문은 제외합니다. */
export function createSettlementSubmitFailedEvent(
  diningId: number,
  isEdit: boolean,
  error: unknown,
): SettlementSubmitFailedEvent {
  return {
    name: 'settlement_submit_failed',
    properties: {
      ...draftProperties(diningId, isEdit),
      error_type: getSettlementSubmitErrorType(error),
    },
  };
}

/** 배열 순서는 저장 내용의 변경으로 보지 않는다. */
function sameIds(left: number[], right: number[]) {
  return left.length === right.length && left.every((id) => right.includes(id));
}

/** 성공 응답의 ID와 제출 내용을 사용하며 수정 원문 대신 고정 필드명만 반환한다. */
export function getSettlementSavedEvent(
  diningId: number,
  settlementId: number,
  submitted: SettlementWriteRequest,
  isEditing: boolean,
  original?: SettlementAnalyticsOriginal,
): SettlementCreatedEvent | SettlementEditedEvent {
  if (isEditing) {
    const editedFields = original
      ? [
          ...(
            ['bank', 'accountNumber', 'accountHolder', 'totalAmount', 'perPersonAmount'] as const
          ).filter((field) => original[field] !== submitted[field]),
          ...(sameIds(original.recipientUserIds ?? [], submitted.recipientUserIds ?? [])
            ? []
            : ['recipientUserIds']),
          ...(sameIds(original.imageIds, submitted.imageIds) ? [] : ['imageIds']),
        ]
      : undefined;

    return {
      name: 'settlement_edited',
      properties: {
        settlement_id: String(settlementId),
        ...(editedFields && { edited_fields: editedFields.join(',') }),
      },
    };
  }
  const participantCount = (submitted.recipientUserIds ?? []).length + 1;

  return {
    name: 'settlement_created',
    properties: {
      settlement_id: String(settlementId),
      dining_id: String(diningId),
      participant_count: participantCount,
      per_person_amount: submitted.perPersonAmount,
      is_amount_edited:
        submitted.perPersonAmount !==
        calculateSettlementShare(submitted.totalAmount, participantCount).chargeAmount,
      proof_photo_count: submitted.imageIds.length,
    },
  };
}
