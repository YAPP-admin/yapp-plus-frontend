/** 홈 진입과 시트 안의 실제 노출·검증·닫기 동작에 출결보고 이벤트를 연결합니다. */
import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import type {
  AttendanceReportInput,
  AttendanceReportStep,
  useAttendanceReport,
} from './attendance-report';
import {
  createReportAbandonedEvent,
  createReportFormViewedEvent,
  createReportReviewedEvent,
  createReportStartedEvent,
  createReportStepCompletedEvent,
  type ReportSession,
  type ReportSheetEvent,
} from './attendance-report-analytics';

/** 홈 카드 클릭 시점에 확인한 세션으로 진입을 기록하고 바로 시트를 엽니다. */
export function useAttendanceReportStart(
  session: ReportSession | null | undefined,
  onOpenReport: () => void,
) {
  const client = useQueryClient();

  return () => {
    captureAnalyticsEvent(client, createReportStartedEvent(session, Date.now()));
    onOpenReport();
  };
}

/** 오류 복구로 본문이 다시 마운트되어도 기록 이력을 유지하도록 시트의 오류·로딩 경계 밖에서 호출합니다. */
export function useAttendanceReportSheetAnalytics() {
  const client = useQueryClient();
  const recordedRef = useRef(new Set<ReportSheetEvent['name']>());

  return useCallback(
    (event: ReportSheetEvent) => {
      if (recordedRef.current.has(event.name)) {
        return;
      }
      recordedRef.current.add(event.name);
      captureAnalyticsEvent(client, event);
    },
    [client],
  );
}

type ReportActionOptions = {
  report: Pick<
    ReturnType<typeof useAttendanceReport>,
    'target' | 'editing' | 'reportable' | 'pending' | 'submissionSucceeded'
  >;
  step: AttendanceReportStep;
  open: boolean | undefined;
  recordOnce: ReturnType<typeof useAttendanceReportSheetAnalytics>;
  onReasonStep: () => void;
  onOpenChange: ((open: boolean) => void) | undefined;
};

/** 조회가 준비된 본문에서 전면 노출을 구독하고 유형 검증 성공과 명시적 닫기를 처리합니다. */
export function useAttendanceReportActions({
  report: { target, editing, reportable, pending, submissionSucceeded },
  step,
  open,
  recordOnce,
  onReasonStep,
  onOpenChange,
}: ReportActionOptions) {
  const client = useQueryClient();
  const sessionId = target?.sessionId;
  const reviewing = editing && step === 'entry';

  useEffect(() => {
    if (!open || !reportable || sessionId === undefined) {
      return undefined;
    }

    return observeAppForeground((foreground) => {
      if (foreground) {
        recordOnce(
          reviewing
            ? createReportReviewedEvent(sessionId)
            : createReportFormViewedEvent(sessionId, editing),
        );
      }
    });
  }, [open, reportable, sessionId, reviewing, editing, recordOnce]);

  function onTypeValidated() {
    if (sessionId !== undefined) {
      recordOnce(createReportStepCompletedEvent(sessionId, editing));
    }
    onReasonStep();
  }

  function handleOpenChange(nextOpen: boolean, types: AttendanceReportInput['types']) {
    if (!nextOpen && pending) {
      return;
    }

    if (!nextOpen && !reviewing && !submissionSucceeded && sessionId !== undefined) {
      const formStep = step === 'entry' ? 'type' : step;
      captureAnalyticsEvent(
        client,
        createReportAbandonedEvent(sessionId, editing, formStep, types),
      );
    }
    onOpenChange?.(nextOpen);
  }

  return { reviewing, onTypeValidated, handleOpenChange };
}
