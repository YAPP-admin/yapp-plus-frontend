/** 정산 카드의 복사·되돌리기 클릭과 송금 표시 성공을 실제 동작 시점에 기록합니다. */
import { useQueryClient } from '@tanstack/react-query';
import type { SettlementPaymentRequest } from '@yapp-plus/api/generated';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import {
  createSettlementAccountCopiedEvent,
  createSettlementMarkedPaidEvent,
  createSettlementPaidRevertedEvent,
} from './settlement-payment-analytics';
import { useCopySettlementAccount } from './use-copy-settlement-account';
import { useSettlementPayment, type PayableSettlement } from './use-settlement-send';

type PaymentStatus = SettlementPaymentRequest['paymentStatus'];

/** 카드가 유지된 동안에만 호출별 성공 기록과 화면의 완료 안내를 실행합니다. */
export function useSettlementActions(
  diningId: number,
  {
    settlementId,
    accountNumber,
    createdAt,
  }: Pick<PayableSettlement, 'settlementId' | 'accountNumber' | 'createdAt'>,
  onPaymentSuccess: (status: PaymentStatus) => void,
) {
  const client = useQueryClient();
  const copy = useCopySettlementAccount(accountNumber);
  const payment = useSettlementPayment(diningId, settlementId);

  function copyAccount() {
    captureAnalyticsEvent(client, createSettlementAccountCopiedEvent(settlementId));
    copy.mutate();
  }

  function changeStatus(paymentStatus: PaymentStatus) {
    payment.mutate(
      { path: { afterpartyId: diningId, settlementId }, body: { paymentStatus } },
      {
        onSuccess: () => {
          if (paymentStatus === 'PAID') {
            captureAnalyticsEvent(
              client,
              createSettlementMarkedPaidEvent(settlementId, createdAt, Date.now()),
            );
          }
          onPaymentSuccess(paymentStatus);
        },
      },
    );
  }

  function confirmRevert() {
    captureAnalyticsEvent(client, createSettlementPaidRevertedEvent(settlementId));
    changeStatus('UNPAID');
  }

  return {
    copyAccount,
    markPaid: () => changeStatus('PAID'),
    confirmRevert,
    isCopyPending: copy.isPending,
    isPaymentPending: payment.isPending,
    isPaymentError: payment.isError,
  };
}
