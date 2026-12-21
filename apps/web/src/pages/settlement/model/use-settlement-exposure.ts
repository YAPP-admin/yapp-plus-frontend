/** 정산 조회 준비 여부를 판단하고 활성·전면 구간의 관리는 공통 노출 훅에 맡깁니다. */
import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import {
  createSettlementListViewedEvent,
  createSettlementStatusViewedEvent,
} from './settlement-payment-analytics';
import type { useSettlementSend } from './use-settlement-send';
import type { useSettlementStatus } from './use-settlement-status';

/** 송금 대상 상세까지 조회한 뒤 전체 페이지가 준비된 경우에만 집계를 보냅니다. */
export function useSettlementListExposure({
  settlementListQuery,
  hasSettlementDetailError,
  paymentSummary,
}: ReturnType<typeof useSettlementSend>) {
  useScreenExposure(
    settlementListQuery.isError || hasSettlementDetailError
      ? null
      : () =>
          createSettlementListViewedEvent(settlementListQuery.hasNextPage ? null : paymentSummary),
    { preserveOnNotReady: true },
  );
}

/** 명단 필터와 페이지 조회는 현황의 준비 여부에 영향을 주지 않습니다. */
export function useSettlementStatusExposure(
  settlementId: number,
  { summaryQuery, diningQuery, detailQuery }: ReturnType<typeof useSettlementStatus>,
) {
  useScreenExposure(
    summaryQuery.isError || diningQuery.isError || detailQuery.isError
      ? null
      : () => createSettlementStatusViewedEvent(settlementId, summaryQuery.data),
    { preserveOnNotReady: true },
  );
}
