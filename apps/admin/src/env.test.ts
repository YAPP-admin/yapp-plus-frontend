import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each(['https://api.example.test', 'http://localhost:8080'])(
  '정상 API 주소 %s를 사용한다',
  async (url) => {
    vi.stubEnv('VITE_API_BASE_URL', url);

    const { env } = await import('./env');

    expect(env.VITE_API_BASE_URL).toBe(url);
  },
);

it.each([undefined, '', 'not-a-url', 'ftp://api.example.test'])(
  'API 주소가 %s이면 초기화에 실패한다',
  async (url) => {
    vi.stubEnv('VITE_API_BASE_URL', url);

    await expect(import('./env')).rejects.toThrow('VITE_API_BASE_URL');
  },
);
