/** 브라우저 SDK 연결·비활성 동작과 API/Query 오류가 기존 흐름을 보존하는지 확인합니다. */
import type * as Sentry from '@sentry/tanstackstart-react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@yapp-plus/api';
import { http, HttpResponse } from 'msw';
import { server, apiBaseUrl } from '../mocks/server';

type ReplayOptions = Parameters<typeof Sentry.replayIntegration>[0];
const sdk = vi.hoisted(() => ({
  init: vi.fn<(options: Sentry.BrowserOptions) => void>(),
  captureException: vi.fn<(error: unknown) => void>(),
  addIntegration: vi.fn<(integration: object) => void>(),
  browserProfilingIntegration: () => ({ name: 'BrowserProfiling' }),
  replayIntegration: vi.fn<(options: ReplayOptions) => { name: string }>(() => ({
    name: 'Replay',
  })),
  tanstackRouterBrowserTracingIntegration: () => ({ name: 'BrowserTracing' }),
  reactErrorHandler: () => (error: unknown) => sdk.captureException(error),
  getIsolationScope: () => ({ getUser: () => ({ id: 'internal' }) }),
  logger: { info: vi.fn<(message: string, attributes: object) => void>() },
}));
vi.mock('@sentry/tanstackstart-react', () => sdk);
const ENV = {
  VITE_SENTRY_ENABLED: 'true',
  VITE_SENTRY_ENVIRONMENT: 'development',
  VITE_SENTRY_RELEASE: 'admin@test',
  VITE_SENTRY_ADMIN_DSN: 'https://public@example.invalid/1',
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  sdk.init.mockReset();
  sdk.captureException.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it('비활성 상태는 SDK와 React 기본 오류 콜백을 변경하지 않는다', async () => {
  const monitoring = await import('./browser');
  monitoring.initializeBrowserMonitoring({});
  expect(sdk.init).not.toHaveBeenCalled();
  expect(monitoring.getBrowserErrorHandlers()).toBeUndefined();
});
it('개발/운영 기능과 기본 integration·마스킹을 유지하며 한 번 초기화한다', async () => {
  const monitoring = await import('./browser');
  monitoring.initializeBrowserMonitoring(ENV);
  monitoring.initializeBrowserMonitoring(ENV);
  expect(sdk.init).toHaveBeenCalledTimes(1);
  const options = sdk.init.mock.calls[0]?.[0];
  expect(options).toMatchObject({
    environment: 'development',
    tracesSampleRate: 1,
    replaysSessionSampleRate: 1,
    replaysOnErrorSampleRate: 1,
    profileSessionSampleRate: 1,
    tracePropagationTargets: [],
    dataCollection: { userInfo: false, httpBodies: [] },
  });

  if (typeof options?.integrations !== 'function') {
    throw new Error('integration 설정 없음');
  }
  expect(
    options
      .integrations([
        { name: 'Console' },
        { name: 'Dedupe' },
        { name: 'BrowserSession' },
        { name: 'GlobalHandlers' },
      ])
      .map((integration) => integration.name),
  ).toEqual(['BrowserSession', 'GlobalHandlers', 'AdminPrivacy', 'BrowserProfiling', 'Replay']);
  expect(sdk.replayIntegration).toHaveBeenCalledWith(
    expect.objectContaining({
      maskAllText: true,
      maskAllInputs: true,
      blockAllMedia: true,
      networkCaptureBodies: false,
      networkDetailAllowUrls: [],
    }),
  );
  const error = new Error('render');
  monitoring.getBrowserErrorHandlers()?.onCaughtError(error, { componentStack: 'component' });
  expect(sdk.captureException).toHaveBeenCalledWith(error);
});
it('초기화·수집 실패가 기존 오류 처리를 막지 않는다', async () => {
  sdk.init.mockImplementationOnce(() => {
    throw new Error('init');
  });
  const monitoring = await import('./browser');
  expect(() => monitoring.initializeBrowserMonitoring(ENV)).not.toThrow();
  expect(monitoring.getBrowserErrorHandlers()).toBeUndefined();
  monitoring.initializeBrowserMonitoring(ENV);
  sdk.captureException.mockImplementation(() => {
    throw new Error('capture');
  });
  const { reportAdminError } = await import('./report-error');
  expect(() => reportAdminError(new Error('original'))).not.toThrow();
});
it('오프라인 실패는 제외하고 코드 오류와 유용한 화면 경로는 유지한다', async () => {
  const { shouldReportError, normalizeMonitoringUrl } = await import('./policy');
  expect(shouldReportError(new TypeError('Failed to fetch'), false)).toBe(false);
  expect(shouldReportError(new TypeError('cannot read property'), false)).toBe(true);
  expect(normalizeMonitoringUrl('/_dashboard/notices/$noticeId/edit?token=fake')).toBe(
    '/notices/:detail',
  );
});
it('Replay 메타데이터에서 계정 부가정보·원본 URL을 제거한다', async () => {
  const { scrubReplayMetadata } = await import('./observability');
  const event = {
    type: 'replay_event' as const,
    user: { id: 'internal', email: 'privacy@example.invalid' },
    request: { url: '/members/123?token=fake' },
    urls: ['/members/123?token=fake'],
  };
  expect(scrubReplayMetadata(event)).toMatchObject({
    user: { id: 'internal' },
    request: undefined,
    urls: ['/members/:detail'],
  });
  expect(scrubReplayMetadata(event).user).not.toHaveProperty('email');
});
it('Query/Mutation은 원래 오류와 재시도 정책을 유지하며 보고한다', async () => {
  const { configureBrowserMonitoring } = await import('./report-error');
  const report = vi.fn<(error: unknown) => void>();
  configureBrowserMonitoring({ captureError: report, connectRouter: () => undefined });
  const { createAdminQueryClient } = await import('../query-client');
  const client = createAdminQueryClient();
  const error = new ApiError(503, { private: 'body' });

  // 각 테스트의 독립 QueryClient에서 동일 오류 인스턴스 전달만 검증합니다.
  await expect(
    // oxlint-disable-next-line query/exhaustive-deps
    client.fetchQuery({ queryKey: ['test'], queryFn: () => Promise.reject(error) }),
  ).rejects.toBe(error);
  const mutation = client
    .getMutationCache()
    .build(client, { mutationFn: () => Promise.reject(error) });
  await expect(mutation.execute(undefined)).rejects.toBe(error);
  expect(report).toHaveBeenNthCalledWith(1, error);
  expect(report).toHaveBeenNthCalledWith(2, error);
  expect(client.getDefaultOptions().queries).toMatchObject({
    retry: false,
    refetchOnWindowFocus: false,
  });
  client.clear();
});
it('결과값으로 변환하는 로그인 API 실패도 수집하고 401·기존 결과는 유지한다', async () => {
  const { configureBrowserMonitoring } = await import('./report-error');
  const report = vi.fn<(error: unknown) => void>();
  configureBrowserMonitoring({ captureError: report, connectRouter: () => undefined });
  vi.stubEnv('VITE_API_BASE_URL', apiBaseUrl);
  await import('../providers');
  const { client: apiClient } = await import('@yapp-plus/api/generated');
  expect(apiClient.getConfig().baseUrl).toBe(apiBaseUrl);
  const { login } = await import('../features/login');
  server.use(
    http.post(`${apiBaseUrl}/api/admin/auth/sessions`, () =>
      HttpResponse.json({ private: 'body' }, { status: 503 }),
    ),
  );
  await expect(login({ username: 'fake', password: 'fake' })).resolves.toEqual({
    status: 'unavailable',
  });
  expect(report).toHaveBeenCalledWith(expect.objectContaining({ status: 503 }));
  server.use(
    http.post(`${apiBaseUrl}/api/admin/auth/sessions`, () =>
      HttpResponse.json({}, { status: 401 }),
    ),
  );
  await expect(login({ username: 'fake', password: 'fake' })).resolves.toEqual({
    status: 'invalid-credentials',
  });
});
