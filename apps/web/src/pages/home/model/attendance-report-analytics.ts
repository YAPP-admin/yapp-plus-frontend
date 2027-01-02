/** 사전보고 이벤트의 허용 속성만 구성합니다. 사유 원문·보고 ID는 전달하지 않습니다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';
import type { AttendanceReportInput } from './attendance-report';

const REPORT_TYPE_ORDER = ['LATE', 'EARLY_LEAVE', 'ABSENT'] as const;

/** 홈 진입과 제출 시점의 한국 날짜 차이를 구하는 데 필요한 세션 정보입니다. */
export type ReportSession = Pick<CurrentWeekSessionDetailResponse, 'sessionId' | 'date'>;
type ReportFormProperties = { session_id: string; is_edit: boolean };
type ReportTypes = AttendanceReportInput['types'];
type ReportStartedEvent = {
  name: 'attendance_report_started';
  properties: { entry: 'home'; session_id?: string; days_before_session?: number };
};
type ReportReviewedEvent = {
  name: 'attendance_report_reviewed';
  properties: { session_id: string };
};
type ReportFormViewedEvent = {
  name: 'attendance_report_form_viewed';
  properties: ReportFormProperties;
};
type ReportStepCompletedEvent = {
  name: 'attendance_report_step_completed';
  properties: ReportFormProperties & { step: 'type' };
};
type ReportSubmittedEvent = {
  name: 'attendance_report_submitted';
  properties: ReportFormProperties & {
    days_before_session?: number;
    report_types: ReportTypes;
    reason_length: number;
  };
};
type ReportAbandonedEvent = {
  name: 'attendance_report_abandoned';
  properties: ReportFormProperties & { step: 'type' | 'reason'; report_types?: ReportTypes };
};

/** 한 시트 안에서 단계 왕복이나 재조회가 발생해도 한 번만 기록하는 이벤트입니다. */
export type ReportSheetEvent =
  | ReportReviewedEvent
  | ReportFormViewedEvent
  | ReportStepCompletedEvent;

function getReportTypes(types: ReportTypes) {
  return REPORT_TYPE_ORDER.filter((type) => types.includes(type));
}

function getSessionProperties(session: ReportSession, now: number) {
  const properties = { session_id: String(session.sessionId) };

  try {
    return {
      ...properties,
      days_before_session:
        (koreanTimestamp(session.date) - koreanTimestamp(koreanDateString(now))) / 86_400_000,
    };
  } catch {
    // 한국 날짜를 확인할 수 없어도 세션 ID는 유지합니다.
    return properties;
  }
}

/** 홈에서 세션이 확인되기 전에도 진입 경로는 기록합니다. */
export function createReportStartedEvent(
  session: ReportSession | null | undefined,
  now: number,
): ReportStartedEvent {
  return {
    name: 'attendance_report_started',
    properties: { entry: 'home', ...(session && getSessionProperties(session, now)) },
  };
}

/** 기존 보고 요약에는 조회 대상 세션만 포함합니다. */
export function createReportReviewedEvent(sessionId: number): ReportReviewedEvent {
  return { name: 'attendance_report_reviewed', properties: { session_id: String(sessionId) } };
}

/** 최초 보고 유무로 신규 작성과 수정 폼 노출을 구분합니다. */
export function createReportFormViewedEvent(
  sessionId: number,
  editing: boolean,
): ReportFormViewedEvent {
  return {
    name: 'attendance_report_form_viewed',
    properties: { session_id: String(sessionId), is_edit: editing },
  };
}

/** 유형 검증을 통과해 사유 단계로 이동할 때 사용합니다. */
export function createReportStepCompletedEvent(
  sessionId: number,
  editing: boolean,
): ReportStepCompletedEvent {
  return {
    name: 'attendance_report_step_completed',
    properties: { session_id: String(sessionId), is_edit: editing, step: 'type' },
  };
}

/** 요청 시점의 속성과 사유 원문의 코드포인트 수만 보존해 성공 시 전송합니다. */
export function createReportSubmittedEvent(
  session: ReportSession,
  editing: boolean,
  input: AttendanceReportInput,
  now: number,
): ReportSubmittedEvent {
  return {
    name: 'attendance_report_submitted',
    properties: {
      ...getSessionProperties(session, now),
      is_edit: editing,
      report_types: getReportTypes(input.types),
      reason_length: Array.from(input.reason).length,
    },
  };
}

/** 직접 닫은 작성 단계와 선택된 유형만 포함합니다. 미선택이면 report_types를 생략합니다. */
export function createReportAbandonedEvent(
  sessionId: number,
  editing: boolean,
  step: 'type' | 'reason',
  types: ReportTypes,
): ReportAbandonedEvent {
  const reportTypes = getReportTypes(types);

  return {
    name: 'attendance_report_abandoned',
    properties: {
      step,
      is_edit: editing,
      session_id: String(sessionId),
      ...(reportTypes.length > 0 ? { report_types: reportTypes } : {}),
    },
  };
}
