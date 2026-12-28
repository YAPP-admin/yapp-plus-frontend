/** 소모임 목록과 상세가 함께 쓰는 주차별 인증 상태 표시입니다. */
import { Badge } from '@yapp-plus/ui';
import { WEEK_STATUS, type GatheringWeekStatus } from '../model/week-status';

export function WeekStatus({ status }: { status: GatheringWeekStatus }) {
  const { label, tone } = WEEK_STATUS[status];

  return tone === null ? (
    label
  ) : (
    <Badge variant="weak" tone={tone}>
      {label}
    </Badge>
  );
}
