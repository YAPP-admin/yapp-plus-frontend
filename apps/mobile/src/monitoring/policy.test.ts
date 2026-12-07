/** 모바일 환경 매핑·실패 분류·원인 보존과 민감 필드 제거의 앱 계약을 검증합니다. */
import { expect, it } from 'vitest';
import type { Event } from '@sentry/react-native';
import { readMonitoringConfig, scrubEvent, scrubLog, scrubSpan, shouldReportError } from './policy';

const CONFIG = {
  variant: 'production',
  dsn: 'https://public@example.invalid/1',
  development: false,
  expoGo: false,
};
it.each([
  ['dev', 'development'],
  ['production', 'production'],
])('variant %s를 %s으로 매핑한다', (variant, environment) => {
  expect(readMonitoringConfig({ ...CONFIG, variant })?.environment).toBe(environment);
});
it.each([{ development: true }, { expoGo: true }, { dsn: '' }, { variant: 'preview' }])(
  '비활성·누락 설정은 예외 없이 수집을 끈다: %o',
  (override) => {
    expect(readMonitoringConfig({ ...CONFIG, ...override })).toBeUndefined();
  },
);
it('4xx·취소·확인된 오프라인만 제외하고 코드 오류·서버 장애는 보존한다', () => {
  expect(shouldReportError(Object.assign(new Error('expired'), { status: 401 }))).toBe(false);
  expect(shouldReportError(Object.assign(new Error('failure'), { status: 503 }))).toBe(true);
  expect(shouldReportError(new DOMException('cancelled', 'AbortError'))).toBe(false);
  expect(shouldReportError(new TypeError('Network request failed'), false)).toBe(false);
  expect(shouldReportError(new TypeError('Network request failed'))).toBe(true);
  expect(shouldReportError(new TypeError('Unexpected property'), false)).toBe(true);
});
it('JS 이벤트의 원인·외부 스택·release/dist는 보존하고 사용자 ID 외 민감 정보는 제거한다', () => {
  const event: Event = {
    release: 'org.yapp.yappplus@1.0.12+9',
    dist: '9',
    user: { id: '42', email: 'privacy@example.invalid', ip_address: '127.0.0.1' },
    request: { url: 'https://api.example.invalid/private?token=secret' },
    extra: { body: 'private-body' },
    tags: { retry_count: 2, accessToken: 'private-token' },
    contexts: {
      device: { family: 'iPhone', name: 'private-name', id: 'private-id' },
      trace: {
        trace_id: 'trace',
        span_id: 'span',
        data: { 'url.full': 'https://api.example.invalid/users/42?token=secret' },
      },
      custom: { photo: 'private-photo' },
    },
    breadcrumbs: [
      { category: 'console', message: 'private-body' },
      {
        category: 'http',
        data: {
          method: 'GET',
          status_code: 503,
          url: 'https://api.example.invalid/users/42?token=secret',
          body: 'private-body',
        },
      },
    ],
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Cannot read value privacy@example.invalid token=secret',
          stacktrace: {
            frames: [
              {
                filename: 'https://cdn.example.invalid/module.js?token=secret',
                function: 'loadData',
                lineno: 17,
                vars: { body: 'private-body' },
              },
            ],
          },
        },
      ],
    },
  };
  const hint = { attachments: [{ filename: 'private.txt', data: 'private-body' }] };
  const result = scrubEvent(event, hint);
  expect(result).toMatchObject({
    release: event.release,
    dist: '9',
    user: { id: '42' },
    tags: { retry_count: 2 },
    contexts: { device: { family: 'iPhone' }, trace: { trace_id: 'trace' } },
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Cannot read value [Filtered] [Filtered]',
          stacktrace: {
            frames: [
              {
                filename: 'https://cdn.example.invalid/module.js',
                function: 'loadData',
                lineno: 17,
              },
            ],
          },
        },
      ],
    },
  });
  expect(hint.attachments).toEqual([]);
  expect(JSON.stringify(result)).not.toMatch(/private-|privacy@|secret|127\.0\.0\.1|users\/42/);
  expect(result?.breadcrumbs).toEqual([
    {
      category: 'http',
      message: undefined,
      data: { method: 'GET', status_code: 503, url: '/api/:path' },
    },
  ]);
});
it('span·로그의 측정값·trace 연결을 보존하고 민감 속성과 URL을 정제한다', () => {
  const span = scrubSpan({
    trace_id: 'trace',
    span_id: 'span',
    start_timestamp: 1,
    timestamp: 2,
    description: 'GET https://api.example.invalid/users/42?token=secret',
    data: {
      'http.status_code': 503,
      'url.full': 'https://api.example.invalid/users/42?token=secret',
      'request.body': 'private-body',
      'user.id': '42',
    },
  });
  expect(span).toMatchObject({
    trace_id: 'trace',
    start_timestamp: 1,
    timestamp: 2,
    description: '/api/:path',
    data: { 'http.status_code': 503, 'user.id': '42' },
  });
  expect(JSON.stringify(span)).not.toMatch(/secret|private|users\/42/);
  const log = scrubLog({
    level: 'info',
    message: 'upload failed token=secret',
    attributes: { operation: 'upload', elapsed_ms: 8, authorization: 'secret' },
  });
  expect(log).toMatchObject({
    message: 'upload failed [Filtered]',
    attributes: { operation: 'upload', elapsed_ms: 8 },
  });
  expect(log?.attributes).not.toHaveProperty('authorization');
});
