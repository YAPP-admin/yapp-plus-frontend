/** 실제 초기화 진입점의 비활성화·SDK 실패 격리·회원 수명과 WebView 보고를 검증합니다. */
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import type { ReactNativeOptions } from '@sentry/react-native';
import type { AuthSession } from '@yapp-plus/app-bridge';

const component = () => null;

const mocks = vi.hoisted(() => {
  const extra: { appVariant?: string } = { appVariant: 'dev' };
  const registerNavigationContainer = vi.fn<(ref: unknown) => void>();
  return {
    registerNavigationContainer,
    init: vi.fn<(options: ReactNativeOptions) => void>(),
    log: vi.fn<(message: string) => void>(),
    capture: vi.fn<(error: Error) => void>(),
    setUser: vi.fn<(user: { id: string } | null) => void>(),
    setTags: vi.fn<(tags: Record<string, unknown>) => void>(),
    wrap: vi.fn<(root: () => null) => () => null>((root) => root),
    replay: vi.fn<(options: object) => { name: string }>(() => ({ name: 'MobileReplay' })),
    tracing: vi.fn<(options: object) => { name: string }>(() => ({ name: 'ReactNativeTracing' })),
    router: vi.fn<
      (options: object) => { name: string; registerNavigationContainer: (ref: unknown) => void }
    >(() => ({
      name: 'ReactNavigation',
      registerNavigationContainer,
    })),
    startSpan: vi.fn<(options: object) => { end: (seconds: number) => void }>(),
    endSpan: vi.fn<(seconds: number) => void>(),
    constants: { executionEnvironment: 'standalone', expoConfig: { extra } },
  };
});
vi.mock('@sentry/react-native', () => ({
  init: mocks.init,
  logger: { info: mocks.log },
  captureException: mocks.capture,
  setUser: mocks.setUser,
  setTags: mocks.setTags,
  wrap: mocks.wrap,
  reactNavigationIntegration: mocks.router,
  reactNativeTracingIntegration: mocks.tracing,
  mobileReplayIntegration: mocks.replay,
  getClient: () => undefined,
  startInactiveSpan: mocks.startSpan,
}));
vi.mock('expo-constants', () => ({
  default: mocks.constants,
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));
vi.mock('expo-updates', () => ({
  runtimeVersion: 'native-fingerprint',
  updateId: null,
  isEmbeddedLaunch: true,
}));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.constants.executionEnvironment = 'standalone';
  mocks.constants.expoConfig.extra.appVariant = 'dev';
  vi.stubGlobal('__DEV__', false);
  vi.stubEnv('EXPO_PUBLIC_SENTRY_DSN', 'https://public@example.invalid/1');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('실제 진입점이 개발 환경과 관측 정책을 연결하며 SDK release/dist를 덮어쓰지 않는다', async () => {
  const monitoring = await import('./index');
  monitoring.initializeMobileMonitoring();
  expect(mocks.init).toHaveBeenCalledTimes(1);
  const options = mocks.init.mock.calls[0]?.[0];
  expect(options).toMatchObject({
    environment: 'development',
    tracesSampleRate: 1,
    profilesSampleRate: 1,
    sendDefaultPii: false,
    enableAutoConsoleLogs: false,
    enableNetworkBreadcrumbs: false,
    replaysSessionSampleRate: 1,
    replaysOnErrorSampleRate: 1,
  });
  expect(mocks.log).toHaveBeenCalledOnce();
  monitoring.wrapMobileRoot(component);
  expect(mocks.wrap).toHaveBeenCalledOnce();
  expect(options).not.toHaveProperty('release');
  expect(options).not.toHaveProperty('dist');
  const integrations = options?.integrations;
  const configured =
    typeof integrations === 'function'
      ? integrations([
          { name: 'Console' },
          { name: 'Dedupe' },
          { name: 'ExpoRouter' },
          { name: 'NativeLinkedErrors' },
        ])
      : integrations;
  expect(configured?.map(({ name }) => name)).toEqual([
    'NativeLinkedErrors',
    'ReactNavigation',
    'ReactNativeTracing',
    'MobileReplay',
  ]);
  expect(mocks.router).toHaveBeenCalledWith({ enableTimeToInitialDisplay: true });
  expect(mocks.tracing).toHaveBeenCalledWith({ idleTimeoutMs: 30_000 });
  expect(mocks.replay).toHaveBeenCalledWith(
    expect.objectContaining({ networkCaptureBodies: false, networkDetailAllowUrls: [] }),
  );
  expect(mocks.setTags).toHaveBeenCalledWith(
    expect.objectContaining({
      app_variant: 'dev',
      update_id: 'embedded',
      runtime_version: 'native-fingerprint',
    }),
  );
});
it('준비된 공개 내비게이션 ref만 SDK에 등록한다', async () => {
  const monitoring = await import('./index');
  monitoring.registerMobileNavigation({ current: null });
  expect(mocks.registerNavigationContainer).not.toHaveBeenCalled();
  const ref = { current: {} };
  monitoring.registerMobileNavigation(ref);
  expect(mocks.registerNavigationContainer).toHaveBeenCalledExactlyOnceWith(ref);
});

it('로컬에서는 SDK·보고·루트 wrapper를 실행하지 않는다', async () => {
  vi.stubGlobal('__DEV__', true);
  const monitoring = await import('./index');
  monitoring.reportMobileError(new Error('local'));
  expect(monitoring.wrapMobileRoot(component)).toBe(component);
  expect(mocks.init).not.toHaveBeenCalled();
  expect(mocks.capture).not.toHaveBeenCalled();
  expect(mocks.wrap).not.toHaveBeenCalled();
});
it('초기화·수집 실패가 앱 시작과 호출자에게 전파되지 않는다', async () => {
  mocks.init.mockImplementationOnce(() => {
    throw new Error('SDK failure');
  });
  await expect(import('./index')).resolves.toBeDefined();
  vi.resetModules();
  const monitoring = await import('./index');
  mocks.capture.mockImplementationOnce(() => {
    throw new Error('transport failure');
  });
  expect(() => monitoring.reportMobileError(new Error('app failure'))).not.toThrow();
});
it('확정 세션 ID만 연결하고 계정 변경·로그아웃·구독 해제와 SDK 장애를 처리한다', async () => {
  const monitoring = await import('./index');
  let snapshot: AuthSession | undefined;
  let listener: (() => void) | undefined;
  const unsubscribe = vi.fn<() => void>();
  const cleanup = monitoring.bindMobileMonitoringUser({
    get snapshot() {
      return snapshot;
    },
    subscribe: (fn) => {
      listener = fn;
      return unsubscribe;
    },
  });
  const established: AuthSession = {
    userId: 42,
    accessToken: 'private-token',
    expiresAt: 9,
    sessionId: 'private-session',
    tokenVersion: 1,
  };
  snapshot = established;
  listener?.();
  expect(mocks.setUser).toHaveBeenLastCalledWith({ id: '42' });
  snapshot = { ...established, userId: 43 };
  listener?.();
  expect(mocks.setUser).toHaveBeenLastCalledWith({ id: '43' });
  snapshot = undefined;
  listener?.();
  expect(mocks.setUser).toHaveBeenLastCalledWith(null);
  mocks.setUser.mockImplementationOnce(() => {
    throw new Error('scope failure');
  });
  expect(() => listener?.()).not.toThrow();
  cleanup?.();
  expect(unsubscribe).toHaveBeenCalledOnce();
  expect(JSON.stringify(mocks.setUser.mock.calls)).not.toContain('private-token');
});
it('WebView의 예상 실패를 제외하고 로딩·HTTP·프로세스 장애만 보고한다', async () => {
  const webview = await import('./webview');
  webview.reportWebViewLoadError({ code: -999, description: 'cancelled' });
  webview.reportWebViewLoadError({ code: -1009, description: 'offline' });
  webview.reportWebViewHttpError({ statusCode: 401 });
  expect(mocks.capture).not.toHaveBeenCalled();
  webview.reportWebViewLoadError({ code: -1200, description: 'TLS failed' });
  webview.reportWebViewHttpError({ statusCode: 503 });
  webview.reportWebViewProcessTermination();
  expect(mocks.capture.mock.calls.map(([error]) => error.name)).toEqual([
    'WebViewLoadError',
    'WebViewHttpError',
    'WebViewProcessTermination',
  ]);
});
it('생성 API의 실패를 보고하면서 원본 오류·HTTP 결과를 호출자에게 유지한다', async () => {
  await import('./index');
  const { client } = await import('@yapp-plus/api/generated');
  const result = await client.get({
    url: 'https://api.example.invalid/probe',
    throwOnError: false,
    kyOptions: {
      retry: 0,
      fetch: () => Promise.resolve(new Response('{"message":"private-body"}', { status: 503 })),
    },
  });
  expect(result.response?.status).toBe(503);
  expect(result.error).toMatchObject({ name: 'ApiError', status: 503 });
  expect(mocks.capture).toHaveBeenCalledOnce();
  expect(mocks.capture.mock.calls[0]?.[0]).toBe(result.error);
});

it('운영 manifest의 생략 variant는 production으로 처리하고 Expo Go는 초기화하지 않는다', async () => {
  delete mocks.constants.expoConfig.extra.appVariant;
  await import('./index');
  expect(mocks.init).toHaveBeenCalledWith(expect.objectContaining({ environment: 'production' }));
  vi.resetModules();
  mocks.init.mockClear();
  mocks.constants.executionEnvironment = 'storeClient';
  await import('./index');
  expect(mocks.init).not.toHaveBeenCalled();
});

it('최초 탐색이 없으면 종료 시 저장한 구간을 초 단위로 한 번 전송한다', async () => {
  const monitoring = await import('./index');
  mocks.startSpan.mockReturnValue({ end: mocks.endSpan });
  monitoring.reportStartupTiming({
    name: 'webview.start_delay',
    startSeconds: 1700000000.1,
    endSeconds: 1700000000.65,
    attempt: 'initial',
  });
  expect(mocks.startSpan).not.toHaveBeenCalled();
  monitoring.flushStartupTiming();
  monitoring.flushStartupTiming();
  expect(mocks.startSpan).toHaveBeenCalledExactlyOnceWith({
    name: 'webview.start_delay',
    op: 'app.start.webview',
    parentSpan: null,
    startTime: 1700000000.1,
    attributes: { 'startup.attempt': 'initial', 'startup.outcome': 'success' },
  });
  expect(mocks.endSpan).toHaveBeenCalledExactlyOnceWith(1700000000.65);
});

it('계측 SDK 예외를 화면으로 전파하지 않는다', async () => {
  const monitoring = await import('./index');
  mocks.startSpan.mockImplementationOnce(() => {
    throw new Error('fixture');
  });
  expect(() =>
    monitoring.reportStartupTiming({
      name: 'home.ready.duration',
      startSeconds: 1700000000,
      endSeconds: 1700000001,
      attempt: 'initial',
    }),
  ).not.toThrow();
});
