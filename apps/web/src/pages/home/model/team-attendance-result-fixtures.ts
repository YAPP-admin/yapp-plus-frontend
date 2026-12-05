/** 테스트와 개발 전용 미리보기의 읽기 전용 입력입니다. 운영 결과 조회에는 사용하지 않습니다. */
import type { TeamAttendanceResult } from './team-attendance-result';

const BASE = { sessionId: 101, photoId: 203 };
const REJECTED = {
  ...BASE,
  kind: 'REJECTED',
  deadline: Date.parse('2026-11-26T18:00:00+09:00'),
  canSubmitTeamPhoto: true,
} as const;

/** 각 항목은 API·시간 경과를 흉내 내지 않는 고정 화면 상태입니다. */
export const TEAM_ATTENDANCE_RESULT_FIXTURES = [
  { label: '인증 반려', result: REJECTED },
  { label: '결석', result: { ...BASE, kind: 'ABSENT' } },
  { label: '출석 완료', result: { ...BASE, kind: 'COMPLETED' } },
  { label: '기한 종료', result: { ...REJECTED, canSubmitTeamPhoto: false } },
  {
    label: '현재 제출 불가',
    result: {
      ...REJECTED,
      canSubmitTeamPhoto: false,
      deadline: Date.parse('2099-11-26T18:00:00+09:00'),
    },
  },
] as const satisfies readonly {
  label: string;
  result: TeamAttendanceResult;
}[];
