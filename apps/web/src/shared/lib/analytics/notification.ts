/** 현재 계정의 최신 푸시 한 건만 관리한다. 확정된 계정 변경 시 업무 캐시와 함께 제거된다. */
import { queryOptions, skipToken, type QueryClient } from '@tanstack/react-query';
import type {
  NotificationOpen,
  NotificationDestination,
  MarkNotificationAnalyticsInput,
} from '@yapp-plus/app-bridge';
import { getAppBridge } from '@yapp-plus/app-bridge/web';
import { captureAnalyticsEvent } from './capture';

type State = {
  eventId: string;
  pending?: {
    destination: NotificationDestination;
    properties: Record<string, string>;
    activityId?: string;
  };
};

/** 같은 화면에서 새 탭을 받는 경우에도 목적지 컴포넌트에 알린다. */
export const notificationAnalyticsOptions = queryOptions<State>({
  queryKey: ['notification-analytics'],
  queryFn: skipToken,
  gcTime: Infinity,
});
const { queryKey } = notificationAnalyticsOptions;

async function markStage(input: MarkNotificationAnalyticsInput) {
  try {
    const bridge = getAppBridge();

    if (
      bridge.isNativeMethodAvailable('markNotificationAnalytics') &&
      bridge.store.getState().notificationOpen?.eventId === input.eventId
    ) {
      await bridge.markNotificationAnalytics(input);
    }
  } catch {
    // 이전 앱과 통신 실패 시에도 웹의 중복 방지와 탐색은 유지한다.
  }
}

function propertiesFor({ analytics: info, destination }: NotificationOpen) {
  // 탐색에서 제거된 선행 0은 비교할 때만 무시하고 분석에는 발송 원문을 쓴다.
  const postId = info?.postId;
  const matches =
    destination.type !== 'POST' || postId?.replace(/^0+/, '') === String(destination.postId);

  return {
    channel: 'push',
    ...(info?.source !== undefined && { notification_type: info.source }),
    ...(info?.settlementKind !== undefined && { settlement_kind: info.settlementKind }),
    ...(info?.reminderKind !== undefined && { reminder_kind: info.reminderKind }),
    ...(postId !== undefined && matches && { notice_id: postId }),
    ...(info?.settlementId !== undefined && { settlement_id: info.settlementId }),
    ...(info?.sessionId !== undefined && { session_id: info.sessionId }),
  };
}

/** 안정된 최상위 화면에서만 호출한다. 처리 확인 뒤에도 해당 화면이 준비될 때까지 기다린다. */
export function syncNotificationAnalytics(
  client: QueryClient,
  open: NotificationOpen | undefined,
  activityId: string,
  arrived: boolean,
) {
  let state = client.getQueryData(queryKey);

  if (open && open.eventId !== state?.eventId) {
    const { eventId, destination, analyticsStage } = open;
    const properties = propertiesFor(open);
    state = { eventId };

    if (analyticsStage !== 'viewed') {
      state.pending = { destination, properties };
    }
    client.setQueryData(queryKey, state);

    if (!analyticsStage) {
      captureAnalyticsEvent(client, { name: 'notification_opened', properties });
      void markStage({ eventId, stage: 'opened' });
    }
  }
  const pending = state?.pending;

  if (!state || !pending || pending.activityId === activityId) {
    return;
  }

  if (pending.activityId !== undefined) {
    client.setQueryData(queryKey, { eventId: state.eventId });
  } else if (arrived) {
    client.setQueryData(queryKey, { ...state, pending: { ...pending, activityId } });
  }
}

/** 새 탭이나 화면 이탈로 교체된 이전 구독은 도달을 기록할 수 없다. */
export function recordNotificationDestination(
  client: QueryClient,
  eventId: string,
  destination: NotificationDestination,
) {
  const state = client.getQueryData(queryKey);
  const pending = state?.pending;

  if (
    state?.eventId !== eventId ||
    !pending?.activityId ||
    pending.destination.type !== destination.type
  ) {
    return;
  }

  if (
    pending.destination.type === 'POST' &&
    (destination.type !== 'POST' || pending.destination.postId !== destination.postId)
  ) {
    return;
  }
  client.setQueryData(queryKey, { eventId });
  captureAnalyticsEvent(client, {
    name: 'notification_destination_viewed',
    properties: {
      ...pending.properties,
      destination: destination.type === 'POST' ? 'notice_detail' : 'alerts',
    },
  });
  void markStage({ eventId, stage: 'viewed' });
}
