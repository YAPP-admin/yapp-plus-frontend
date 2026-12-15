/** 서버에서 조회한 뒤풀이 정보와 본인 응답을 표시합니다. */
'use client';

import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { BackButton } from '@/app/navigation/back-button';
import { isSettlementOpen } from '@/features/settlement';
import { ActivityLink } from '@/app/navigation/activity-link';
import { DiningSettlementSection, type DiningSettlementSummary } from './dining-settlement-section';
import { DiningLiveSettlements } from './dining-live-settlements';
import { Text } from '@yapp-plus/ui';
import { Box, HStack, VStack } from '@seed-design/react';
import { useDiningDetail } from '../model/dining-query';
import { DiningQueryBoundary } from './dining-query-boundary';
import { DiningResponseForm } from './dining-response-form';
import { DiningAttendeeList } from './dining-attendee-list';
import { DiningHeader, DiningPageFrame } from './dining-page-frame';
import {
  answerSummaryItem,
  closedSurveySection,
  closedNoticeBox,
  editButton,
  noticeBox,
  surveySection,
} from './dining-attendance-section.css';
import { detailPage, page } from './dining-page.css';

/** 서버 응답을 기준으로 미응답 투표와 응답 결과·정산 영역을 표시합니다. */
export function DiningDetailPage({
  diningId,
  settlements,
}: {
  diningId: string;
  settlements?: readonly DiningSettlementSummary[];
}) {
  const backButton = (
    <BackButton
      fallbackActivityName="Tabs"
      fallbackActivityParams={{ initialTab: 'community' }}
      iconOnly
    />
  );
  return (
    <VStack as="main" className={[page, detailPage].join(' ')}>
      <DiningQueryBoundary
        diningId={diningId}
        fallbackHeader={<DiningHeader title="뒤풀이" backButton={backButton} />}
      >
        <DiningDetailContent diningId={diningId} settlements={settlements} />
      </DiningQueryBoundary>
    </VStack>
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
  const showSettlement = open;
  const canRespond = dining.state === 'OPEN' && Date.parse(dining.deadline) > query.dataUpdatedAt;
  const showResponseForm = !showSettlement && canRespond && dining.response === 'UNANSWERED';
  return (
    <DiningPageFrame
      dining={dining}
      backButton={
        <BackButton
          fallbackActivityName="Tabs"
          fallbackActivityParams={{ initialTab: 'community' }}
          iconOnly
        />
      }
      now={query.dataUpdatedAt}
      navigationTitle="참석 여부"
      showDeadlineBadge={canRespond || showSettlement}
      deadlineLabel={showResponseForm || showSettlement ? '마감 기한' : '조사 기한'}
      settlementOpen={showSettlement}
      action={
        !showSettlement && canRespond && dining.response !== 'UNANSWERED' ? (
          <ActivityLink
            className={editButton}
            activityName="DiningAttendance"
            activityParams={{ diningId }}
          >
            수정
          </ActivityLink>
        ) : undefined
      }
    >
      {showSettlement && hasProvidedSettlements && (
        <DiningSettlementSection items={settlements} diningId={diningId} />
      )}
      {showSettlement && !hasProvidedSettlements && <DiningLiveSettlements diningId={diningId} />}
      {showResponseForm && <DiningResponseForm diningId={diningId} deadline={dining.deadline} />}
      {!showSettlement && !showResponseForm && dining.response === 'UNANSWERED' && (
        <Box
          as="section"
          className={[surveySection, closedSurveySection].join(' ')}
          aria-label="마감 안내"
        >
          <Text as="h2" textStyle="t5Bold">
            뒤풀이 참여 여부
          </Text>
          <Text as="p" textStyle="t4Regular" className={closedNoticeBox}>
            {'기한이 지났어요. 변경은 운영진에게 문의해 주세요.\n정산은 다음날부터 가능해요.'}
          </Text>
        </Box>
      )}
      {!showSettlement && dining.response !== 'UNANSWERED' && (
        <>
          <Box
            as="section"
            className={[surveySection, canRespond ? '' : closedSurveySection].join(' ')}
            aria-label="참석 응답"
          >
            <HStack align="center" justify="space-between" mb="x4">
              <Text as="h2" textStyle="t5Bold">
                뒤풀이 참여 여부
              </Text>
            </HStack>
            <HStack className={answerSummaryItem}>
              <Text textStyle="t4Medium" color="fg.neutralSubtle" data-analytics-public>
                뒤풀이
              </Text>
              <Text
                textStyle="t5Bold"
                color={dining.response === 'ATTENDING' ? 'fg.brand' : 'fg.neutralMuted'}
              >
                {
                  { UNANSWERED: '미응답', ATTENDING: '참석', NOT_ATTENDING: '불참' }[
                    dining.response
                  ]
                }
              </Text>
            </HStack>
            <Text as="p" textStyle="t4Regular" className={canRespond ? noticeBox : closedNoticeBox}>
              {canRespond
                ? '참석 여부가 바뀌면 꼭 수정해 주세요. 당일 변동 시 운영진과 식당이 어려움을 겪을 수 있어요.'
                : '기한이 지났어요. 변경은 운영진에게 문의해 주세요.\n정산은 다음날부터 가능해요.'}
            </Text>
          </Box>
          <DiningAttendeeList diningId={diningId} attendingCount={dining.attendingCount} />
        </>
      )}
    </DiningPageFrame>
  );
}
