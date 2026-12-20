/** 홈 달력과 결과 버튼이 공유할 표시만 선택하고 인증·제출 권한은 원본 세션에 남긴다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';

/** 표시할 판정이 없을 때는 기존 일정과 출석 진입 동작을 사용한다. */
export type WeeklyAttendanceSession = Pick<CurrentWeekSessionDetailResponse, 'date' | 'type'> & {
  result: 'present' | 'late' | 'absent' | null;
};

/** 현재 주간 응답에서 구분할 수 있는 결과만 표시한다. 인증 시각으로 지각을 추정하지 않는다. */
export function getWeeklyAttendanceSession(
  session: CurrentWeekSessionDetailResponse | null,
): WeeklyAttendanceSession | null {
  if (!session) {
    return null;
  }
  const { date, type, attendanceStatus } = session;
  if (attendanceStatus === 'CHECKED_IN') {
    return { date, type, result: 'present' };
  }
  if (attendanceStatus === 'ABSENT') {
    return { date, type, result: 'absent' };
  }
  return { date, type, result: null };
}
