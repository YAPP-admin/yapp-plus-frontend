/** 앱 초기화 후 인증 요청이 생성 SDK 기본값 대신 앱 환경의 서버로 향하는지 검증합니다. */
import { beforeEach, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({
  extra: undefined as Record<string, unknown> | undefined,
}));

vi.mock('expo-constants', () => ({
  default: { expoConfig: config },
}));
vi.mock('./monitoring', () => ({
  bindMobileMonitoringUser: () => undefined,
  wrapMobileRoot: (root: unknown) => root,
}));
vi.mock('expo-font', () => ({ useFonts: () => [true, undefined] }));
vi.mock('expo-router', () => ({ Stack: () => null }));
vi.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: () => Promise.resolve(),
  hide: () => undefined,
}));
vi.mock('react-native', () => ({ AppState: {} }));
vi.mock('react-native-safe-area-context', () => ({
  initialWindowMetrics: null,
  SafeAreaProvider: () => null,
}));
vi.mock('./auth/native-auth-runtime', () => ({ nativeSession: {} }));
vi.mock('./notifications/native-notification-runtime', () => ({
  startNativeNotificationRuntime: () => undefined,
}));
vi.mock('./notifications/native-registration-sync', () => ({
  startNativeNotificationRegistrationSync: () => undefined,
}));

const productionApi = 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com';
const developmentApi = 'https://development-api.test';

beforeEach(() => {
  vi.resetModules();
  config.extra = undefined;
});

it.each([
  { name: '추가 설정이 없는 기존 운영 앱', extra: undefined, expected: productionApi },
  { name: 'variant가 없는 운영 앱', extra: {}, expected: productionApi },
  {
    name: '개발 주소가 잘못 들어간 운영 앱',
    extra: { appVariant: 'production', apiBaseUrl: developmentApi },
    expected: productionApi,
  },
  {
    name: '개발 앱',
    extra: { appVariant: 'dev', apiBaseUrl: developmentApi },
    expected: developmentApi,
  },
])('$name: 로그인과 갱신 요청의 서버를 확인한다', async ({ extra, expected }) => {
  config.extra = extra;
  const { client } = await import('@yapp-plus/api/generated');
  client.setConfig({ baseUrl: 'https://generated-default.test' });
  await import('../app/_layout');
  const { nativeAuthApi } = await import('./auth/auth-api');
  const http = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(Response.json({})));
  const kyOptions = { fetch: http };

  await nativeAuthApi.authenticateGoogle({
    body: { idToken: 'fixture-google', nonce: 'fixture-nonce' },
    kyOptions,
  });
  await nativeAuthApi.authenticateApple({
    body: { idToken: 'fixture-apple', authorizationCode: 'fixture-code', nonce: 'fixture-nonce' },
    kyOptions,
  });
  await nativeAuthApi.renew({ body: { refreshToken: 'fixture-refresh' }, kyOptions });

  expect(
    http.mock.calls.map(([request]) =>
      request instanceof Request ? request.url : String(request),
    ),
  ).toEqual([
    `${expected}/api/auth/oidc/google/native-authentications`,
    `${expected}/api/auth/oidc/apple/native-authentications`,
    `${expected}/api/auth/session-renewals`,
  ]);
});

it.each([undefined, '', 'http://development-api.test', 'invalid-url'])(
  '개발 API 설정이 잘못되면 기본 서버를 사용하지 않고 초기화를 중단한다 (%s)',
  async (apiBaseUrl) => {
    config.extra = { appVariant: 'dev', apiBaseUrl };
    await expect(import('../app/_layout')).rejects.toThrow(
      /앱의 API 서버 설정을 확인해 주세요\.|Invalid URL/,
    );
  },
);
