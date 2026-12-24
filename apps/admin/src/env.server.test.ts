// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it('서버 렌더링에서도 브라우저 전역 없이 공개 API 주소를 검증한다', async () => {
  expect(typeof window).toBe('undefined');
  vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test');

  const { env } = await import('./env');

  expect(env.VITE_API_BASE_URL).toBe('https://api.example.test');
});

it('서버 렌더링에서 API 주소가 없으면 초기화에 실패한다', async () => {
  vi.stubEnv('VITE_API_BASE_URL', undefined);

  await expect(import('./env')).rejects.toThrow('VITE_API_BASE_URL');
});
