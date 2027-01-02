/** 상세 위에서 기존 참석 응답을 편집하며 닫기·저장 후 탐색은 Activity가 소유합니다. */
import { VStack } from '@seed-design/react';
import {
  BottomSheetContent,
  BottomSheetRoot,
  Text,
  type BottomSheetRootProps,
} from '@yapp-plus/ui';
import { useId, type ReactNode } from 'react';
import { isDiningSurveyOpen } from '../model/dining-model';
import { useDiningDetail } from '../model/dining-query';
import { DiningQueryBoundary } from './dining-query-boundary';
import { DiningResponseForm } from './dining-response-form';
import { closedNoticeBox } from './dining-attendance-section.css';
import {
  sheetContent,
  sheetHandle,
  sheetHandleArea,
  sheetContainer,
} from './dining-attendance-sheet.css';

type DiningAttendanceSheetProps = {
  open: boolean;
  onOpenChange: NonNullable<BottomSheetRootProps['onOpenChange']>;
  layerIndex?: number;
  children: ReactNode;
};

/** 시트 수명·접근성 제목과 스크롤 영역을 공유하며 내용은 호출자가 제공합니다. */
export function DiningAttendanceSheet({
  children,
  layerIndex,
  ...props
}: DiningAttendanceSheetProps) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <BottomSheetRoot {...props}>
      <BottomSheetContent
        layerIndex={layerIndex}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        showHandle={false}
        showCloseButton={false}
        className={sheetContent}
      >
        <div className={sheetHandleArea} aria-hidden="true">
          <div className={sheetHandle} />
        </div>
        <VStack gap="x5" className={sheetContainer}>
          <VStack gap="x1_5" align="flex-start" width="full">
            <Text as="h2" id={titleId} textStyle="t7Bold">
              참석 여부 수정
            </Text>
            <Text as="p" id={descriptionId} textStyle="t4Medium" color="fg.neutralMuted">
              사전 조사 인원을 기준으로 식당을 예약해요
            </Text>
          </VStack>
          {children}
        </VStack>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

/** 초안은 시트를 떠날 때 폐기하며 저장 성공 문구를 상위 알림·탐색으로 전달합니다. */
export function DiningAttendancePage({
  diningId,
  onSubmitted,
  ...props
}: Omit<DiningAttendanceSheetProps, 'children'> & {
  diningId: string;
  onSubmitted: (message: string) => void;
}) {
  return (
    <DiningAttendanceSheet {...props}>
      <DiningQueryBoundary diningId={diningId}>
        <DiningAttendanceContent diningId={diningId} onSubmitted={onSubmitted} />
      </DiningQueryBoundary>
    </DiningAttendanceSheet>
  );
}

function DiningAttendanceContent({
  diningId,
  onSubmitted,
}: {
  diningId: string;
  onSubmitted: (message: string) => void;
}) {
  const query = useDiningDetail(diningId);
  const dining = query.data;
  const canRespond = isDiningSurveyOpen(dining, query.dataUpdatedAt);

  return canRespond ? (
    <DiningResponseForm
      key={diningId}
      diningId={diningId}
      deadline={dining.deadline}
      initialResponse={dining.response === 'UNANSWERED' ? undefined : dining.response}
      onSubmitted={onSubmitted}
      sheet={{ startsAt: dining.startsAt }}
    />
  ) : (
    <Text as="p" textStyle="t4Regular" className={closedNoticeBox}>
      기한이 지났어요. 변경은 운영진에게 문의해 주세요.
    </Text>
  );
}
