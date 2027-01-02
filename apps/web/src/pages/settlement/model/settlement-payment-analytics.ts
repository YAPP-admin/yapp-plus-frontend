/** 정산 조회와 송금 행동에서 허용된 집계와 식별자만 이벤트 속성으로 변환합니다. */
import type { SettlementSummaryResponse } from '@yapp-plus/api/generated';

type SettlementListViewedEvent = {
  name: 'settlement_list_viewed';
  properties:
    | { pending_count: number; pending_amount: number }
    | { pending_count?: never; pending_amount?: never };
};
type SettlementStatusViewedEvent = {
  name: 'settlement_status_viewed';
  properties: { settlement_id: string; paid_ratio?: number };
};
type SettlementAccountCopiedEvent = {
  name: 'settlement_account_copied';
  properties: { settlement_id: string };
};
type SettlementMarkedPaidEvent = {
  name: 'settlement_marked_paid';
  properties: { settlement_id: string; hours_since_created?: number };
};
type SettlementPaidRevertedEvent = {
  name: 'settlement_paid_reverted';
  properties: { settlement_id: string };
};

/** 전체 페이지를 확인하지 못한 경우 null을 받아 부분 집계를 생략합니다. */
export function createSettlementListViewedEvent(
  total: { pendingCount: number; pendingAmount: number } | null,
): SettlementListViewedEvent {
  return {
    name: 'settlement_list_viewed',
    properties: total
      ? { pending_count: total.pendingCount, pending_amount: total.pendingAmount }
      : {},
  };
}

/** 필터와 무관한 서버 요약으로 계산하며 송금 대상자가 없으면 비율을 생략합니다. */
export function createSettlementStatusViewedEvent(
  settlementId: number,
  { paidCount, debtorCount }: Pick<SettlementSummaryResponse, 'paidCount' | 'debtorCount'>,
): SettlementStatusViewedEvent {
  return {
    name: 'settlement_status_viewed',
    properties: {
      settlement_id: String(settlementId),
      ...(debtorCount > 0 && { paid_ratio: paidCount / debtorCount }),
    },
  };
}

/** 복사 성공 여부와 관계없이 클릭한 정산의 ID만 기록합니다. */
export function createSettlementAccountCopiedEvent(
  settlementId: number,
): SettlementAccountCopiedEvent {
  return { name: 'settlement_account_copied', properties: { settlement_id: String(settlementId) } };
}

/** 서버 생성 시각이 유효할 때만 송금 완료 응답까지의 경과 시간을 시간 단위로 전달합니다. */
export function createSettlementMarkedPaidEvent(
  settlementId: number,
  createdAt: string | undefined,
  now: number,
): SettlementMarkedPaidEvent {
  const created = createdAt ? Date.parse(createdAt) : NaN;

  return {
    name: 'settlement_marked_paid',
    properties: {
      settlement_id: String(settlementId),
      ...(Number.isFinite(created) && { hours_since_created: (now - created) / 3_600_000 }),
    },
  };
}

/** 되돌리기 최종 확인 시 원래 송금 시각을 추정하지 않습니다. */
export function createSettlementPaidRevertedEvent(
  settlementId: number,
): SettlementPaidRevertedEvent {
  return { name: 'settlement_paid_reverted', properties: { settlement_id: String(settlementId) } };
}
