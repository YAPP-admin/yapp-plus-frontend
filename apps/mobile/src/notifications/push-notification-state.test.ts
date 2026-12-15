/** 수신과 탭의 분리, 최신 대기 보존, 계정 경계에서의 폐기를 검증합니다. */
import { describe, expect, it } from 'vitest';
import { PushNotificationState } from './push-notification-state';

const message = (id: string) => ({
  data: { source: 'POST', postId: '42', postPushDeliveryId: id },
});

describe('PushNotificationState', () => {
  it('같은 메시지를 수신한 뒤 탭할 수 있고 중복 수신·탭은 무시한다', () => {
    const state = new PushNotificationState();
    expect(state.recordReceivedPush(message('a'))).toBe(true);
    expect(state.recordReceivedPush(message('a'))).toBe(false);
    expect(state.getNotificationBridgeState()).toEqual({
      notificationOpen: null,
      notificationRevision: 1,
    });
    expect(state.setPendingNotificationOpen(message('a'))).toBe(true);
    expect(state.setPendingNotificationOpen(message('a'))).toBe(false);
    expect(state.getNotificationBridgeState().notificationOpen).toEqual({
      eventId: 'notification-open-1',
      destination: { type: 'POST', postId: 42 },
      analytics: { source: 'POST', postId: '42' },
    });
  });

  it('탐색할 수 없는 공지 ID는 원문을 보존하고 알림함으로 보낸다', () => {
    const state = new PushNotificationState();
    const data = { source: 'POST', postId: 'post-42' };
    state.setPendingNotificationOpen({ data });
    expect(state.getNotificationBridgeState().notificationOpen).toMatchObject({
      destination: { type: 'ALERTS' },
      analytics: data,
    });
  });

  it.each(['CREATED', 'REMINDER'])(
    '정산 %s 탭은 알림함으로 보내고 분석 필드만 공개한다',
    (settlementKind) => {
      const state = new PushNotificationState();
      const analytics = { source: 'SETTLEMENT', settlementKind, settlementId: '007' };
      state.setPendingNotificationOpen({
        messageId: 'message',
        data: {
          ...analytics,
          notificationId: 'delivery',
          afterpartyId: '8',
          navigationTarget: 'SETTLEMENT',
          token: 'token',
          title: '제목',
          body: '본문',
        },
      });
      expect(state.getNotificationBridgeState().notificationOpen).toStrictEqual({
        eventId: 'notification-open-1',
        destination: { type: 'ALERTS' },
        analytics,
      });
    },
  );

  it('유형이 없는 새 탭에 이전 분석 정보나 중복 판별용 GENERAL을 넣지 않는다', () => {
    const state = new PushNotificationState();
    state.setPendingNotificationOpen(message('a'));
    state.setPendingNotificationOpen({ data: { notificationId: 'b' } });
    expect(state.getNotificationBridgeState().notificationOpen).toStrictEqual({
      eventId: 'notification-open-2',
      destination: { type: 'ALERTS' },
    });
  });

  it('오래된 ack나 중복 탭이 최신 대기를 지우거나 덮어쓰지 않는다', () => {
    const state = new PushNotificationState();
    state.setPendingNotificationOpen(message('a'));
    const first = state.getNotificationBridgeState().notificationOpen;
    state.setPendingNotificationOpen(message('b'));
    const latest = state.getNotificationBridgeState().notificationOpen;
    state.acknowledgeNotificationOpen(first?.eventId ?? '');
    state.setPendingNotificationOpen(message('a'));
    expect(state.getNotificationBridgeState().notificationOpen).toEqual(latest);
    state.acknowledgeNotificationOpen(latest?.eventId ?? '');
    state.acknowledgeNotificationOpen(latest?.eventId ?? '');
    expect(state.getNotificationBridgeState().notificationOpen).toBeNull();
  });

  it('계정 경계는 대기를 폐기하고 이미 처리한 발송의 늦은 콜백은 무시한다', () => {
    const state = new PushNotificationState();
    state.setPendingNotificationOpen(message('a'));
    state.clearPendingNotificationOpen();
    expect(state.setPendingNotificationOpen(message('a'))).toBe(false);
    expect(state.getNotificationBridgeState().notificationOpen).toBeNull();
    expect(state.setPendingNotificationOpen(message('b'))).toBe(true);
  });

  it('식별자가 없으면 별도 콜백을 같은 알림으로 추정하지 않는다', () => {
    const state = new PushNotificationState();
    state.setPendingNotificationOpen({});
    const first = state.getNotificationBridgeState().notificationOpen;
    state.setPendingNotificationOpen({});
    expect(state.getNotificationBridgeState().notificationOpen?.eventId).not.toBe(first?.eventId);
    state.recordReceivedPush({});
    state.recordReceivedPush({});
    expect(state.getNotificationBridgeState().notificationRevision).toBe(2);
  });
});
