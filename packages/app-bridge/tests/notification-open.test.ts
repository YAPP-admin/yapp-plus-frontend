/** 웹에 노출하는 탐색·확인·갱신 계약의 신뢰 경계를 검증합니다. */
import { describe, expect, it } from 'vitest';
import {
  notificationOpenSchema,
  acknowledgeNotificationOpenInputSchema,
  notificationRevisionSchema,
} from '../src/index';

describe('알림 탐색 계약', () => {
  it('분석 정보가 없는 이전 앱의 요청을 수용하고 원문 본문은 제거한다', () => {
    expect(
      notificationOpenSchema.parse({
        eventId: 'open-1',
        destination: { type: 'POST', postId: 1 },
        body: '본문',
      }),
    ).toEqual({ eventId: 'open-1', destination: { type: 'POST', postId: 1 } });
  });

  it('새 유형과 대상 문자열을 보존하고 잘못된 자료형과 허용하지 않은 속성은 제외한다', () => {
    const open = notificationOpenSchema.parse({
      eventId: 'open-2',
      destination: { type: 'ALERTS' },
      analytics: {
        source: 'NEW_SOURCE',
        reminderKind: 'NEW_KIND',
        sessionId: 'session-01',
        settlementId: 7,
        settlementKind: null,
        postId: ['42'],
        body: '본문',
        notificationId: 'delivery',
      },
    });
    expect(open).toEqual({
      eventId: 'open-2',
      destination: { type: 'ALERTS' },
      analytics: { source: 'NEW_SOURCE', reminderKind: 'NEW_KIND', sessionId: 'session-01' },
    });
  });

  it.each([null, 'POST', [], { source: 1 }])(
    '분석 정보 오류가 탐색을 막지 않는다: %j',
    (analytics) => {
      const request = { eventId: 'open-3', destination: { type: 'POST', postId: 3 } };
      expect(notificationOpenSchema.parse({ ...request, analytics })).toEqual(request);
    },
  );

  it.each([
    { eventId: '', destination: { type: 'ALERTS' } },
    { eventId: 'open-1', destination: { type: 'URL', url: 'https://example.com' } },
    { eventId: 'open-1', destination: { type: 'POST', postId: '1' } },
    { eventId: 'open-1', destination: { type: 'POST', postId: 0 } },
    { eventId: 'open-1', destination: { type: 'POST', postId: Number.MAX_SAFE_INTEGER + 1 } },
  ])('잘못된 탐색 이벤트를 거부한다: %j', (input) => {
    expect(notificationOpenSchema.safeParse(input).success).toBe(false);
  });

  it('확인은 비어 있지 않은 이벤트 ID, revision은 음수가 아닌 안전한 정수만 허용한다', () => {
    expect(acknowledgeNotificationOpenInputSchema.safeParse({ eventId: '' }).success).toBe(false);
    expect(acknowledgeNotificationOpenInputSchema.parse({ eventId: 'open-1' })).toEqual({
      eventId: 'open-1',
    });
    expect(notificationRevisionSchema.parse(0)).toBe(0);
    for (const value of [-1, 0.5, '1', Number.MAX_SAFE_INTEGER + 1]) {
      expect(notificationRevisionSchema.safeParse(value).success).toBe(false);
    }
  });
});
