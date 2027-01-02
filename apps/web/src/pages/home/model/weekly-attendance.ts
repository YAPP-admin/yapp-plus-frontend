/** 홈 달력과 결과 버튼이 공유할 표시만 선택하고 인증·제출 권한은 원본 세션에 남긴다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';

/** 표시할 판정이 없을 때는 기존 일정과 출석 진입 동작을 사용한다. */
export type WeeklyAttendanceSession = Pick<CurrentWeekSessionDetailResponse, 'date' | 'type'> & {
  result: 'present' | 'late' | 'absent' | null;
};

/** 서버 판정을 우선하며 판정이 없거나 레거시 공결이면 기존 인증 상태를 유지한다. */
export function getWeeklyAttendanceSession(
  session: CurrentWeekSessionDetailResponse | null,
): WeeklyAttendanceSession | null {
  if (!session) {
    return null;
  }
  const { date, type, attendanceStatus, attendanceDisplayStatus } = session;

  if (attendanceDisplayStatus === 'LATE' || attendanceDisplayStatus === 'LATE_AND_EARLY_LEAVE') {
    return { date, type, result: 'late' };
  }

  if (attendanceDisplayStatus === 'ABSENT') {
    return { date, type, result: 'absent' };
  }

  if (attendanceDisplayStatus === 'PRESENT' || attendanceDisplayStatus === 'EARLY_LEAVE') {
    return { date, type, result: 'present' };
  }

  if (attendanceStatus === 'CHECKED_IN') {
    return { date, type, result: 'present' };
  }

  if (attendanceStatus === 'ABSENT') {
    return { date, type, result: 'absent' };
  }

  return { date, type, result: null };
}
