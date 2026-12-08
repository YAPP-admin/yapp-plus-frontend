/** 서버에서 조회한 회식 정보와 본인 응답을 표시합니다. */
'use client';

import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { BackButton } from '@/app/navigation/back-button';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import { isSettlementOpen } from '@/features/settlement';
import { ActivityLink } from '@/app/navigation/activity-link';
import { DiningSettlementSection, type DiningSettlementSummary } from './dining-settlement-section';
import { DiningLiveSettlements } from './dining-live-settlements';
import { Badge, Text } from '@yapp-plus/ui';
import { Box, Grid, HStack, VStack } from '@seed-design/react';
import type { ReactNode } from 'react';
import { getDiningDeadline, type Dining } from '../model/dining-model';
import { useDiningDetail } from '../model/dining-query';
import { DiningQueryBoundary } from './dining-query-boundary';
import { DiningResponseForm } from './dining-response-form';
import {
  answerSummaryItem,
  attendeeSection,
  editButton,
  noticeBox,
  surveySection,
} from './dining-attendance-section.css';
import {
  deadlineChip,
  description,
  detailHeader,
  detailInformation,
  detailPage,
  detailTitle,
  informationRows,
  informationValue,
  page,
} from './dining-page.css';

/** 서버 응답을 기준으로 미응답 투표와 응답 결과·정산 영역을 표시합니다. */
export function DiningDetailPage({
  diningId,
  settlements,
}: {
  diningId: string;
  settlements?: readonly DiningSettlementSummary[];
}) {
  return (
    <VStack as="main" className={[page, detailPage].join(' ')}>
      <DiningQueryBoundary diningId={diningId} fallbackHeader={<DiningDetailHeader />}>
        <DiningDetailContent diningId={diningId} settlements={settlements} />
      </DiningQueryBoundary>
    </VStack>
  );
}

function DiningDetailHeader({ title = '뒤풀이' }: { title?: string }) {
  return (
    <Grid as="header" columns="40px 1fr 40px" alignItems="center" className={detailHeader}>
      <BackButton
        fallbackActivityName="Tabs"
        fallbackActivityParams={{ initialTab: 'community' }}
        iconOnly
      />
      <Text as="h1" textStyle="t6Bold" className={detailTitle}>
        {title}
      </Text>
    </Grid>
  );
}

function DiningDetailContent({
  diningId,
  settlements,
}: {
  diningId: string;
  settlements?: readonly DiningSettlementSummary[];
}) {
  const query = useDiningDetail(diningId);
  const dining = query.data;
  useScreenExposure({
    name: 'dining_viewed',
    properties: { dining_id: String(dining.afterpartyId), survey_status: dining.state },
  });
  const open = isSettlementOpen(Date.parse(dining.startsAt), query.dataUpdatedAt);
  const hasProvidedSettlements = settlements !== undefined;
  const showSettlement = open && (hasProvidedSettlements || import.meta.env.DEV);
  const showResponseForm =
    !showSettlement && dining.state === 'OPEN' && dining.response === 'UNANSWERED';
  return (
    <DiningPageFrame
      dining={{
        title: dining.title,
        description: dining.content,
        startsAt: Date.parse(dining.startsAt),
        surveyClosesAt: Date.parse(dining.deadline),
      }}
      now={query.dataUpdatedAt}
      navigationTitle={showSettlement ? '뒤풀이' : '참석 여부'}
      showDeadlineBadge={showResponseForm}
    >
      {showSettlement && hasProvidedSettlements && (
        <DiningSettlementSection items={settlements} diningId={diningId} />
      )}
      {showSettlement && !hasProvidedSettlements && <DiningLiveSettlements diningId={diningId} />}
      {showResponseForm && <DiningResponseForm diningId={diningId} deadline={dining.deadline} />}
      {!showSettlement && !showResponseForm && (
        <>
          <Box as="section" className={surveySection} aria-label="참석 응답">
            <HStack align="center" justify="space-between" mb="x4">
              <Text as="h2" textStyle="t5Bold">
                회식 참여 여부
              </Text>
              {dining.state === 'OPEN' && (
                <ActivityLink
                  className={editButton}
                  activityName="DiningAttendance"
                  activityParams={{ diningId }}
                >
                  수정
                </ActivityLink>
              )}
            </HStack>
            <HStack className={answerSummaryItem}>
              <Text textStyle="t4Medium" color="fg.neutralSubtle">
                내 응답
              </Text>
              <Text textStyle="t5Bold">
                {
                  { UNANSWERED: '미응답', ATTENDING: '참석', NOT_ATTENDING: '불참' }[
                    dining.response
                  ]
                }
              </Text>
            </HStack>
            <Text as="p" textStyle="t4Regular" className={noticeBox}>
              {dining.state === 'OPEN'
                ? '참석 여부가 바뀌면 꼭 수정해 주세요. 당일 변동 시 운영진과 식당이 어려움을 겪을 수 있어요.'
                : '기한이 지났어요. 변경은 운영진에게 문의해 주세요.'}
            </Text>
          </Box>
          {dining.attendingCount !== null && (
            <Box as="section" className={attendeeSection} aria-label="참석 인원">
              <Text as="p" textStyle="t4Medium" color="fg.neutralSubtle">
                참석 {dining.attendingCount}명
              </Text>
            </Box>
          )}
        </>
      )}
    </DiningPageFrame>
  );
}

/** 회식 상세의 조회 완료 정보와 참석 응답을 조합합니다. */
function DiningPageFrame({
  dining,
  now,
  children,
  navigationTitle,
  showDeadlineBadge,
}: {
  navigationTitle: string;
  showDeadlineBadge: boolean;
  dining: Pick<Dining, 'title' | 'description' | 'startsAt' | 'surveyClosesAt'>;
  now: number;
  children: ReactNode;
}) {
  const deadline = getDiningDeadline(dining.surveyClosesAt, now);
  return (
    <>
      <DiningDetailHeader title={navigationTitle} />
      <VStack
        as="section"
        align="flex-start"
        gap="x2"
        className={detailInformation}
        aria-labelledby="dining-title"
      >
        {showDeadlineBadge && (
          <Badge variant="weak" tone="brand" className={deadlineChip}>
            {deadline.label}
          </Badge>
        )}
        <Text as="h2" id="dining-title" textStyle="t8Bold">
          {dining.title}
        </Text>
        <Text as="p" textStyle="t4Regular" className={description}>
          {dining.description}
        </Text>
        <Grid as="dl" columns="64px 1fr" gap="x2" className={informationRows}>
          <Text as="dt" textStyle="t4Medium" color="fg.neutralSubtle">
            회식 날짜
          </Text>
          <Text as="dd" textStyle="t4Medium" className={informationValue}>
            {formatDiningDate(dining.startsAt)}
          </Text>
          <Text as="dt" textStyle="t4Medium" color="fg.neutralSubtle">
            {showDeadlineBadge ? '마감 기한' : '조사 기한'}
          </Text>
          <Text as="dd" textStyle="t4Medium" className={informationValue}>
            {formatDeadline(dining.surveyClosesAt, deadline.status === 'closed')}
          </Text>
        </Grid>
      </VStack>
      {children}
    </>
  );
}

function formatDiningDate(timestamp: number) {
  return `${koreanDateString(timestamp).replaceAll('-', '.')} (${koreanWeekday(timestamp)}) ${koreanTime(timestamp)}`;
}

function formatDeadline(timestamp: number, isClosed: boolean) {
  return `${koreanDateString(timestamp).replaceAll('-', '.')} (${koreanWeekday(timestamp)}) ${koreanTime(timestamp)}${isClosed ? ' · 마감' : ''}`;
}

function koreanWeekday(timestamp: number) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(
    timestamp,
  );
}

function koreanTime(timestamp: number) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(timestamp);
}
