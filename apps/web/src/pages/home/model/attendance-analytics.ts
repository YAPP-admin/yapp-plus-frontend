/** 출석 분석 속성을 구성합니다. 출석 코드·좌표·오류 원문은 전달하지 않습니다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';

/** 검증된 세션에서 분석에 필요한 ID와 시작 대비 분 차이만 추출합니다. */
export function getAttendanceAnalyticsProperties(
  session: Pick<CurrentWeekSessionDetailResponse, 'sessionId' | 'date' | 'startTime'>,
  now = Date.now(),
) {
  const sessionId = String(session.sessionId);
  try {
    return {
      session_id: sessionId,
      minutes_from_start: (now - koreanTimestamp(session.date, session.startTime)) / 60_000,
    };
  } catch {
    // 시각을 해석하지 못해도 출석 동작을 막지 않으며 없는 값을 추정하지 않습니다.
    return { session_id: sessionId };
  }
}
