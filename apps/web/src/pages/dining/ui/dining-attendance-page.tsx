/** 기존 응답을 수정 초안으로 제공하고 저장·취소 뒤에는 해당 뒤풀이 상세로 복귀합니다. */
import { Box, VStack } from '@seed-design/react';
import { Text } from '@yapp-plus/ui';
import type { ReactNode } from 'react';
import { BackButton } from '@/app/navigation/back-button';
import { useDiningDetail } from '../model/dining-query';
import { DiningQueryBoundary } from './dining-query-boundary';
import { DiningHeader, DiningPageFrame } from './dining-page-frame';
import { DiningResponseForm } from './dining-response-form';
import { detailPage, page } from './dining-page.css';
import {
  surveySection,
  closedSurveySection,
  closedNoticeBox,
} from './dining-attendance-section.css';

/** 초안은 화면을 떠날 때 폐기합니다. 저장 성공 문구는 onSubmitted로 전달해 호출자가 알림·복귀를 처리합니다. */
export function DiningAttendancePage({
  diningId,
  onSubmitted,
}: {
  diningId: string;
  onSubmitted: (message: string) => void;
}) {
  const backButton = (
    <BackButton
      fallbackActivityName="DiningDetail"
      fallbackActivityParams={{ diningId }}
      iconOnly
    />
  );
  return (
    <VStack as="main" className={[page, detailPage].join(' ')}>
      <DiningQueryBoundary
        diningId={diningId}
        fallbackHeader={<DiningHeader title="참석 여부" backButton={backButton} />}
      >
        <DiningAttendanceContent
          diningId={diningId}
          backButton={backButton}
          onSubmitted={onSubmitted}
        />
      </DiningQueryBoundary>
    </VStack>
  );
}

function DiningAttendanceContent({
  diningId,
  backButton,
  onSubmitted,
}: {
  diningId: string;
  backButton: ReactNode;
  onSubmitted: (message: string) => void;
}) {
  const query = useDiningDetail(diningId);
  const dining = query.data;
  const canRespond = dining.state === 'OPEN' && Date.parse(dining.deadline) > query.dataUpdatedAt;
  return (
    <DiningPageFrame
      dining={dining}
      now={query.dataUpdatedAt}
      backButton={backButton}
      navigationTitle={dining.response === 'UNANSWERED' ? '참석 여부' : '참석 여부 수정'}
      showDeadlineBadge={canRespond && dining.response === 'UNANSWERED'}
    >
      {canRespond ? (
        <DiningResponseForm
          key={diningId}
          diningId={diningId}
          deadline={dining.deadline}
          initialResponse={dining.response === 'UNANSWERED' ? undefined : dining.response}
          onSubmitted={onSubmitted}
        />
      ) : (
        <Box as="section" className={[surveySection, closedSurveySection].join(' ')}>
          <Text as="h2" textStyle="t5Bold">
            회식 참여 여부
          </Text>
          <Text as="p" textStyle="t4Regular" className={closedNoticeBox}>
            {'기한이 지났어요. 변경은 운영진에게 문의해 주세요.\n정산은 다음날부터 가능해요.'}
          </Text>
        </Box>
      )}
    </DiningPageFrame>
  );
}
