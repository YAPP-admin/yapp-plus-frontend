/** 실제 네트워크 대신 SDK 경계를 대체해 초기화 횟수·비활성·실패 격리를 검증합니다. */
import type { PostHog } from 'posthog-js';
import { beforeEach, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  init: vi.fn<PostHog['init']>(),
  register: vi.fn<PostHog['register']>(),
  opt_out_capturing: vi.fn<PostHog['opt_out_capturing']>(),
}));
vi.mock('posthog-js', () => ({ posthog: sdk }));
const environment = {
  MODE: 'production',
  DEV: false,
  VERCEL_ENV: 'production',
  VITE_POSTHOG_ENABLED: 'true',
  VITE_POSTHOG_KEY: 'phc_test_project',
  VITE_POSTHOG_HOST: 'https://us.i.posthog.com',
  VITE_API_BASE_URL: 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com',
};

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
});

it('기본 비활성과 테스트 모드에서는 SDK를 초기화하지 않는다', async () => {
  const { initializeAnalytics } = await import('./analytics');
  initializeAnalytics({});
  initializeAnalytics();
  initializeAnalytics({ ...environment, MODE: 'test' });
  expect(sdk.init).not.toHaveBeenCalled();
});

it('앱 초기화는 한 번이며 history 페이지뷰·클릭만 수집하고 마스킹을 함께 구성한다', async () => {
  const { initializeAnalytics, analyticsClient } = await import('./analytics');
  initializeAnalytics(environment, 'YAPPPlusWebView');
  initializeAnalytics(environment, 'YAPPPlusWebView');
  expect(analyticsClient).toBe(sdk);
  expect(sdk.init).toHaveBeenCalledTimes(1);
  expect(sdk.init).toHaveBeenCalledWith(
    'phc_test_project',
    expect.objectContaining({
      api_host: 'https://us.i.posthog.com',
      capture_pageview: 'history_change',
      autocapture: {
        dom_event_allowlist: ['click'],
        capture_copied_text: false,
        capture_value_css_selector_allowlist: [],
      },
      session_recording: expect.objectContaining({ maskAllInputs: true, maskTextSelector: '*' }),
    }),
  );
  expect(sdk.register).toHaveBeenCalledWith({ environment: 'production' });
});

it('SDK 초기화가 실패하면 수집을 중단하고 앱에는 예외를 전파하지 않는다', async () => {
  sdk.init.mockImplementation(() => {
    throw new Error('SDK 초기화 실패');
  });
  const { initializeAnalytics } = await import('./analytics');
  expect(() => initializeAnalytics(environment, 'YAPPPlusWebView')).not.toThrow();
  expect(sdk.opt_out_capturing).toHaveBeenCalledOnce();
  expect(sdk.register).not.toHaveBeenCalled();
  initializeAnalytics(environment, 'YAPPPlusWebView');
  expect(sdk.init).toHaveBeenCalledOnce();
});

it('SDK 저장소까지 실패해도 제품 실행을 중단하지 않는다', async () => {
  sdk.init.mockImplementation(() => {
    throw new Error('SDK 초기화 실패');
  });
  sdk.opt_out_capturing.mockImplementation(() => {
    throw new Error('저장소 실패');
  });
  const { initializeAnalytics } = await import('./analytics');
  expect(() => initializeAnalytics(environment, 'YAPPPlusWebView')).not.toThrow();
});

it('운영 웹도 일반 브라우저와 유사 UA에서는 초기화하지 않는다', async () => {
  const { initializeAnalytics } = await import('./analytics');
  for (const agent of ['Mozilla/5.0', '', 'FakeYAPPPlusWebView']) {
    initializeAnalytics(environment, agent);
  }
  expect(sdk.init).not.toHaveBeenCalled();
});
