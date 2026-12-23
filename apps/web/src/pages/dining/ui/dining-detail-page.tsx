/** 서버에서 조회한 뒤풀이 정보와 본인 응답을 표시합니다. */
'use client';

import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { useDiningExposure, type DiningSource } from '../model/dining-analytics';
import { BackButton } from '@/app/navigation/back-button';
import { ActivityLink } from '@/app/navigation/activity-link';
import { DiningSettlementSection, type DiningSettlementSummary } from './dining-settlement-section';
import { DiningLiveSettlements, useDiningSettlements } from './dining-live-settlements';
import { Text } from '@yapp-plus/ui';
import { Box, HStack, VStack } from '@seed-design/react';
import { isDiningSurveyOpen } from '../model/dining-model';
import { useDiningAccess, useDiningDetail } from '../model/dining-query';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { attendeesInfiniteQueryKey, respondMutationKey } from '@yapp-plus/api/generated';
import { DiningQueryBoundary } from './dining-query-boundary';
import { DiningResponseForm } from './dining-response-form';
import { DiningAttendeeList } from './dining-attendee-list';
import { DiningHeader, DiningPageFrame } from './dining-page-frame';
import { DiningDetailLoading } from './dining-loading';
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
  source,
  settlements,
}: {
  diningId: string;
  source?: DiningSource;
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
        <DiningDetailContent diningId={diningId} source={source} settlements={settlements} />
      </DiningQueryBoundary>
    </VStack>
  );
}

function DiningDetailContent({
  diningId,
  source,
  settlements,
}: {
  diningId: string;
  source?: DiningSource;
  settlements?: readonly DiningSettlementSummary[];
}) {
  const client = useQueryClient();
  const { apiOptions } = useDiningAccess();
  const saving = useIsMutating({ mutationKey: respondMutationKey(apiOptions) }) > 0;
  const liveSettlements = useDiningSettlements(diningId, settlements === undefined);
  const query = useDiningDetail(diningId);
  const dining = query.data;
  useDiningExposure(dining, source);
  const { settlementOpen } = dining;
  const hasLiveSettlementPage = settlementOpen && settlements === undefined;
  useThrowQueryError({
    error: hasLiveSettlementPage ? liveSettlements.list.error : null,
    isFetching: liveSettlements.list.isFetching,
    isFetchNextPageError: liveSettlements.list.isFetchNextPageError,
    data: liveSettlements.list.data,
  });
  const backButton = (
    <BackButton
      fallbackActivityName="Tabs"
      fallbackActivityParams={{ initialTab: 'community' }}
      iconOnly
    />
  );
  if (hasLiveSettlementPage && liveSettlements.list.isPending) {
    return (
      <>
        <DiningHeader title="뒤풀이" backButton={backButton} />
        <DiningDetailLoading />
      </>
    );
  }
  const canRespond = isDiningSurveyOpen(dining, query.dataUpdatedAt);
  const showResponseForm = !settlementOpen && canRespond && dining.response === 'UNANSWERED';
  async function refresh() {
    const path = { afterpartyId: Number(diningId) };
    await Promise.all([
      query.refetch(),
      !settlementOpen &&
        dining.response !== 'UNANSWERED' &&
        client.invalidateQueries({ queryKey: attendeesInfiniteQueryKey({ path }), exact: true }),
      settlements === undefined && liveSettlements.refresh(),
    ]);
  }
  const content = (
    <DiningPageFrame
      dining={dining}
      backButton={backButton}
      now={query.dataUpdatedAt}
      navigationTitle="참석 여부"
      showDeadlineBadge={canRespond || settlementOpen}
      deadlineLabel={showResponseForm || settlementOpen ? '마감 기한' : '조사 기한'}
      settlementOpen={settlementOpen}
      action={
        !settlementOpen && canRespond && dining.response !== 'UNANSWERED' ? (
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
      {showResponseForm && <DiningResponseForm diningId={diningId} deadline={dining.deadline} />}
      {!settlementOpen && !showResponseForm && dining.response === 'UNANSWERED' && (
        <Box
          as="section"
          className={[surveySection, closedSurveySection].join(' ')}
          aria-label="마감 안내"
        >
          <Text as="h2" textStyle="t5Bold">
            뒤풀이 참여 여부
          </Text>
          <Text as="p" textStyle="t4Regular" className={closedNoticeBox}>
            기한이 지났어요. 변경은 운영진에게 문의해 주세요.
          </Text>
        </Box>
      )}
      {!settlementOpen && dining.response !== 'UNANSWERED' && (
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
                : '기한이 지났어요. 변경은 운영진에게 문의해 주세요.'}
            </Text>
          </Box>
          <DiningAttendeeList diningId={diningId} attendingCount={dining.attendingCount} />
        </>
      )}
      {settlements === undefined ? (
        <DiningLiveSettlements
          diningId={diningId}
          settlementOpen={settlementOpen}
          list={liveSettlements.list}
        />
      ) : (
        <DiningSettlementSection
          items={settlements}
          diningId={diningId}
          settlementOpen={settlementOpen}
        />
      )}
    </DiningPageFrame>
  );
  return (
    <ScreenPullToRefresh onRefresh={refresh} disabled={saving}>
      {content}
    </ScreenPullToRefresh>
  );
}
