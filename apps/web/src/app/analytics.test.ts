/** 분석 SDK가 운영 WebView에서만 초기화되는지 검증합니다. */
import { beforeEach, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  init: vi.fn<(...args: unknown[]) => void>(),
  register: vi.fn<(...args: unknown[]) => void>(),
  opt_out_capturing: vi.fn<(...args: unknown[]) => void>(),
}));
vi.mock('posthog-js', () => ({ posthog: sdk }));

const production = {
  MODE: 'production',
  DEV: false,
  VERCEL_ENV: 'production',
  VITE_POSTHOG_ENABLED: 'true',
  VITE_POSTHOG_KEY: 'test_key',
  VITE_POSTHOG_HOST: 'https://us.i.posthog.com',
  VITE_API_BASE_URL: 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com',
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

it.each([
  ['일반 브라우저', production, 'Browser'],
  ['미리보기', { ...production, VERCEL_ENV: 'preview' }, 'YAPPPlusWebView'],
  ['개발', { ...production, DEV: true }, 'YAPPPlusWebView'],
  ['모킹', { ...production, VITE_API_MOCKING: 'true' }, 'YAPPPlusWebView'],
  ['비활성화', { ...production, VITE_POSTHOG_ENABLED: 'false' }, 'YAPPPlusWebView'],
])('%s 환경에서 수집하지 않는다', async (_name, env, userAgent) => {
  const { initializeAnalytics, isAnalyticsInitialized } = await import('./analytics');
  initializeAnalytics(env, userAgent);
  expect(sdk.init).not.toHaveBeenCalled();
  expect(isAnalyticsInitialized()).toBe(false);
});

it('운영 WebView에서만 분석을 초기화한다', async () => {
  const { initializeAnalytics, isAnalyticsInitialized } = await import('./analytics');
  initializeAnalytics(production, 'YAPPPlusWebView');
  expect(sdk.init).toHaveBeenCalledOnce();
  expect(sdk.register).toHaveBeenCalledWith({ environment: 'production' });
  expect(isAnalyticsInitialized()).toBe(true);
});
