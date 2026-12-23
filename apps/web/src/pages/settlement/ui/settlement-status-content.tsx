/** 회식 정보와 서버 집계를 표시하고 선택한 송금 상태를 명단에 전달합니다. */
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { useState } from 'react';
import { Grid, HStack, Tabs, VStack } from '@seed-design/react';
import { Badge, Text } from '@yapp-plus/ui';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import { useSettlementStatusExposure } from '../model/use-settlement-exposure';
import { useSettlementStatusPhotoViewer } from '../model/use-settlement-status-photo-viewer';
import { SettlementStatusPhotos } from './settlement-status-photos';
import { SettlementStatusHeader } from './settlement-status-header';
import { useSettlementStatus } from '../model/use-settlement-status';
import { SettlementRecipientList } from './settlement-recipient-list';
import * as statusStyles from './settlement-status-page.css';

const WEEKDAY_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  weekday: 'short',
});
const TIME_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 서버 요약을 기준으로 잔액·완료 상태를 계산하며 필터 상태는 본문 수명 동안 유지합니다. */
export function SettlementStatusContent({
  diningId,
  settlementId,
}: {
  diningId: number;
  settlementId: number;
}) {
  const queries = useSettlementStatus(diningId, settlementId);
  useSettlementStatusExposure(settlementId, queries);
  const viewer = useSettlementStatusPhotoViewer();
  const summary = queries.summaryQuery.data;
  const dining = queries.diningQuery.data;
  const photos = queries.detailQuery.data.photos;
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'UNPAID'>('UNPAID');
  const completed = summary.paidCount === summary.debtorCount;
  const remainingAmount =
    summary.expectedReceivableAmount - summary.paidCount * summary.perPersonAmount;

  return (
    <ScreenPullToRefresh
      header={
        <SettlementStatusHeader
          editTarget={{ diningId: String(diningId), settlementId: String(settlementId) }}
        />
      }
      onRefresh={() => queries.refresh(paymentStatus)}
      disabled={viewer.imageId !== null}
    >
      <VStack flexGrow={1} bg="bg.layerBasement">
        <VStack
          as="section"
          gap="x4"
          pt="x3_5"
          px="x5"
          pb="x6"
          bg="bg.layerDefault"
          mb="x2"
          aria-label="회식 정보"
        >
          <VStack align="flex-start" gap="x2" className={statusStyles.wrap}>
            <Badge tone={completed ? 'neutral' : 'brand'} variant="weak">
              {completed ? '정산 완료' : '정산 중'}
            </Badge>
            <Text as="h2" textStyle="t8Bold">
              {dining.title}
            </Text>
            <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
              {dining.content}
            </Text>
          </VStack>
          <Grid
            columns="64px minmax(0, 1fr)"
            className={statusStyles.info}
            align="center"
            pt="x4"
            borderTopWidth={1}
            borderColor="stroke.neutralSubtle"
          >
            <Text textStyle="t4Medium" color="fg.neutralSubtle">
              회식 날짜
            </Text>
            <Text textStyle="t4Medium" color="fg.neutralMuted">
              {koreanDateString(Date.parse(dining.startsAt)).replaceAll('-', '.')} (
              {WEEKDAY_FORMAT.format(new Date(dining.startsAt))}){' '}
              {TIME_FORMAT.format(new Date(dining.startsAt))}
            </Text>
            {photos.length > 0 && (
              <Text textStyle="t4Medium" color="fg.neutralSubtle">
                증빙
              </Text>
            )}
            <SettlementStatusPhotos
              settlementId={settlementId}
              photos={photos}
              navigation={viewer}
            />
          </Grid>
        </VStack>
        <VStack
          as="section"
          gap="x3_5"
          pt="x4_5"
          px="x5"
          pb="x5"
          bg="bg.layerDefault"
          mb="x2"
          aria-label="수금 요약"
        >
          <HStack align="center" justify="space-between">
            <Text as="h2" textStyle="t5Bold">
              내 정산
            </Text>
          </HStack>
          <Grid columns={2} gap="x2">
            <VStack
              gap="x1"
              p="x3"
              borderRadius="10px"
              bg="bg.neutralWeak"
              className={statusStyles.wrap}
            >
              <Text textStyle="t3Regular" color="fg.neutralSubtle">
                받을 금액
              </Text>
              <Text textStyle="t5Bold">
                {summary.expectedReceivableAmount.toLocaleString('ko-KR')}원
              </Text>
            </VStack>
            <VStack
              gap="x1"
              p="x3"
              borderRadius="10px"
              bg="bg.neutralWeak"
              className={statusStyles.wrap}
            >
              <Text textStyle="t3Regular" color="fg.neutralSubtle">
                송금 완료
              </Text>
              <Text textStyle="t5Bold" color={completed ? 'fg.brand' : 'fg.neutral'}>
                <Text as="span" textStyle="t5Bold" color="fg.brand">
                  {summary.paidCount}
                </Text>{' '}
                / {summary.debtorCount}명
              </Text>
            </VStack>
          </Grid>
          <VStack gap="x3">
            <progress
              className={statusStyles.progress}
              aria-label="송금 완료 진행률"
              value={summary.paidCount}
              max={summary.debtorCount || 1}
            />

            <Text as="p" textStyle="t4Regular" color="fg.neutralSubtle">
              {completed
                ? '송금을 완료했어요!'
                : `${remainingAmount.toLocaleString('ko-KR')}원 남았어요`}
            </Text>
          </VStack>
        </VStack>
        <VStack as="section" flexGrow={1} pt="x2_5" bg="bg.layerDefault" aria-label="납부 명단">
          <Tabs.Root
            style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}
            triggerLayout="hug"
            value={paymentStatus}
            onValueChange={(value) => {
              if (value === 'PAID' || value === 'UNPAID') {
                setPaymentStatus(value);
              }
            }}
          >
            <Tabs.List className={statusStyles.tabs} aria-label="송금 상태">
              {(['UNPAID', 'PAID'] as const).map((status) => (
                <Tabs.Trigger key={status} value={status} className={statusStyles.tab}>
                  {status === 'PAID' ? '송금 완료' : '미송금'}{' '}
                  {status === 'PAID' ? summary.paidCount : summary.debtorCount - summary.paidCount}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            <Tabs.Content
              value={paymentStatus}
              style={{ display: 'flex', flexDirection: 'column', flex: '1 0 auto' }}
            >
              <VStack gap="x4" pt="x4_5" px="x5" pb="x6">
                {paymentStatus === 'UNPAID' && !completed && (
                  <HStack align="center" gap="x3" p="x3_5" borderRadius="10px" bg="bg.neutralWeak">
                    <img
                      className={statusStyles.calloutIcon}
                      src="/images/settlement/reminder-info.svg"
                      alt=""
                      width={16}
                      height={16}
                    />
                    <Text as="p" textStyle="t4Regular" color="fg.neutral">
                      송금하지 않은 사람에게 24시간마다
                      <br />
                      송금 요청 알림을 자동으로 보내요.
                    </Text>
                  </HStack>
                )}
                <Text as="h3" textStyle="t4Medium" color="fg.neutralSubtle">
                  {paymentStatus === 'PAID' ? '송금 완료' : '미송금'}{' '}
                  {paymentStatus === 'PAID'
                    ? summary.paidCount
                    : summary.debtorCount - summary.paidCount}
                  명
                </Text>
                <SettlementRecipientList
                  diningId={diningId}
                  settlementId={settlementId}
                  paymentStatus={paymentStatus}
                  perPersonAmount={summary.perPersonAmount}
                  completed={completed}
                />
              </VStack>
            </Tabs.Content>
          </Tabs.Root>
        </VStack>
      </VStack>
    </ScreenPullToRefresh>
  );
}
