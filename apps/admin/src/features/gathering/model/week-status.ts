/** 소모임 주차별 인증 상태의 화면 문구와 색입니다. */
import type { AdminGatheringCertificationResponse } from '@yapp-plus/api/generated';

export type GatheringWeekStatus = AdminGatheringCertificationResponse['currentWeekStatus'];

/** tone이 null인 상태는 아직 결과가 아니므로 배지 없이 글자로만 표시합니다. */
export const WEEK_STATUS = {
  COMPLETED: { label: '완료', tone: 'positive' },
  IN_PROGRESS: { label: '진행 중', tone: null },
  NOT_CERTIFIED: { label: '미인증', tone: 'critical' },
} as const satisfies Record<GatheringWeekStatus, { label: string; tone: string | null }>;
