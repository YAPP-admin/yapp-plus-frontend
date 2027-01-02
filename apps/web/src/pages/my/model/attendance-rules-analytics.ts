/** 마이페이지에서 출석 규칙을 열 때의 기록을 Dialog 렌더링과 분리합니다. */
import { useQueryClient } from '@tanstack/react-query';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';

type AttendanceRulesViewedEvent = {
  name: 'attendance_rules_viewed';
  properties: { source: 'my' };
};

function createAttendanceRulesViewedEvent(): AttendanceRulesViewedEvent {
  return { name: 'attendance_rules_viewed', properties: { source: 'my' } };
}

/** Dialog의 onOpenChange에 연결해 열릴 때마다 한 번 기록합니다. */
export function useAttendanceRulesAnalytics() {
  const client = useQueryClient();

  return (open: boolean) => {
    if (open) {
      captureAnalyticsEvent(client, createAttendanceRulesViewedEvent());
    }
  };
}
