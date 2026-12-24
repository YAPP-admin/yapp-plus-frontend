/** 웹 시작에 필요한 API 주소의 환경 변수 경계를 검증합니다. */
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

it.each(['https://api.example.test', 'http://localhost:3000'])(
  'HTTP(S) API 주소 %s를 그대로 사용한다',
  async (apiBaseUrl) => {
    vi.stubEnv('VITE_API_BASE_URL', apiBaseUrl);
    const { env } = await import('./env');

    expect(env.VITE_API_BASE_URL).toBe(apiBaseUrl);
  },
);

it('선택적인 분석 설정이 잘못되어도 API 환경 검증은 통과한다', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test');
  vi.stubEnv('VITE_POSTHOG_ENABLED', 'invalid');
  const { env } = await import('./env');

  expect(env.VITE_API_BASE_URL).toBe('https://api.example.test');
});

it.each([undefined, '', 'not-a-url', 'ftp://api.example.test'])(
  'API 주소가 누락되거나 잘못된 값이면 초기화를 중단한다: %s',
  async (apiBaseUrl) => {
    vi.stubEnv('VITE_API_BASE_URL', apiBaseUrl);

    await expect(import('./env')).rejects.toThrow(
      'VITE_API_BASE_URL에 유효한 HTTP(S) URL을 설정해 주세요.',
    );
  },
);
