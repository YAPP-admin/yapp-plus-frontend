/** 푸시 분석의 허용 속성, 목적지 일치와 요청별 수명을 검증한다. */
import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { configureAnalyticsCapture, type AnalyticsEvent } from './capture';
import { recordNotificationDestination, syncNotificationAnalytics } from './notification';

const post = { type: 'POST' as const, postId: 42 };
const open = { eventId: '1', destination: post, analytics: { source: 'POST', postId: '0042' } };

function setup() {
  const client = new QueryClient();
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => {
    events.push(event);
  });

  return { client, events };
}

it('발송 원문을 보존하고 준비된 공지에 한 번만 도달한다', () => {
  const { client, events } = setup();
  syncNotificationAnalytics(client, open, 'home', false);
  recordNotificationDestination(client, '1', post);
  syncNotificationAnalytics(client, open, 'notice', true);
  recordNotificationDestination(client, '1', { type: 'POST', postId: 41 });
  expect(events).toHaveLength(1);
  recordNotificationDestination(client, '1', post);
  recordNotificationDestination(client, '1', post);
  const properties = { channel: 'push', notification_type: 'POST', notice_id: '0042' };
  expect(events).toEqual([
    { name: 'notification_opened', properties },
    {
      name: 'notification_destination_viewed',
      properties: { ...properties, destination: 'notice_detail' },
    },
  ]);
});

it('탐색 대상과 다른 분석 공지 ID는 두 이벤트에서 제외한다', () => {
  const { client, events } = setup();
  syncNotificationAnalytics(client, { ...open, analytics: { postId: '3' } }, 'notice', true);
  recordNotificationDestination(client, '1', post);
  expect(events.map((e) => e.properties)).toEqual([
    { channel: 'push' },
    { channel: 'push', destination: 'notice_detail' },
  ]);
});

it('재생성 시 열기만 기록된 탭은 도달부터 이어서 기록한다', () => {
  const { client, events } = setup();
  syncNotificationAnalytics(client, { ...open, analyticsStage: 'opened' }, 'notice', true);
  recordNotificationDestination(client, '1', post);
  expect(events.map((e) => e.name)).toEqual(['notification_destination_viewed']);
});

it('같은 화면의 새 탭과 화면 이탈은 이전 도달 대기를 폐기한다', () => {
  const { client, events } = setup();
  syncNotificationAnalytics(client, open, 'notice', true);
  syncNotificationAnalytics(client, { ...open, eventId: '2' }, 'notice', true);
  recordNotificationDestination(client, '1', post);
  syncNotificationAnalytics(client, undefined, 'home', false);
  recordNotificationDestination(client, '2', post);
  expect(events.map((e) => e.name)).toEqual(['notification_opened', 'notification_opened']);
});

it('분석 전송 오류는 요청을 막지 않는다', () => {
  const client = new QueryClient();
  const capture = vi.fn<() => void>(() => {
    throw new Error('failed');
  });
  configureAnalyticsCapture(client, capture);
  syncNotificationAnalytics(client, open, 'notice', true);
  recordNotificationDestination(client, '1', post);
  expect(capture).toHaveBeenCalledTimes(2);
});
