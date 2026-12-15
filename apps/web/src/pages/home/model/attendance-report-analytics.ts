/** 사전보고 이벤트의 허용 속성만 구성합니다. 사유 원문·보고 ID는 전달하지 않습니다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';
import type { AttendanceReportInput } from './attendance-report';

const REPORT_TYPE_ORDER = ['LATE', 'EARLY_LEAVE', 'ABSENT'] as const;

/** 선택 순서와 중복에 관계없이 계약에 정한 유형 순서로 변환합니다. */
function getReportTypes(types: AttendanceReportInput['types']) {
  return REPORT_TYPE_ORDER.filter((type) => types.includes(type));
}

/** 한국 달력 날짜 차이를 사용하며 확인되지 않은 세션·수정 여부는 생략합니다. */
export function getReportStartProperties(
  session: Pick<CurrentWeekSessionDetailResponse, 'sessionId' | 'date'> | null | undefined,
  reportId: number | null | undefined,
  now = Date.now(),
) {
  const editing = reportId === undefined ? {} : { is_edit: reportId !== null };
  if (!session) {
    return editing;
  }
  const properties = { ...editing, session_id: String(session.sessionId) };
  try {
    return {
      ...properties,
      days_before_session:
        (koreanTimestamp(session.date) - koreanTimestamp(koreanDateString(now))) / 86_400_000,
    };
  } catch {
    return properties;
  }
}

/** 성공한 제출값에서 코드포인트 길이만 계산합니다. 원문을 속성에 포함하지 않습니다. */
export function getReportSubmittedProperties(
  session: Pick<CurrentWeekSessionDetailResponse, 'sessionId' | 'date'> | null,
  reportId: number | null,
  input: AttendanceReportInput,
) {
  return {
    ...getReportStartProperties(session, reportId),
    report_types: getReportTypes(input.types),
    reason_length: Array.from(input.reason).length,
  };
}

/** 명시적 이탈 시 선택이 없으면 report_types를 생략합니다. */
export function getReportAbandonedProperties(
  types: AttendanceReportInput['types'],
  step: 'type' | 'reason',
  editing: boolean,
  sessionId: number,
) {
  const reportTypes = getReportTypes(types);
  return {
    step,
    is_edit: editing,
    session_id: String(sessionId),
    ...(reportTypes.length > 0 ? { report_types: reportTypes } : {}),
  };
}
