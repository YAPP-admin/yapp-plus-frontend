/** 한 정산의 계좌 복사·증빙 열람·송금 표시와 되돌리기 확인을 제공합니다. */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import {
  AlertDialog,
  ResponsivePair,
  Box,
  HStack,
  VStack,
  DialogRoot,
  DialogTrigger,
  DialogPositioner,
  DialogBackdrop,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogAction,
  Portal,
} from '@seed-design/react';
import { ActionButton, Badge, Text, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { useCopySettlementAccount } from '../model/use-copy-settlement-account';
import { BANKS } from './settlement-bank-sheet';
import { useSettlementPayment, type useSettlementSend } from '../model/use-settlement-send';
import * as styles from './settlement-send-page.css';

type PayableSettlement = ReturnType<typeof useSettlementSend>['payableSettlements'][number];
/** 상태는 서버 조회값을 따르며 송금 버튼은 실제 은행 이체가 아닌 표시만 변경합니다. */
export function SettlementSendCard({
  settlement,
  diningId,
}: {
  settlement: PayableSettlement;
  diningId: number;
}) {
  const queryClient = useQueryClient();
  const payment = useSettlementPayment(diningId, settlement.settlementId);
  const snackbar = useSnackbarAdapter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const notify = (message: string) =>
    snackbar.create({ render: () => <Snackbar message={message} /> });
  const copy = useCopySettlementAccount(settlement.accountNumber);
  const paid = settlement.paymentStatus === 'PAID';
  function recordSettlementAction(
    name: 'settlement_marked_paid' | 'settlement_paid_reverted' | 'settlement_account_copied',
  ) {
    captureAnalyticsEvent(queryClient, {
      name,
      properties: {
        settlement_id: String(settlement.settlementId),
        ...(name === 'settlement_marked_paid' && getSettlementAgeProperties(settlement.createdAt)),
      },
    });
  }
  function copyAccount() {
    recordSettlementAction('settlement_account_copied');
    copy.mutate();
  }
  function changeStatus(paymentStatus: 'PAID' | 'UNPAID') {
    if (paymentStatus === 'UNPAID') {
      recordSettlementAction('settlement_paid_reverted');
    }
    payment.mutate(
      {
        path: { afterpartyId: diningId, settlementId: settlement.settlementId },
        body: { paymentStatus },
      },
      {
        onSuccess: () => {
          if (paymentStatus === 'PAID') {
            recordSettlementAction('settlement_marked_paid');
          }
          setConfirmOpen(false);
          notify(paymentStatus === 'PAID' ? '송금 완료로 표시했어요' : '미송금 상태로 되돌렸어요');
        },
      },
    );
  }
  const firstPhoto = settlement.photos[0];
  return (
    <VStack as="section" className={styles.section} aria-label={`${settlement.creatorName}님 정산`}>
      <HStack className={styles.row}>
        <Box className={styles.text}>
          <HStack className={styles.title}>
            <Text as="h2" textStyle="t5Bold">
              {settlement.creatorName}님 정산
            </Text>
            <Badge tone={paid ? 'positive' : 'critical'} variant="weak">
              {paid ? '송금 완료' : '미송금'}
            </Badge>
          </HStack>
          <Text as="p" textStyle="t7Bold">
            {settlement.myAmount.toLocaleString('ko-KR')}원
          </Text>
        </Box>
        {firstPhoto && (
          <DialogRoot>
            <DialogTrigger asChild>
              <ActionButton
                variant="ghost"
                size="small"
                type="button"
                className={styles.thumbnail}
                aria-label={`증빙 사진 ${settlement.photos.length}장 보기`}
              >
                {firstPhoto.readUrl && (
                  <img className={styles.image} src={firstPhoto.readUrl} alt="증빙 사진" />
                )}
                {settlement.photos.length > 1 && (
                  <Text as="span" textStyle="t2Regular" className={styles.count}>
                    +{settlement.photos.length - 1}
                  </Text>
                )}
              </ActionButton>
            </DialogTrigger>
            <Portal>
              <DialogPositioner className={styles.dialog}>
                <DialogBackdrop />
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>증빙 사진</DialogTitle>
                  </DialogHeader>
                  <VStack className={styles.gallery}>
                    {settlement.photos.map((photo, index) =>
                      photo.readUrl ? (
                        <img
                          key={photo.imageId ?? index}
                          className={styles.proof}
                          src={photo.readUrl}
                          alt={`증빙 사진 ${index + 1}`}
                        />
                      ) : (
                        <Text as="p" key={photo.imageId ?? index}>
                          증빙 사진 {index + 1}을 볼 수 없어요.
                        </Text>
                      ),
                    )}
                  </VStack>
                  <DialogFooter>
                    <DialogAction asChild>
                      <ActionButton variant="neutralWeak">닫기</ActionButton>
                    </DialogAction>
                  </DialogFooter>
                </DialogContent>
              </DialogPositioner>
            </Portal>
          </DialogRoot>
        )}
      </HStack>
      {paid ? (
        <HStack className={styles.row}>
          <Text color="fg.neutralSubtle" textStyle="t4Regular">
            송금했어요
          </Text>
          <AlertDialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialog.Trigger asChild>
              <ActionButton size="small" variant="neutralOutline" disabled={payment.isPending}>
                되돌리기
              </ActionButton>
            </AlertDialog.Trigger>
            <Portal>
              <AlertDialog.Positioner className={styles.dialog}>
                <AlertDialog.Backdrop />
                <AlertDialog.Content>
                  <AlertDialog.Header>
                    <AlertDialog.Title>송금 완료를 되돌릴까요?</AlertDialog.Title>
                    <AlertDialog.Description>다시 미송금 상태로 바뀌어요.</AlertDialog.Description>
                  </AlertDialog.Header>
                  <AlertDialog.Footer>
                    <ResponsivePair gap="x2">
                      <AlertDialog.Action asChild>
                        <ActionButton
                          type="button"
                          size="medium"
                          variant="neutralWeak"
                          disabled={payment.isPending}
                        >
                          취소
                        </ActionButton>
                      </AlertDialog.Action>
                      <ActionButton
                        type="button"
                        size="medium"
                        variant="neutralSolid"
                        disabled={payment.isPending}
                        loading={payment.isPending}
                        onClick={() => changeStatus('UNPAID')}
                      >
                        되돌리기
                      </ActionButton>
                    </ResponsivePair>
                  </AlertDialog.Footer>
                  {payment.isError && (
                    <Text as="p" role="alert">
                      변경하지 못했어요. 다시 시도해 주세요.
                    </Text>
                  )}
                </AlertDialog.Content>
              </AlertDialog.Positioner>
            </Portal>
          </AlertDialog.Root>
        </HStack>
      ) : (
        <>
          <HStack className={styles.account}>
            <Box className={styles.text}>
              <Text as="p" textStyle="t4Bold">
                {BANKS.find(({ code }) => code === settlement.bank)?.label}{' '}
                {settlement.accountNumber}
              </Text>
              <Text as="p" textStyle="t3Regular" color="fg.neutralMuted">
                예금주 {settlement.accountHolder}
              </Text>
            </Box>
            <ActionButton
              size="small"
              variant="neutralOutline"
              type="button"
              loading={copy.isPending}
              disabled={copy.isPending}
              onClick={copyAccount}
            >
              복사
            </ActionButton>
          </HStack>
          <ActionButton
            variant="brandSolid"
            loading={payment.isPending}
            onClick={() => changeStatus('PAID')}
          >
            송금했어요
          </ActionButton>
          {payment.isError && (
            <Text as="p" role="alert">
              변경하지 못했어요. 상태를 확인한 후 다시 시도해 주세요.
            </Text>
          )}
        </>
      )}
    </VStack>
  );
}

/** 서버 생성 시각이 있을 때만 완료 행동까지의 시간 차이를 계산한다. */
function getSettlementAgeProperties(createdAt: string | undefined) {
  const createdAtTimestamp = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isFinite(createdAtTimestamp)
    ? { hours_since_created: (Date.now() - createdAtTimestamp) / 3_600_000 }
    : {};
}
