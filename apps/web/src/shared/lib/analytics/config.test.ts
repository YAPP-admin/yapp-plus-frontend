/** 수집 설정이 개발·운영 경계를 넘거나 잘못된 입력으로 활성화되지 않는지 검증합니다. */
import { expect, it } from 'vitest';
import { readAnalyticsConfig } from './config';

const production = {
  MODE: 'production',
  DEV: false,
  VERCEL_ENV: 'production',
  VITE_POSTHOG_ENABLED: 'true',
  VITE_POSTHOG_KEY: 'phc_test_project',
  VITE_POSTHOG_HOST: 'https://us.i.posthog.com',
  VITE_API_BASE_URL: 'https://44nk4mnqi7.execute-api.ap-northeast-2.amazonaws.com',
};

it('명시적으로 켠 운영 설정만 반환하고 키에 주변 공백이 있으면 제거한다', () => {
  expect(readAnalyticsConfig({ ...production, VITE_POSTHOG_KEY: ' phc_test_project ' })).toEqual({
    key: 'phc_test_project',
    host: 'https://us.i.posthog.com',
    environment: 'production',
  });
  expect(readAnalyticsConfig({})).toBeNull();
});

it.each([
  { VITE_POSTHOG_ENABLED: undefined },
  { VITE_POSTHOG_ENABLED: 'false' },
  { VITE_POSTHOG_ENABLED: 'yes' },
  { VITE_POSTHOG_KEY: '' },
  { VITE_POSTHOG_KEY: 'phc_invalid\nvalue' },
  { VITE_POSTHOG_HOST: 'https://us.i.posthog.com.evil.test' },
  { VITE_POSTHOG_HOST: 'http://us.i.posthog.com' },
  { VERCEL_ENV: 'preview' },
  { VERCEL_ENV: 'development' },
  { VERCEL_ENV: undefined },
  { DEV: true },
  { MODE: 'development' },
  { VITE_API_BASE_URL: 'https://vko4mtd7l4.execute-api.ap-northeast-2.amazonaws.com' },
  { VITE_API_BASE_URL: undefined },
  { VITE_API_MOCKING: 'true' },
  { VITE_STATIC_CONTENT: 'true' },
  { VITE_API_MOCKING: 'invalid' },
  { MODE: 'test' },
])('잘못된 설정·테스트·모킹은 SDK 설정을 만들지 않는다: %j', (override) => {
  expect(readAnalyticsConfig({ ...production, ...override })).toBeNull();
});
