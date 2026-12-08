/** 정산 저장 이벤트의 허용 속성을 구성한다. 계좌·명단·사진 원문은 비교에만 사용한다. */
import type { SettlementWriteRequest } from '@yapp-plus/api/generated';
import { calculateSettlementShare } from '@/features/settlement';
import type { AnalyticsEvent } from '@/shared/lib/analytics/capture';

/** 편집 시작 시 고정한 전송 계약이다. imageIds는 기존 증빙의 ID 목록이다. */
export type SettlementAnalyticsOriginal = SettlementWriteRequest;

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
): AnalyticsEvent {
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
