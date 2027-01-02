/** 출석 분석 속성을 구성합니다. 출석 코드·좌표·오류 원문은 전달하지 않습니다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';

type AttendanceAnalyticsInput = Pick<
  CurrentWeekSessionDetailResponse,
  'sessionId' | 'date' | 'startTime'
>;

/** 시각을 확인할 수 없으면 대상 세션의 문자열 ID만 보존합니다. */
export type AttendanceAnalyticsProperties = {
  session_id: string;
  minutes_from_start?: number;
};

type AttendanceCodeOpenedEvent = {
  name: 'attendance_code_opened';
  properties: AttendanceAnalyticsProperties;
};

type AttendanceSubmittedEvent = {
  name: 'attendance_submitted';
  properties: AttendanceAnalyticsProperties & {
    is_success: boolean;
    attempt_count: number;
  };
};

/** 요청 대상과 조회 중인 세션이 일치할 때만 행동 시점의 시작 대비 분 차이를 계산합니다. */
export function getAttendanceAnalyticsProperties(
  sessionId: number,
  session: AttendanceAnalyticsInput | null,
  now: number,
): AttendanceAnalyticsProperties {
  const properties = { session_id: String(sessionId) };

  if (session?.sessionId !== sessionId) {
    return properties;
  }

  try {
    return {
      ...properties,
      minutes_from_start: (now - koreanTimestamp(session.date, session.startTime)) / 60_000,
    };
  } catch {
    // 시각을 해석하지 못해도 출석 동작을 막지 않으며 없는 값을 추정하지 않습니다.
    return properties;
  }
}

/** 입력 폼이 실제로 노출된 시각과 해당 세션으로 이벤트를 구성합니다. */
export function createAttendanceCodeOpenedEvent(
  session: AttendanceAnalyticsInput,
  now: number,
): AttendanceCodeOpenedEvent {
  return {
    name: 'attendance_code_opened',
    properties: getAttendanceAnalyticsProperties(session.sessionId, session, now),
  };
}

/** 서버 결과에 제출을 시작할 때 저장한 세션 속성과 시트 내 시도 번호를 연결합니다. */
export function createAttendanceSubmittedEvent(
  properties: AttendanceAnalyticsProperties,
  attemptCount: number,
  isSuccess: boolean,
): AttendanceSubmittedEvent {
  const { session_id, minutes_from_start } = properties;

  return {
    name: 'attendance_submitted',
    properties: {
      session_id,
      ...(minutes_from_start === undefined ? {} : { minutes_from_start }),
      attempt_count: attemptCount,
      is_success: isSuccess,
    },
  };
}
