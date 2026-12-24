/** SDK 전송 데이터에서 실행 환경과 진단 속성, 세션의 회원 연결을 확인합니다. */
import * as Sentry from '@sentry/react';
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { find9 } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { getNativeSession, nativeSessionQueryKey } from '@/features/auth';
import { apiBaseUrl, server } from '@/mocks/server';
import { afterEach, expect, it, vi } from 'vitest';
import { initializeWebMonitoring, reportWebError } from './index';
import { bindWebMonitoringUser } from './user';

const { envelopes, getSession } = vi.hoisted(() => {
  const collected: [unknown, [{ type: string }, unknown][]][] = [];

  return { envelopes: collected, getSession: vi.fn<() => Promise<unknown>>() };
});
vi.mock('@yapp-plus/app-bridge/web', () => ({ getAppBridge: () => ({ getSession }) }));
vi.mock('@sentry/react', async (importOriginal) => {
  const sdk = await importOriginal<typeof Sentry>();

  return {
    ...sdk,
    init: (options: Parameters<typeof Sentry.init>[0]) =>
      sdk.init({
        ...options,
        transport: () => ({
          send: (envelope: [unknown, [{ type: string }, unknown][]]) => {
            envelopes.push(envelope);

            return Promise.resolve({ statusCode: 200 });
          },
          flush: () => Promise.resolve(true),
        }),
      }),
  };
});
afterEach(async () => {
  await Sentry.getReplay()?.stop();
  await Sentry.close(1000);
  Sentry.setUser(null);
  Sentry.getCurrentScope().setExtras({});
  Sentry.getCurrentScope().clearAttachments();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('실제 SDK가 WebView 속성, API 진단과 세션별 회원 ID를 전송한다', async () => {
  vi.stubGlobal(
    'navigator',
    Object.create(navigator, {
      userAgent: { value: 'Safari YAPPPlusWebView' },
    }),
  );
  window.history.replaceState(null, '', '/my');
  initializeWebMonitoring({
    VITE_SENTRY_ENABLED: 'true',
    VITE_SENTRY_ENVIRONMENT: 'development',
    VITE_SENTRY_RELEASE: `web@${'a'.repeat(40)}`,
    VITE_SENTRY_WEB_DSN: 'https://public@example.ingest.sentry.io/123',
  });
  let rpcTime = 100;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => rpcTime);
  getSession.mockImplementationOnce(() => {
    rpcTime += 75;

    return Promise.resolve({
      status: 'SIGNED_IN',
      reviewTransition: 'NONE',
      session: {
        userId: 80702,
        sessionId: 'private-rpc-session',
        accessToken: 'private-rpc-token',
        expiresAt: 999999,
        tokenVersion: 1,
      },
    });
  });

  try {
    await expect(getNativeSession()).resolves.toMatchObject({ status: 'SIGNED_IN' });
  } finally {
    clock.mockRestore();
  }

  const client = new QueryClient();
  const stop = bindWebMonitoringUser(client);
  client.setQueryData(nativeSessionQueryKey, { status: 'REVIEW_REQUIRED', userId: 202 });
  Sentry.setTag('feature', 'schedule');
  Sentry.setContext('cache', { hit: true });
  Sentry.setExtra('retry_count', 2);
  const photo = 'https://storage.test/gathering-post-uploads/private-photo?X-Amz-Signature=private';
  Sentry.addBreadcrumb({ category: 'fetch', data: { url: photo } });
  Sentry.startSpan({ name: photo, op: 'http.client' }, () => undefined);
  Sentry.addBreadcrumb({
    category: 'console',
    message: 'schedule.retry',
    data: { arguments: ['schedule.retry', 2] },
  });
  Sentry.logger.info('일정 조회 성공', { operation: 'schedule.load' });
  Sentry.metrics.count('schedule.load', 1);
  Sentry.startSpan(
    {
      name: '일정 조회',
      op: 'ui.action',
      attributes: { 'http.response.status_code': 200 },
    },
    () => undefined,
  );
  Sentry.startSpan({ name: '/assets/schedule-abc.js', op: 'resource.script' }, () => undefined);
  Sentry.captureSession();
  const error = new Error('readMember failed', {
    cause: new TypeError('원인 속성 오류'),
  });
  error.stack = `Error: readMember failed\n    at render (${window.location.origin}/assets/app.js:12:34)`;
  reportWebError(error);
  Sentry.captureException(error);
  reportWebError(new ApiError(401, {}));
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
      HttpResponse.json({ generationId: 1, generationNumber: 1, sessions: [null] }),
    ),
  );
  const invalid = await find9({
    throwOnError: false,
    responseTransformer: (value) => z.object({ sessions: z.array(z.string()) }).parseAsync(value),
  });
  reportWebError(invalid.error);
  reportWebError(invalid.error);
  await Sentry.flush(2000);

  const events = envelopes.flatMap(([, items]) =>
    items.filter(([header]) => header.type === 'event'),
  );
  expect(events).toHaveLength(3);
  const expectedConsoleBreadcrumbs: unknown = expect.arrayContaining([
    expect.objectContaining({ category: 'console', data: { arguments: ['schedule.retry', 2] } }),
  ]);
  expect(events[0]?.[1]).toMatchObject({
    tags: { feature: 'schedule', client_type: 'webview', screen: '/my' },
    contexts: { cache: { hit: true } },
    extra: { retry_count: 2 },
    breadcrumbs: expectedConsoleBreadcrumbs,
  });
  expect(events[1]?.[1]).toMatchObject({ tags: { http_status: 401 } });
  const apiEvent = events.find(([, body]) => JSON.stringify(body).includes('response_validation'));
  expect(apiEvent?.[1]).toMatchObject({
    tags: {
      api_endpoint: '/api/generations/current/sessions',
      api_method: 'GET',
      http_status: 200,
    },
    contexts: { api: { issues: ['invalid_type: sessions.0'], issueCount: 1 } },
    fingerprint: ['response_validation', 'GET', '/api/generations/current/sessions', '200'],
  });
  expect(envelopes.flatMap(([, items]) => items).map(([header]) => header.type)).toEqual(
    expect.arrayContaining(['session', 'span', 'log', 'trace_metric']),
  );
  expect(JSON.stringify(envelopes)).toContain('일정 조회');
  expect(JSON.stringify(envelopes)).toContain('schedule.load');
  expect(JSON.stringify(envelopes)).not.toContain('private-photo');

  for (const envelope of events) {
    const body = JSON.stringify(envelope);
    expect(body).toContain('"environment":"development"');
    expect(body).toContain('"runtime":"browser"');
    expect(body).toContain('"client_type":"webview"');
  }
  const spans = envelopes.flatMap(([, items]) =>
    items.filter(([header]) => header.type === 'span'),
  );
  expect(JSON.stringify(spans)).toContain('/assets/schedule-abc.js');
  const authSpans = spans
    .flatMap(
      ([, span]) =>
        z.object({ items: z.array(z.object({ name: z.string() }).passthrough()) }).parse(span)
          .items,
    )
    .filter(({ name }) => name === 'bridge.auth.duration');
  expect(authSpans).toHaveLength(1);
  const authSpan = z
    .object({
      start_timestamp: z.number(),
      end_timestamp: z.number(),
      attributes: z.record(z.string(), z.object({ value: z.unknown() })),
    })
    .parse(authSpans[0]);
  expect((authSpan.end_timestamp - authSpan.start_timestamp) * 1000).toBeCloseTo(75, 2);
  expect(authSpan.attributes).toMatchObject({
    client_type: { value: 'webview' },
    'sentry.op': { value: 'bridge.rpc' },
    'startup.stage': { value: 'auth' },
    'startup.attempt': { value: 'initial' },
    'startup.outcome': { value: 'success' },
  });
  expect(JSON.stringify(spans)).not.toMatch(/private-rpc-|80702/);

  for (const [, span] of spans) {
    const batch = z
      .object({
        items: z.array(
          z.object({
            attributes: z.object({
              client_type: z.object({ value: z.literal('webview') }),
            }),
          }),
        ),
      })
      .parse(span);
    expect(batch.items.length).toBeGreaterThan(0);
  }
  expect(JSON.stringify(events[0])).toContain('/assets/app.js');
  expect(JSON.stringify(events[0])).toContain('"id":"202"');
  expect(JSON.stringify(envelopes)).toContain('"did":"202"');
  expect(JSON.stringify(events[0])).toContain('원인 속성 오류');
  expect(JSON.stringify(events[0])).toContain('readMember failed');
  client.setQueryData(nativeSessionQueryKey, { status: 'SIGNED_OUT' });
  Sentry.captureSession();
  stop();
  client.clear();
  await Sentry.flush(2000);
  const sessions = envelopes.flatMap(([, items]) =>
    items.filter(([header]) => header.type === 'session'),
  );
  expect(JSON.stringify(sessions.at(-1))).not.toContain('"did"');
});
