/** 실제 SDK 전송 경로에서도 앱의 정제·중복 제거·추가 수집 차단 설정이 적용되는지 검증합니다. */
import * as Sentry from '@sentry/react';
import { ApiError } from '@yapp-plus/api';
import { find7 } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { apiBaseUrl, server } from '@/mocks/server';
import { afterEach, expect, it, vi } from 'vitest';
import { initializeWebMonitoring, reportWebError } from './index';

const { envelopes } = vi.hoisted(() => {
  const collected: [unknown, [{ type: string }, unknown][]][] = [];
  return { envelopes: collected };
});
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
  vi.restoreAllMocks();
});

it('오류·세션·span·로그의 실제 전송에서 민감값과 중복·예상 오류를 제거한다', async () => {
  const secret = 'private@example.com token=secret-token';
  window.history.replaceState(null, '', '/my/123?token=private-token#private-hash');
  Sentry.setUser({ email: secret, id: '101', ip_address: '192.0.2.123' });
  initializeWebMonitoring({
    VITE_SENTRY_ENABLED: 'true',
    VITE_SENTRY_ENVIRONMENT: 'development',
    VITE_SENTRY_RELEASE: `web@${'a'.repeat(40)}`,
    VITE_SENTRY_WEB_DSN: 'https://public@example.ingest.sentry.io/123',
  });
  Sentry.setUser({ email: secret, id: '202', ip_address: '192.0.2.124' });
  Sentry.setExtra('secret', secret);
  Sentry.addBreadcrumb({ message: secret });
  Sentry.getCurrentScope().addAttachment({ filename: 'private.txt', data: secret });
  Sentry.logger.info(`일정 조회 성공 ${secret}`, { operation: 'schedule.load', body: { secret } });
  Sentry.metrics.count('private.metric', 1);
  Sentry.startSpan(
    {
      name: '일정 조회',
      op: 'ui.action',
      attributes: { 'user.email': secret, 'http.response.status_code': 200 },
    },
    () => undefined,
  );
  Sentry.captureSession();
  const error = new Error(`readMember failed: ${secret}`, {
    cause: new TypeError('원인 속성 오류'),
  });
  error.stack = `Error: ${secret}\n    at render (${window.location.origin}/assets/app.js:12:34)`;
  reportWebError(error);
  Sentry.captureException(error);
  reportWebError(new ApiError(401, { secret }));
  Sentry.captureException(new ApiError(403, { secret }));
  const repeated = new Error(error.message, { cause: new TypeError('원인 속성 오류') });
  repeated.stack = error.stack;
  reportWebError(repeated);
  server.use(
    http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
      HttpResponse.json({ generationId: 1, generationNumber: 1, sessions: [null], secret }),
    ),
  );
  const invalid = await find7({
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
  expect(JSON.stringify(events)).toContain('BrowserApiErrors');
  expect(JSON.stringify(events)).toContain('LinkedErrors');
  expect(JSON.stringify(envelopes)).not.toContain(secret);
  expect(JSON.stringify(envelopes)).not.toContain('private@example.com');
  expect(envelopes.flatMap(([, items]) => items).map(([header]) => header.type)).toEqual(
    expect.arrayContaining(['session', 'span', 'log']),
  );
  for (const value of ['private-user', '192.0.2.', 'private-token', 'private-hash']) {
    expect(JSON.stringify(envelopes)).not.toContain(value);
  }
  expect(JSON.stringify(envelopes)).toContain('일정 조회');
  expect(JSON.stringify(envelopes)).toContain('schedule.load');
  expect(JSON.stringify(envelopes)).not.toContain('private.metric');
  expect(JSON.stringify(envelopes)).not.toContain('private.txt');
  for (const envelope of events) {
    const body = JSON.stringify(envelope);
    expect(body).toContain('"environment":"development"');
    expect(body).toContain('"runtime":"browser"');
  }
  expect(JSON.stringify(events[0])).toContain('/assets/app.js');
  expect(JSON.stringify(events[0])).toContain('[Filtered]');
  expect(JSON.stringify(events[0])).toContain('"id":"202"');
  expect(JSON.stringify(envelopes)).toContain('"did":"202"');
  expect(JSON.stringify(events[0])).toContain('원인 속성 오류');
  expect(JSON.stringify(events[0])).toContain('readMember failed:');
  Sentry.setUser(null);
  Sentry.captureSession();
  await Sentry.flush(2000);
  const sessions = envelopes.flatMap(([, items]) =>
    items.filter(([header]) => header.type === 'session'),
  );
  expect(JSON.stringify(sessions.at(-1))).not.toContain('"did"');
});
