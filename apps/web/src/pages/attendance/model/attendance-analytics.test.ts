/** 점수와 결석 횟수가 0인 경우를 포함해 출석 내역의 허용 속성을 검증합니다. */
import { expect, it } from 'vitest';
import { scoreFixture } from '@/mocks/member-attendance-handlers';
import { createMyAttendanceViewedEvent } from './attendance-analytics';

it.each([
  { totalScore: 0, absentCount: 0, warning: false },
  { totalScore: 92, absentCount: 9, warning: false },
  { totalScore: 92, absentCount: 10, warning: true },
])(
  '총점 $totalScore, 결석 $absentCount회의 노출 속성을 구성한다',
  ({ totalScore, absentCount, warning }) => {
    expect(createMyAttendanceViewedEvent({ ...scoreFixture, totalScore, absentCount })).toEqual({
      name: 'my_attendance_viewed',
      properties: { total_score: totalScore, absence_count: absentCount, is_warning: warning },
    });
  },
);
