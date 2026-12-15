/** 출석 내역의 점수 조회 결과와 경고 판정을 화면 노출 이벤트에 연결합니다. */
import type { MyAttendanceScoreResponse } from '@yapp-plus/api/generated';
import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { isAbsenceWarning } from './attendance-status';

type AttendanceScoreInput = Pick<MyAttendanceScoreResponse, 'totalScore' | 'absentCount'>;
type MyAttendanceViewedEvent = {
  name: 'my_attendance_viewed';
  properties: { total_score: number; absence_count: number; is_warning: boolean };
};

/** 서버가 제공한 점수와 결석 횟수에 화면과 동일한 경고 기준을 적용합니다. */
export function createMyAttendanceViewedEvent(
  score: AttendanceScoreInput,
): MyAttendanceViewedEvent {
  return {
    name: 'my_attendance_viewed',
    properties: {
      total_score: score.totalScore,
      absence_count: score.absentCount,
      is_warning: isAbsenceWarning(score.absentCount),
    },
  };
}

/** 점수가 제공되지 않으면 null을 전달합니다. 출석 내역 목록의 조회 상태와는 독립적입니다. */
export function useMyAttendanceExposure(score: AttendanceScoreInput | null) {
  useScreenExposure(score === null ? null : () => createMyAttendanceViewedEvent(score));
}
