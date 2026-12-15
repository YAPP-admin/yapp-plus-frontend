/** 공지의 이동 경로와 인앱 알림의 수집 속성을 구분합니다. */
import { fakeUserNotificationListItemResponse } from '@yapp-plus/api/generated/faker';
import { expect, it } from 'vitest';
import { createInAppNotificationOpenedEvent } from './alerts-analytics';
import type { NoticeAlert } from './alerts-display';

it('공지 ID와 알림 본문, 발송일은 제외하고 알림 자체의 ID를 문자열로 기록한다', () => {
  const item: NoticeAlert = {
    ...fakeUserNotificationListItemResponse(),
    id: 3,
    type: 'POST',
    postId: 2,
    content: '공지 안내',
    sentDate: '2026-11-07',
  };
  expect(createInAppNotificationOpenedEvent(item)).toEqual({
    name: 'notification_opened',
    properties: { channel: 'in_app', notification_id: '3', notification_type: 'POST' },
  });
});
