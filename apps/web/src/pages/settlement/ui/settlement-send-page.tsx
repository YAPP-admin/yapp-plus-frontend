import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { HStack, VStack, Box, Grid } from '@seed-design/react';
import type { FallbackProps } from 'react-error-boundary';
/** 회식 한 건의 송금 대상과 잔액을 조회합니다. 통합 목록 조회와 완료 날짜 복원은 별도 계약입니다. */
import { Suspense } from 'react';
import { ActionButton, Text } from '@yapp-plus/ui';
import { BackButton } from '@/app/navigation/back-button';
import { useNativeAuthSession } from '@/features/auth';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { useSettlementSend } from '../model/use-settlement-send';
import { SettlementSendSkeleton } from './settlement-send-skeleton';
import { SettlementSendCard } from './settlement-send-card';
import { header } from './settlement-roster.css';
import * as styles from './settlement-send-page.css';

/** URL의 회식 ID와 로그인 상태를 검증한 후 조회합니다. 직접 진입의 부모는 보낼 돈 목록입니다. */
export function SettlementSendPage({ diningId }: { diningId: string }) {
  const { phase } = useNativeAuthSession();
  const validId =
    /^\d+$/.test(diningId) && Number.isSafeInteger(Number(diningId)) && Number(diningId) > 0;
  const canQuery =
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');
  return (
    <Box as="main" className={styles.page}>
      <Grid as="header" className={header}>
        <BackButton
          fallbackActivityName="SettlementList"
          fallbackActivityParams={{ tab: 'send' }}
          iconOnly
        />
        <Text as="h1" textStyle="t6Bold">
          뒤풀이 정산
        </Text>
      </Grid>
      {!validId && <Text as="p">뒤풀이를 찾을 수 없어요.</Text>}
      {validId && !canQuery && <Text as="p">YAPP+ 앱에 로그인한 후 정산을 확인할 수 있어요.</Text>}
      {validId && canQuery && (
        <LocalErrorBoundary key={diningId} fallbackRender={renderSettlementSendError}>
          <Suspense fallback={<SettlementSendSkeleton />}>
            <SettlementSendContent diningId={Number(diningId)} />
          </Suspense>
        </LocalErrorBoundary>
      )}
    </Box>
  );
}

function SettlementSendContent({ diningId }: { diningId: number }) {
  const { settlementListQuery, payableSettlements, hasSettlementDetailError } =
    useSettlementSend(diningId);
  const remainingAmount = payableSettlements.reduce(
    (amount, settlement) =>
      amount + (settlement.paymentStatus === 'UNPAID' ? settlement.myAmount : 0),
    0,
  );
  const unpaidSettlements = payableSettlements.filter(
    (settlement) => settlement.paymentStatus === 'UNPAID',
  );
  useScreenExposure(
    settlementListQuery.isError || hasSettlementDetailError
      ? null
      : {
          name: 'settlement_list_viewed',
          properties: settlementListQuery.hasNextPage
            ? {}
            : {
                pending_count: unpaidSettlements.length,
                pending_amount: remainingAmount,
              },
        },
  );
  const paidSettlementCount = payableSettlements.filter(
    (settlement) => settlement.paymentStatus === 'PAID',
  ).length;
  return (
    <VStack className={styles.body}>
      <VStack as="section" className={styles.section} aria-label="송금 요약">
        <Text textStyle="t5Medium" color="fg.neutralMuted">
          {settlementListQuery.hasNextPage ? '불러온 정산의 남은 금액' : '남은 금액'}
        </Text>
        <HStack className={styles.row}>
          <Text textStyle="t8Bold">{remainingAmount.toLocaleString('ko-KR')}원</Text>
          <Text textStyle="t4Regular" color="fg.neutralSubtle">
            {paidSettlementCount} / {payableSettlements.length} 완료
          </Text>
        </HStack>
        <HStack className={styles.callout}>
          <img
            src="/images/settlement/payment-info.svg"
            width={16}
            height={16}
            className={styles.calloutIcon}
            alt=""
          />
          <Text textStyle="t4Regular">계좌로 직접 보낸 뒤 '송금했어요'를 눌러 주세요.</Text>
        </HStack>
        {(settlementListQuery.isError || hasSettlementDetailError) && (
          <Text as="p" role="alert">
            최신 상태를 불러오지 못했어요. 화면을 다시 열어 확인해 주세요.
          </Text>
        )}
        {payableSettlements.length === 0 && (
          <Text as="p">
            {settlementListQuery.hasNextPage
              ? '다음 정산을 더 확인해 주세요.'
              : '보낼 정산이 없어요.'}
          </Text>
        )}
      </VStack>
      {payableSettlements.map((settlement) => (
        <SettlementSendCard
          key={settlement.settlementId}
          settlement={settlement}
          diningId={diningId}
        />
      ))}
      {settlementListQuery.hasNextPage && (
        <ActionButton
          loading={settlementListQuery.isFetchingNextPage}
          onClick={() => void settlementListQuery.fetchNextPage()}
        >
          정산 더 보기
        </ActionButton>
      )}
    </VStack>
  );
}

function renderSettlementSendError({ resetErrorBoundary }: FallbackProps) {
  return (
    <VStack className={styles.section} role="alert">
      <Text as="p">정산을 불러오지 못했어요. 삭제되었거나 접근할 수 없는 정산일 수 있어요.</Text>
      <ActionButton onClick={resetErrorBoundary}>다시 시도</ActionButton>
    </VStack>
  );
}
