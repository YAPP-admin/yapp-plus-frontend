/** 서버 활성화·예상 실패 제외·개인정보 정제와 진단 정보 보존을 검증합니다. */
import { expect, it } from 'vitest';
import { ApiError } from '@yapp-plus/api';
import { createServerOptions } from './server-options';
import { shouldReportServerError } from './server-policy';

const ENV = {
  SENTRY_ENABLED: 'true',
  SENTRY_ENVIRONMENT: 'development',
  SENTRY_RELEASE: 'admin@test',
  SENTRY_ADMIN_DSN: 'https://public@example.invalid/1',
};

it.each([
  {},
  { ...ENV, SENTRY_ENABLED: 'false' },
  { ...ENV, SENTRY_ENVIRONMENT: 'preview' },
  { ...ENV, SENTRY_ADMIN_DSN: '' },
  { ...ENV, SENTRY_RELEASE: '' },
])('불완전한 설정은 수집하지 않는다', (env) => {
  expect(createServerOptions(env, 'node')).toEqual({ enabled: false });
});

it.each(['development', 'production'])(
  '개발·운영을 명시적으로 구분하고 tracing을 100% 수집한다: %s',
  (environment) => {
    expect(createServerOptions({ ...ENV, SENTRY_ENVIRONMENT: environment }, 'node')).toMatchObject({
      enabled: true,
      environment,
      tracesSampleRate: 1,
      tracePropagationTargets: [],
    });
  },
);

it.each([
  [400, false],
  [401, false],
  [403, false],
  [404, false],
  [500, true],
  [503, true],
])('API 상태 %s를 분류한다', (status, report) => {
  expect(shouldReportServerError(new ApiError(status, { private: 'body' }))).toBe(report);
  expect(shouldReportServerError(new Response(null, { status }))).toBe(report);
});
it('취소를 제외하고 서버의 네트워크·코드 오류는 유지한다', () => {
  expect(shouldReportServerError(new DOMException('cancelled', 'AbortError'))).toBe(false);
  expect(shouldReportServerError(new TypeError('Failed to fetch'))).toBe(true);
});

function activeOptions() {
  const options = createServerOptions(ENV, 'cloudflare');
  if (!options.enabled) {
    throw new Error('활성 fixture 설정 오류');
  }
  return options;
}

it('오류의 진단·외부 스택·debug ID는 보존하고 민감값·본문·회원 부가정보는 제외한다', () => {
  const options = activeOptions();
  const event = options.beforeSend?.(
    {
      type: undefined,
      message: '결제 실패 privacy@example.invalid Bearer fake-secret',
      request: {
        url: 'https://admin.invalid/members/123?token=fake',
        headers: { cookie: 'secret' },
      },
      extra: { body: 'private' },
      user: { id: 'internal-7', email: 'privacy@example.invalid' },
      tags: { operation: 'roster.load', authorization: 'secret' },
      exception: {
        values: [
          {
            type: 'TypeError',
            value: '원인 유지',
            stacktrace: {
              frames: [
                {
                  filename: 'https://external.invalid/code.js?token=fake',
                  function: 'loadRoster',
                  lineno: 42,
                  vars: { body: 'private' },
                },
              ],
            },
          },
        ],
      },
      debug_meta: {
        images: [
          {
            type: 'sourcemap',
            debug_id: 'test-debug-id',
            code_file: 'https://external.invalid/code.js',
          },
        ],
      },
    },
    {},
  );
  expect(event).toMatchObject({
    message: '결제 실패 [Filtered] Bearer [Filtered]',
    user: { id: 'internal-7' },
    tags: { app: 'admin', runtime: 'cloudflare', operation: 'roster.load' },
    exception: {
      values: [
        {
          value: '원인 유지',
          stacktrace: {
            frames: [
              { filename: 'https://external.invalid/code.js', lineno: 42, function: 'loadRoster' },
            ],
          },
        },
      ],
    },
    debug_meta: { images: [{ debug_id: 'test-debug-id' }] },
  });
  expect(event?.request).toBeUndefined();
  expect(event?.extra).toBeUndefined();
  expect(event?.user?.email).toBeUndefined();
  expect(event?.tags?.authorization).toBeUndefined();
  expect(
    options.beforeSend?.({ type: undefined }, { originalException: new ApiError(401, null) }),
  ).toBeNull();
});

it('span·로그는 별도로 정제하고 측정값과 trace 연결은 유지한다', () => {
  const options = activeOptions();
  const span = options.beforeSendSpan?.({
    status: 'ok',
    is_segment: true,
    name: 'GET https://api.invalid/api/members/123?token=fake',
    links: [
      {
        trace_id: 'linked-trace',
        span_id: 'linked-span',
        attributes: { 'request.body': 'private', operation: 'load' },
      },
    ],
    trace_id: 'trace',
    span_id: 'span',
    start_timestamp: 1,
    end_timestamp: 2,
    attributes: {
      'http.url': 'https://api.invalid/api/members/123?token=fake',
      'http.request.header.x-custom': 'secret',
      'user.email': 'privacy@example.invalid',
      'user.id': 'internal-7',
      'http.response.status_code': 503,
    },
  });
  expect(span).toMatchObject({
    name: '/api/:path',
    trace_id: 'trace',
    span_id: 'span',
    attributes: {
      'http.url': '/api/:path',
      'user.id': 'internal-7',
      'http.response.status_code': 503,
    },
  });
  expect(span?.links).toEqual([
    { trace_id: 'linked-trace', span_id: 'linked-span', attributes: { operation: 'load' } },
  ]);
  expect(span?.attributes).not.toHaveProperty('user.email');
  expect(span?.attributes).not.toHaveProperty('http.request.header.x-custom');
  const log = options.beforeSendLog?.({
    level: 'info',
    message: '조회 실패 token=fake',
    attributes: { 'request.body': 'private', duration_ms: 12 },
  });
  expect(log).toMatchObject({
    message: '조회 실패 [Filtered]',
    attributes: { duration_ms: 12 },
  });
  expect(log?.attributes).not.toHaveProperty('request.body');
});

it('Nitro 시작 코드와 SSR 번들의 ApiError 클래스가 달라도 인증 만료를 제외한다', () => {
  const error = Object.assign(new Error('API 요청 실패 (HTTP 401)'), {
    name: 'ApiError',
    status: 401,
  });
  expect(shouldReportServerError(error)).toBe(false);
  expect(shouldReportServerError(Object.assign(new Error('코드 오류'), { status: 401 }))).toBe(
    true,
  );
});
