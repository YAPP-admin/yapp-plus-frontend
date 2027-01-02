/** 알림함에서 공지로 이동하는 클릭만 기록합니다. 푸시 도달 추적은 별도로 유지합니다. */
import { useQueryClient } from '@tanstack/react-query';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import type { NoticeAlert } from './alerts-display';

type InAppNotificationOpenedEvent = {
  name: 'notification_opened';
  properties: {
    channel: 'in_app';
    notification_id: string;
    notification_type: 'POST';
  };
};

/** 알림 자체의 ID를 사용하며 날짜만 있는 발송일로 경과 시간을 추정하지 않습니다. */
export function createInAppNotificationOpenedEvent(
  item: NoticeAlert,
): InAppNotificationOpenedEvent {
  return {
    name: 'notification_opened',
    properties: {
      channel: 'in_app',
      notification_id: String(item.id),
      notification_type: item.type,
    },
  };
}

/** 목록에서 한 번 호출하고 반환된 함수를 이동 가능한 항목의 클릭에 연결합니다. */
export function useInAppNotificationAnalytics() {
  const client = useQueryClient();

  return (item: NoticeAlert) => {
    captureAnalyticsEvent(client, createInAppNotificationOpenedEvent(item));
  };
}
