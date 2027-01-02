/** 조회가 완료된 화면의 활성·전면 상태를 푸시 도달 분석에 연결한다. */
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationDestination } from '@yapp-plus/app-bridge';
import { useScreenActiveContext } from '../screen-activity';
import { observeAppForeground } from './foreground';
import { notificationAnalyticsOptions, recordNotificationDestination } from './notification';

/** 같은 화면이 열린 상태에서 다시 받은 푸시도 실제 활성 상태일 때 기록한다. */
export function useNotificationDestination(destination: NotificationDestination) {
  const client = useQueryClient();
  const active = useScreenActiveContext();
  const { data } = useQuery(notificationAnalyticsOptions);
  const postId = destination.type === 'POST' ? destination.postId : undefined;
  useEffect(() => {
    if (!active || !data?.pending?.activityId) {
      return undefined;
    }

    return observeAppForeground((foreground) => {
      if (foreground) {
        recordNotificationDestination(
          client,
          data.eventId,
          postId === undefined ? { type: 'ALERTS' } : { type: 'POST', postId },
        );
      }
    });
  }, [active, client, data, postId]);
}
