/** SDK 수집은 명시적 설정에서만 시작하고 SDK 실패는 제품으로 전파하지 않는지 확인합니다. */
import * as Sentry from '@sentry/react';
import { expect, it, vi } from 'vitest';
import { initializeWebMonitoring, reportWebError } from './index';

vi.mock('@sentry/react', () => ({
  init: vi.fn<typeof Sentry.init>(),
  captureException: vi.fn<typeof Sentry.captureException>(),
  logger: { info: vi.fn<typeof Sentry.logger.info>() },
  browserTracingIntegration: vi.fn<typeof Sentry.browserTracingIntegration>(),
  browserProfilingIntegration: vi.fn<typeof Sentry.browserProfilingIntegration>(),
  replayIntegration: vi.fn<typeof Sentry.replayIntegration>(),
}));

it('비활성 실행·재초기화·보고 실패에서도 앱 초기화와 오류 복구를 유지한다', () => {
  const error = new Error('예상 밖 오류');
  reportWebError(error);
  initializeWebMonitoring({});
  expect(Sentry.init).not.toHaveBeenCalled();
  expect(Sentry.captureException).not.toHaveBeenCalled();
  expect(() => initializeWebMonitoring({ VITE_SENTRY_ENABLED: 'true' })).not.toThrow();
  expect(Sentry.init).not.toHaveBeenCalled();
  const env = {
    VITE_SENTRY_ENABLED: 'true',
    VITE_SENTRY_ENVIRONMENT: 'production',
    VITE_SENTRY_RELEASE: `web@${'a'.repeat(40)}`,
    VITE_SENTRY_WEB_DSN: 'https://public@example.ingest.sentry.io/123',
  };
  vi.mocked(Sentry.init).mockImplementationOnce(() => {
    throw new Error('SDK 초기화 실패');
  });
  expect(() => initializeWebMonitoring(env)).not.toThrow();
  initializeWebMonitoring(env);
  initializeWebMonitoring(env);
  expect(Sentry.init).toHaveBeenCalledTimes(2);
  expect(Sentry.logger.info).toHaveBeenCalledWith('웹 관측 초기화 완료', {
    operation: 'monitoring.initialize',
  });
  const expectedDataCollection: unknown = expect.objectContaining({
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  });
  expect(Sentry.init).toHaveBeenLastCalledWith(
    expect.objectContaining({
      initialScope: {
        tags: { app: 'web', runtime: 'browser', client_type: 'browser' },
        attributes: { client_type: 'browser' },
      },
      tracesSampleRate: 1,
      tracePropagationTargets: [],
      profileSessionSampleRate: 1,
      profileLifecycle: 'trace',
      replaysSessionSampleRate: 1,
      replaysOnErrorSampleRate: 1,
      dataCollection: expectedDataCollection,
    }),
  );
  const signedUrl = 'https://storage.test/attendance/team/example?X-Amz-Signature=test';
  const tracingOptions = vi.mocked(Sentry.browserTracingIntegration).mock.lastCall?.[0];
  expect(tracingOptions?.shouldCreateSpanForRequest?.(signedUrl)).toBe(false);
  expect(tracingOptions?.shouldCreateSpanForRequest?.('https://api.test/api/posts')).toBe(true);
  const monitorOptions = vi.mocked(Sentry.init).mock.lastCall?.[0];
  expect(monitorOptions?.ignoreSpans).toContain('/attendance/team/');
  expect(monitorOptions?.beforeBreadcrumb?.({ data: { url: signedUrl } })).toBeNull();
  const replayOptions = vi.mocked(Sentry.replayIntegration).mock.lastCall?.[0];
  const expectedBeforeAddRecordingEvent: unknown = expect.any(Function);
  expect(replayOptions).toEqual({ beforeAddRecordingEvent: expectedBeforeAddRecordingEvent });
  reportWebError(error);
  expect(Sentry.captureException).toHaveBeenCalledWith(error, {
    tags: { screen: window.location.pathname },
  });
  vi.mocked(Sentry.captureException).mockImplementationOnce(() => {
    throw new Error('SDK 보고 실패');
  });
  expect(() => reportWebError(new Error('새 오류'))).not.toThrow();
});
