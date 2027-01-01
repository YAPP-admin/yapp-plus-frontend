/** 웹 진입점이 탐색을 시작하기 전에 개발 모의 API의 준비 상태를 확인합니다. */
import { staticContentEnabled } from '@/features/static-content';

/** 정적 콘텐츠와 운영 모드에는 Service Worker 모의 응답을 등록하지 않습니다. */
export function prepareMockApi():
  | { kind: 'ready' }
  | { kind: 'invalid'; message: string }
  | { kind: 'pending'; ready: Promise<void> } {
  const staticFlag: unknown = import.meta.env.VITE_STATIC_CONTENT;

  if (staticFlag !== undefined && staticFlag !== 'true' && staticFlag !== 'false') {
    return { kind: 'invalid', message: '콘텐츠 설정을 확인해 주세요.' };
  }

  if (staticContentEnabled() || !import.meta.env.DEV) {
    return { kind: 'ready' };
  }
  const flag: unknown = import.meta.env.VITE_API_MOCKING;

  if (flag === undefined || flag === 'false') {
    return { kind: 'ready' };
  }

  if (flag !== 'true') {
    return { kind: 'invalid', message: 'VITE_API_MOCKING에는 true 또는 false를 설정해 주세요.' };
  }

  return { kind: 'pending', ready: startMockApi() };
}

async function startMockApi() {
  const { startMocking } = await import('./browser');
  await startMocking();
}
