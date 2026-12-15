/** 일정 탭의 노출 계약을 정의하고 활성·전면 구간은 공용 훅에 맡깁니다. */
import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';

type ScheduleTabViewedEvent = { name: 'schedule_tab_viewed' };

function createScheduleTabViewedEvent(): ScheduleTabViewedEvent {
  return { name: 'schedule_tab_viewed' };
}

/** 조회가 성공한 목록에서 호출하며 정상 빈 목록도 노출에 포함합니다. */
export function useScheduleTabExposure() {
  useScreenExposure(createScheduleTabViewedEvent);
}
