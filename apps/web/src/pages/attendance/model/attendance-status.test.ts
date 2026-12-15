import { expect, it } from 'vitest';
import type { AttendanceHistoryItemResponse } from '@yapp-plus/api/generated';
import { attendanceLabels, isAbsenceWarning } from './attendance-status';

it('결석 10회를 넘어도 경고를 유지한다', () => {
  expect(isAbsenceWarning(11)).toBe(true);
});

const item = { sessionId: 1, sessionName: '세션' };
it.each<[AttendanceHistoryItemResponse['attendanceDetails'], string]>([
  [['PRESENT'], '출석'],
  [['ABSENT'], '결석'],
  [['UNEXCUSED_ABSENT'], '무단 결석'],
  [['EXCUSED_ABSENCE'], '공결'],
  [['LATE_ONE_HOUR', 'UNEXCUSED_EARLY_LEAVE_THREE_HOUR'], '지각 1시간 · 무단 조퇴 3시간'],
])('확정 출결 %s가 운영진 판단보다 우선한다', (attendanceDetails, label) => {
  expect(
    attendanceLabels({ ...item, attendanceDetails, staffDecisionStatus: 'REJECTED' })
      .map((entry) => entry.label)
      .join(' · '),
  ).toBe(label);
});
it.each<[AttendanceHistoryItemResponse['staffDecisionStatus'], string]>([
  ['PENDING', '검토중'],
  ['REJECTED', '반려'],
  ['NOT_SUBMITTED', '미제출'],
  ['NOT_SELECTED', '미선택'],
  ['APPROVED', '미확정'],
  [null, '미확정'],
])('미확정 출결의 운영진 판단 %s를 표시한다', (staffDecisionStatus, label) => {
  expect(
    attendanceLabels({ ...item, attendanceDetails: ['UNDECIDED'], staffDecisionStatus })[0]?.label,
  ).toBe(label);
});
