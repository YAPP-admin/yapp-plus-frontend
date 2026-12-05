/** 웹 수집 경계에서 설정·실패 분류·민감정보 제거를 검증합니다. */
import type { ErrorEvent } from '@sentry/react';
import { ApiError } from '@yapp-plus/api';
import { describe, expect, it } from 'vitest';
import { createWebEventFilter, readWebMonitoringConfig, shouldReportWebError } from './policy';

const CONFIG = {
  VITE_SENTRY_ENABLED: 'true',
  VITE_SENTRY_WEB_DSN: 'https://public@example.ingest.sentry.io/123',
  VITE_SENTRY_ENVIRONMENT: 'development',
  VITE_SENTRY_RELEASE: `web@${'a'.repeat(40)}`,
};
const ORIGIN = 'https://web.example.com';
function validConfig() {
  const config = readWebMonitoringConfig(CONFIG);
  if (!config) {
    throw new Error('시험 설정이 비활성화되었습니다.');
  }
  return config;
}

describe('수집 설정', () => {
  it('설정 없는 로컬·테스트·Preview와 명시적 비활성화는 초기화하지 않는다', () => {
    expect(readWebMonitoringConfig({})).toBeUndefined();
    expect(readWebMonitoringConfig({ ...CONFIG, VITE_SENTRY_ENABLED: 'false' })).toBeUndefined();
  });
  it('필수 값이 없거나 지원하지 않는 환경이면 예외 없이 수집을 비활성화한다', () => {
    expect(readWebMonitoringConfig(CONFIG)).toEqual({
      dsn: CONFIG.VITE_SENTRY_WEB_DSN,
      environment: 'development',
      release: CONFIG.VITE_SENTRY_RELEASE,
    });
    for (const values of [
      { VITE_SENTRY_ENVIRONMENT: 'preview' },
      { VITE_SENTRY_ENVIRONMENT: '' },
      { VITE_SENTRY_WEB_DSN: '' },
      { VITE_SENTRY_WEB_DSN: undefined },
      { VITE_SENTRY_RELEASE: '' },
      { VITE_SENTRY_ENABLED: 'tru' },
    ]) {
      expect(readWebMonitoringConfig({ ...CONFIG, ...values })).toBeUndefined();
    }
  });
});

it('일반 4xx·취소·인증 요구를 제외하고 5xx와 예상 밖 예외를 보고한다', () => {
  for (const error of [
    new ApiError(401, {}),
    new ApiError(403, {}),
    new ApiError(422, {}),
    new DOMException('취소', 'AbortError'),
    { status: 'CANCELLED' },
    { status: 'ERROR', code: 'AUTH_REQUIRED' },
  ]) {
    expect(shouldReportWebError(error, true)).toBe(false);
  }
  expect(shouldReportWebError(new ApiError(503, { secret: 'body' }), true)).toBe(true);
  expect(shouldReportWebError(new TypeError('코드 오류'), false)).toBe(true);
  expect(shouldReportWebError(new TypeError('Failed to fetch'), false)).toBe(false);
  expect(shouldReportWebError(new TypeError('코드 오류'), true)).toBe(true);
});

it('일반 메시지·진단 필드를 보존하고 민감값·중첩 데이터·동적 경로는 제거한다', () => {
  const secret =
    'private@example.com token=secret-token account=110-123-456789 {"password":"json-password","access_token":"json-token"} https://url-user:url-pass@example.com/file.js?token=url-token';
  const filename = `${ORIGIN}/assets/app-abc.js`;
  const debugId = '12345678-1234-1234-1234-123456789abc';
  const event: ErrorEvent = {
    type: undefined,
    event_id: 'a'.repeat(32),
    timestamp: 123,
    sdk: { name: 'test-sdk', version: '1.0' },
    user: { email: secret },
    request: { url: `${ORIGIN}/my/123?token=${secret}`, data: { secret } },
    message: secret,
    logentry: { message: secret },
    extra: { nested: { secret } },
    tags: { secret },
    contexts: { private: { secret } },
    breadcrumbs: [{ message: secret }],
    transaction: secret,
    fingerprint: [secret],
    exception: {
      values: [
        {
          type: 'TypeError',
          value: secret,
          mechanism: { type: 'onerror', handled: false, data: { secret } },
          stacktrace: {
            frames: [
              {
                filename: `${filename}?token=${secret}`,
                lineno: 10,
                colno: 20,
                function: secret,
                vars: { secret },
                context_line: secret,
                module_metadata: { secret },
              },
            ],
          },
        },
      ],
    },
    debug_meta: {
      images: [{ type: 'sourcemap', code_file: `${filename}?token=${secret}`, debug_id: debugId }],
    },
  };
  const filter = createWebEventFilter({
    ...validConfig(),
    pathname: () => '/my/123/private@example.com',
    online: () => true,
  });
  const result = filter(event, {
    originalException: new TypeError(secret),
    attachments: [{ filename: 'secret', data: secret }],
  });
  expect(event.message).toBe(secret);
  for (const value of [
    'private@example.com',
    'json-password',
    'json-token',
    'url-user',
    'url-pass',
    'url-token',
  ]) {
    expect(JSON.stringify(result)).not.toContain(value);
  }
  expect(result?.exception?.values?.[0]?.value).toContain('[Filtered]');
  expect(result?.sdk).toEqual(event.sdk);
  expect(result?.exception?.values?.[0]?.mechanism).toMatchObject({
    type: 'onerror',
    handled: false,
  });
  expect(result?.exception?.values?.[0]?.stacktrace?.frames).toEqual([
    expect.objectContaining({ filename, lineno: 10, colno: 20 }),
  ]);
  expect(result?.debug_meta?.images).toEqual([
    { type: 'sourcemap', code_file: filename, debug_id: debugId },
  ]);
  expect(result?.tags).toEqual({ app: 'web', runtime: 'browser', screen: '/my/:detail' });
  expect(result?.user).toBeUndefined();
  expect(result?.request).toBeUndefined();
  expect(result?.extra).toBeUndefined();
  expect(result?.breadcrumbs).toBeUndefined();
});

it('SDK로 직접 보고한 예외에도 HTTP 제외 정책을 적용한다', () => {
  const config = validConfig();
  const filter = createWebEventFilter({
    ...config,
    pathname: () => '/',
    online: () => true,
  });
  const event: ErrorEvent = { type: undefined, exception: { values: [{ type: 'Error' }] } };
  expect(filter(event, { originalException: new ApiError(401, {}) })).toBeNull();
  expect(
    filter(event, { originalException: new ApiError(503, { secret: 'body' }) })?.tags?.http_status,
  ).toBe(503);
});

it('원문 오류 메시지·외부 코드 URL·함수명·in_app·debug ID를 보존한다', () => {
  const filter = createWebEventFilter({
    ...validConfig(),
    pathname: () => '/private@example.com',
    online: () => true,
  });
  const result = filter(
    {
      type: undefined,
      exception: {
        values: [
          {
            type: 'CustomError',
            value: "Cannot read properties of undefined (reading 'name')",
            stacktrace: {
              frames: [
                {
                  filename: 'https://cdn.example/vendor.js?token=secret',
                  function: 'readMember',
                  in_app: false,
                },
                { filename: `${ORIGIN}/my/private@example.com` },
              ],
            },
          },
        ],
      },
      debug_meta: {
        images: [
          {
            type: 'sourcemap',
            code_file: 'https://cdn.example/app.js',
            debug_id: 'sdk-generated',
          },
        ],
      },
    },
    { originalException: new Error('secret') },
  );
  expect(result?.exception?.values?.[0]?.type).toBe('CustomError');
  expect(result?.exception?.values?.[0]?.value).toContain("reading 'name'");
  expect(result?.exception?.values?.[0]?.stacktrace?.frames?.[0]).toMatchObject({
    filename: 'https://cdn.example/vendor.js',
    function: 'readMember',
    in_app: false,
  });
  expect(result?.debug_meta?.images?.[0]?.debug_id).toBe('sdk-generated');
  expect(result?.tags?.screen).toBe('/:screen');
});
