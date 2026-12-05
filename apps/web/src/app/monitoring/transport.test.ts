/** 실제 SDK 전송 경로에서도 앱의 정제·중복 제거·추가 수집 차단 설정이 적용되는지 검증합니다. */
import * as Sentry from '@sentry/react';
import { ApiError } from '@yapp-plus/api';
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
    init: (options: Parameters<typeof sdk.init>[0]) =>
      sdk.init({
        ...options,
        transport: () => ({
          send: (envelope) => {
            envelopes.push(envelope);
            return Promise.resolve({ statusCode: 200 });
          },
          flush: () => Promise.resolve(true),
        }),
      }),
  };
});
afterEach(async () => {
  await Sentry.close(1000);
  Sentry.setUser(null);
  Sentry.getCurrentScope().setExtras({});
  Sentry.getCurrentScope().clearAttachments();
  vi.restoreAllMocks();
});

it('정제된 예외만 전송하고 같은 Error와 예상된 실패·첨부·로그·지표는 전송하지 않는다', async () => {
  const secret = 'private@example.com token=secret-token';
  initializeWebMonitoring({
    VITE_SENTRY_ENABLED: 'true',
    VITE_SENTRY_ENVIRONMENT: 'development',
    VITE_SENTRY_RELEASE: `web@${'a'.repeat(40)}`,
    VITE_SENTRY_WEB_DSN: 'https://public@example.ingest.sentry.io/123',
  });
  Sentry.setUser({ email: secret });
  Sentry.setExtra('secret', secret);
  Sentry.addBreadcrumb({ message: secret });
  Sentry.getCurrentScope().addAttachment({ filename: 'private.txt', data: secret });
  Sentry.logger.info(secret);
  Sentry.metrics.count('private.metric', 1);
  Sentry.startSpan({ name: 'private.span' }, () => undefined);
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
  await Sentry.flush(2000);

  const events = envelopes.flatMap(([, items]) =>
    items.filter(([header]) => header.type === 'event'),
  );
  expect(events).toHaveLength(2);
  expect(JSON.stringify(events)).toContain('BrowserApiErrors');
  expect(JSON.stringify(events)).toContain('LinkedErrors');
  expect(JSON.stringify(envelopes)).not.toContain(secret);
  expect(JSON.stringify(envelopes)).not.toContain('private@example.com');
  expect(JSON.stringify(envelopes)).not.toContain('private.span');
  expect(JSON.stringify(envelopes)).not.toContain('private.metric');
  expect(JSON.stringify(envelopes)).not.toContain('private.txt');
  for (const envelope of events) {
    const body = JSON.stringify(envelope);
    expect(body).toContain('[Filtered]');
    expect(body).toContain('"environment":"development"');
    expect(body).toContain('"runtime":"browser"');
  }
  expect(JSON.stringify(events[0])).toContain('/assets/app.js');
  expect(JSON.stringify(events[0])).toContain('원인 속성 오류');
  expect(JSON.stringify(events[0])).toContain('readMember failed:');
});
