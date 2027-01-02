/** 출결 상세 상태를 표시 문구로 변환하고 화면과 분석에서 쓰는 경고 기준을 정의합니다. */
import type { AttendanceHistoryItemResponse } from '@yapp-plus/api/generated';

/** 결석 횟수가 경고 배너의 표시 기준에 도달했는지 판단합니다. */
export function isAbsenceWarning(absentCount: number): boolean {
  return absentCount >= 10;
}

type AttendanceDetail = AttendanceHistoryItemResponse['attendanceDetails'][number];
const labels: Record<Exclude<AttendanceDetail, 'UNDECIDED'>, string> = {
  PRESENT: '출석',
  ABSENT: '결석',
  UNEXCUSED_ABSENT: '무단 결석',
  EXCUSED_ABSENCE: '공결',
  LATE_ONE_HOUR: '지각 1시간',
  LATE_THREE_HOUR: '지각 3시간',
  UNEXCUSED_LATE_ONE_HOUR: '무단 지각 1시간',
  UNEXCUSED_LATE_THREE_HOUR: '무단 지각 3시간',
  EARLY_LEAVE_ONE_HOUR: '조퇴 1시간',
  EARLY_LEAVE_THREE_HOUR: '조퇴 3시간',
  UNEXCUSED_EARLY_LEAVE_ONE_HOUR: '무단 조퇴 1시간',
  UNEXCUSED_EARLY_LEAVE_THREE_HOUR: '무단 조퇴 3시간',
};
const decisions = {
  PENDING: '검토중',
  REJECTED: '반려',
  NOT_SUBMITTED: '미제출',
  NOT_SELECTED: '미선택',
  APPROVED: '미확정',
};
export function attendanceLabels(item: AttendanceHistoryItemResponse) {
  const details = item.attendanceDetails.filter((detail) => detail !== 'UNDECIDED');

  if (details.length) {
    return details.map((detail) => ({ detail, label: labels[detail] }));
  }

  return [
    {
      detail: 'UNDECIDED' as const,
      label: item.staffDecisionStatus === null ? '미확정' : decisions[item.staffDecisionStatus],
    },
  ];
}
