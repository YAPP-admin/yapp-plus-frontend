/**
 * 조회·저장 없이 결과를 표시합니다. 호출자는 실제 표시 기록과 후속 화면 이동을 담당합니다.
 * 반려·결석 사유는 Figma의 고정 안내 문구이며 서버 photo.rejectionReason과 무관하게 표시합니다.
 */
import { PullToRefresh, HStack, Text, VStack } from '@seed-design/react';
import { useActivityZIndexBase } from '@seed-design/stackflow';
import { ActionButton, BottomSheetContent, BottomSheetRoot } from '@yapp-plus/ui';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { CompleteIllustration } from '@/shared/ui/complete-illustration';
import type { TeamAttendanceResult } from '../model/team-attendance-result';
import { sheetHandleBar } from './home-page.css';
import * as styles from './team-attendance-result-sheet.css';

const TITLES = {
  REJECTED: '팀 세션 인증이 반려됐어요',
  ABSENT: '결석으로 처리됐어요',
  COMPLETED: '팀 세션 출석이 완료됐어요!',
};
const DEADLINE_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function getResultDescription(result: TeamAttendanceResult, now: number): string {
  if (result.kind !== 'REJECTED') {
    return {
      COMPLETED: '운영진이 출석을 승인했어요',
      ABSENT: '확인이 필요하면 운영진에게 문의해 주세요',
    }[result.kind];
  }

  if (result.canSubmitTeamPhoto) {
    return `${DEADLINE_FORMAT.format(result.deadline)} 전까지 다시 업로드해 주세요`;
  }

  return now >= result.deadline ? '재업로드 기한이 지났어요' : '현재 다시 업로드할 수 없어요';
}

/** controlled 시트이며 후속 행동 전에 닫기를 요청합니다. 포커스 이동·복귀는 BottomSheet 기본 동작을 사용합니다. */
export function TeamAttendanceResultSheet({
  result,
  open,
  onOpenChange,
  onReupload,
  onContact,
  onShown,
}: {
  result: TeamAttendanceResult;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReupload: (sessionId: number) => void;
  onContact: () => void;

  /** 열린 시트가 마운트되고 화면에 그려진 뒤 호출합니다. */
  onShown?: () => void;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const reportShown = useEffectEvent(() => onShown?.());
  const trackShown = Boolean(onShown);
  useEffect(() => {
    if (!open || !trackShown) {
      return undefined;
    }

    // DOM 연결만으로 기록하지 않고 첫 페인트를 기다립니다. 숨은 홈은 상위에서 언마운트합니다.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (contentRef.current?.isConnected) {
          reportShown();
        }
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [open, trackShown]);
  const titleId = useId();
  const descriptionId = useId();
  const layerIndex = useActivityZIndexBase();
  const canReupload = result.kind === 'REJECTED' && result.canSubmitTeamPhoto;
  const [now] = useState(Date.now);
  const description = getResultDescription(result, now);
  function closeAndAct(action?: () => void) {
    onOpenChange(false);
    action?.();
  }

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange} lazyMount unmountOnExit>
      <BottomSheetContent
        {...PullToRefresh.preventPull}
        ref={contentRef}
        layerIndex={layerIndex}
        className={styles.content}
        showCloseButton={false}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <HStack justify="center" className={styles.handle} aria-hidden="true">
          <div className={sheetHandleBar} />
        </HStack>
        <VStack gap="x5" className={styles.body}>
          <VStack gap="x1_5">
            <Text
              as="h2"
              id={titleId}
              textStyle="t7Bold"
              color="fg.neutral"
              align="left"
              className={styles.text}
            >
              {TITLES[result.kind]}
            </Text>
            <Text
              as="p"
              id={descriptionId}
              fontSize="t4"
              fontWeight="medium"
              color="fg.neutralMuted"
              align="left"
              className={styles.text}
            >
              {description}
            </Text>
          </VStack>
          {(result.kind === 'REJECTED' || result.kind === 'ABSENT') && (
            <HStack align="flex-start" gap="x2_5" className={styles.reason}>
              <img
                className={styles.notice}
                src="/images/team-attendance/result-notice.svg"
                width={22}
                height={22}
                alt=""
              />
              <Text
                as="p"
                fontSize="t4"
                fontWeight="medium"
                color="fg.critical"
                whiteSpace="pre-wrap"
                className={styles.text}
              >
                사유: 사진에서 확인되지 않았어요
              </Text>
            </HStack>
          )}
          {result.kind === 'COMPLETED' && <CompleteIllustration className={styles.illustration} />}
        </VStack>
        <VStack gap="x2_5" className={styles.actions}>
          {result.kind === 'ABSENT' && (
            <ActionButton
              type="button"
              variant="neutralWeak"
              size="large"
              className={styles.button}
              onClick={() => closeAndAct(onContact)}
            >
              운영진에게 문의하기
            </ActionButton>
          )}
          <ActionButton
            type="button"
            variant="brandSolid"
            size="large"
            className={styles.button}
            onClick={() =>
              closeAndAct(canReupload ? () => onReupload(result.sessionId) : undefined)
            }
          >
            {canReupload ? '다시 업로드하기' : '확인'}
          </ActionButton>
        </VStack>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}
