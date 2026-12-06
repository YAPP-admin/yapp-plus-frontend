/** 각 관측 경로의 민감값 제거와 진단 정보 보존을 검증합니다. */
import { expect, it } from 'vitest';
import { scrubReplayEvent, scrubReplayMetadata, scrubWebLog, scrubWebSpan } from './observability';
import { normalizeMonitoringUrl, scrubWebBreadcrumb } from './policy';

it('네트워크·탐색 이력은 경로·상태만 남기고 콘솔·DOM 원문은 버린다', () => {
  expect(normalizeMonitoringUrl('/my/123?token=secret#private')).toBe('/my/:detail');
  for (const url of [
    'https://api.example/api/sessions/123/team-attendance-photos?token=secret',
    '/api/new-resource/private-user#private',
    '/api/users/users',
    '/api',
  ]) {
    expect(normalizeMonitoringUrl(url)).toBe('/api/:path');
  }
  expect(scrubWebBreadcrumb({ category: 'console', message: 'private' })).toBeNull();
  expect(scrubWebBreadcrumb({ category: 'ui.click', message: 'private' })).toBeNull();
  expect(
    scrubWebBreadcrumb({
      category: 'navigation',
      data: { from: '/my/123', to: '/schedule?token=secret', body: 'private' },
    })?.data,
  ).toEqual({ from: '/my/:detail', to: '/schedule' });
  expect(
    scrubWebBreadcrumb({
      category: 'fetch',
      data: {
        url: '/api/users/123?token=secret',
        status_code: 503,
        method: 'GET',
        response: 'private',
      },
    })?.data,
  ).toEqual({ url: '/api/:path', status_code: 503, method: 'GET' });
});
it('span·로그는 새 진단 속성·연결을 보존하고 사용자 속성·본문을 제거한다', () => {
  const result = scrubWebSpan({
    trace_id: 'a'.repeat(32),
    span_id: 'a'.repeat(16),
    name: 'GET /my/123?token=secret',
    start_timestamp: 1,
    end_timestamp: 2,
    status: 'ok',
    is_segment: true,
    links: [{ trace_id: 'b'.repeat(32), span_id: 'b'.repeat(16) }],
    attributes: {
      'http.response.status_code': 200,
      'sentry.profiler_id': 'a'.repeat(32),
      'custom.retry_count': 2,
      'http.response.body.size': 512,
      accountNumber: 'private-account',
      phoneNumber: 'private-phone',
      'user.email': 'private@example.com',
      body: { private: true },
    },
  });
  expect(result?.name).toBe('/my/:detail');
  expect(result?.links).toHaveLength(1);
  expect(result?.attributes).toEqual({
    'http.response.status_code': 200,
    'sentry.profiler_id': 'a'.repeat(32),
    'custom.retry_count': 2,
    'http.response.body.size': 512,
  });
  expect(
    scrubWebLog({
      level: 'info',
      message: '일정 조회 완료 token=private-token',
      attributes: {
        operation: 'schedule.load',
        'cache.hit': true,
        'user.id': 'private-user',
        body: 'private',
      },
    }),
  ).toMatchObject({
    message: '일정 조회 완료 [Filtered]',
    attributes: { operation: 'schedule.load', 'cache.hit': true, 'user.id': 'private-user' },
  });
});
it('Replay 메타데이터·추가 이벤트는 공식 hook에서 정제한다', () => {
  const metadata = {
    type: 'replay_event' as const,
    user: { id: 'private-user' },
    extra: { body: 'private-body' },
    urls: ['/my/123?token=private-token'],
    segment_names: ['/my/123?token=private-token'],
  };
  const result = scrubReplayMetadata(metadata);
  expect(result).toMatchObject({
    urls: ['/my/:detail'],
    segment_names: ['/my/:detail'],
    user: { id: 'private-user' },
    extra: undefined,
  });
  expect(scrubReplayMetadata({ message: '일반 오류' })).toEqual({ message: '일반 오류' });
  expect(
    scrubReplayEvent({
      type: 5,
      timestamp: 1,
      data: {
        tag: 'breadcrumb',
        payload: { timestamp: 1, type: 'default', category: 'console', message: 'private' },
      },
    }),
  ).toBeNull();
  const network = scrubReplayEvent({
    type: 5,
    timestamp: 1,
    data: {
      tag: 'performanceSpan',
      payload: {
        op: 'resource.fetch',
        description: '/api/users/123?token=private-token',
        startTimestamp: 1,
        endTimestamp: 2,
        data: { method: 'GET', statusCode: 503, requestBodySize: 512, body: 'private-body' },
      },
    },
  });
  expect(network?.data.payload).toEqual({
    op: 'resource.fetch',
    description: '/api/:path',
    startTimestamp: 1,
    endTimestamp: 2,
    data: { method: 'GET', statusCode: 503, requestBodySize: 512 },
  });
});

it('Replay 성능 상세값은 URL이 아닌 설명과 함께 보존한다', () => {
  const event = {
    type: 5 as const,
    timestamp: 1,
    data: {
      tag: 'performanceSpan' as const,
      payload: {
        op: 'largest-contentful-paint',
        description: 'LCP',
        startTimestamp: 1,
        endTimestamp: 2,
        data: { value: 1200, rating: 'good' },
      },
    },
  };
  expect(scrubReplayEvent(event)).toEqual(event);
});
