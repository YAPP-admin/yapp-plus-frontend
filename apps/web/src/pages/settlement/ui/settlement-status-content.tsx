import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
/** 회식 정보와 서버 집계를 표시하고 선택한 송금 상태를 명단에 전달합니다. */
import { useState } from 'react';
import { Chip, Grid, HStack, RadioGroup, VStack } from '@seed-design/react';
import { Badge, Text } from '@yapp-plus/ui';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import { ActivityLink } from '@/app/navigation/activity-link';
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
  const { summaryQuery, diningQuery } = useSettlementStatus(diningId, settlementId);
  const summary = summaryQuery.data;
  const dining = diningQuery.data;
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'UNPAID'>('UNPAID');
  useScreenExposure(
    summaryQuery.isError || diningQuery.isError
      ? null
      : {
          name: 'settlement_status_viewed',
          properties: {
            settlement_id: String(settlementId),
            ...(summary.debtorCount > 0 && { paid_ratio: summary.paidCount / summary.debtorCount }),
          },
        },
  );
  const completed = summary.paidCount === summary.debtorCount;
  const remainingAmount =
    summary.expectedReceivableAmount - summary.paidCount * summary.perPersonAmount;
  return (
    <VStack flexGrow={1} gap="x2" bg="bg.layerBasement">
      <VStack
        as="section"
        gap="x4"
        pt="x3_5"
        px="x5"
        pb="x6"
        bg="bg.layerDefault"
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
          columns="64px 1fr"
          gap="x4"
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
        </Grid>
      </VStack>
      <VStack
        as="section"
        gap="x3_5"
        pt="x4_5"
        px="x5"
        pb="x5"
        bg="bg.layerDefault"
        aria-label="수금 요약"
      >
        <HStack align="center" justify="space-between">
          <Text as="h2" textStyle="t5Bold">
            내 정산
          </Text>
          <ActivityLink
            className={statusStyles.edit}
            activityName="SettlementEdit"
            activityParams={{ diningId: String(diningId), settlementId: String(settlementId) }}
          >
            수정하기
          </ActivityLink>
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
        {(summaryQuery.isError || diningQuery.isError) && (
          <Text as="p" role="alert">
            최신 현황을 불러오지 못했어요.
          </Text>
        )}
      </VStack>
      <VStack
        as="section"
        flexGrow={1}
        gap="x4"
        pt="x4_5"
        px="x5"
        pb="x6"
        bg="bg.layerDefault"
        aria-label="납부 명단"
      >
        <Chip.RadioRoot
          value={paymentStatus}
          onValueChange={(value) => {
            if (value === 'PAID' || value === 'UNPAID') {
              setPaymentStatus(value);
            }
          }}
          aria-label="송금 상태"
        >
          <HStack gap="x2">
            {(['UNPAID', 'PAID'] as const).map((status) => (
              <Chip.RadioItem key={status} value={status} variant="outlineStrong" size="medium">
                <RadioGroup.ItemHiddenInput />
                <Chip.Label>{status === 'PAID' ? '송금 완료' : '미송금'}</Chip.Label>
                <Text textStyle="t3Regular" color="fg.neutralSubtle">
                  {status === 'PAID' ? summary.paidCount : summary.debtorCount - summary.paidCount}
                </Text>
              </Chip.RadioItem>
            ))}
          </HStack>
        </Chip.RadioRoot>
        {paymentStatus === 'UNPAID' && !completed && (
          <HStack align="center" gap="x3" p="x3_5" borderRadius="10px" bg="bg.neutralWeak">
            <img src="/images/settlement/reminder-info.svg" alt="" width={16} height={16} />
            <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
              송금하지 않은 사람에게 24시간마다
              <br />
              송금 요청 알림을 자동으로 보내요.
            </Text>
          </HStack>
        )}
        <SettlementRecipientList
          diningId={diningId}
          settlementId={settlementId}
          paymentStatus={paymentStatus}
          perPersonAmount={summary.perPersonAmount}
          completed={completed}
        />
      </VStack>
    </VStack>
  );
}
