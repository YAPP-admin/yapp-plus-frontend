import '@yapp-plus/api/setup';
import { MotionGlobalConfig, useReducedMotion } from 'motion/react';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { client } from '@yapp-plus/api/generated';
import { onUnhandledApiRequest } from '@yapp-plus/api/mocks';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { apiBaseUrl, server, createTestHandlers } from './src/mocks/server';
import { resetMemberNoticeHandlerState } from './src/mocks/member-notice-handlers';

// DOM 환경에는 실제 레이아웃 측정이 없으므로 모션 감소 분기로 동작·이력을 검증합니다.
vi.mock(import('motion/react'), async (importOriginal) => ({
  ...(await importOriginal()),
  useReducedMotion: vi.fn<() => boolean>(() => true),
}));

// 애니메이션의 실제 이동과 시간은 Storybook·WebView에서 확인합니다.
MotionGlobalConfig.skipAnimations = true;

beforeAll(() => {
  server.listen({ onUnhandledRequest: onUnhandledApiRequest(apiBaseUrl) });
});

beforeEach(() => {
  vi.mocked(useReducedMotion).mockReturnValue(true);
  server.resetHandlers(...createTestHandlers());
  client.setConfig({ baseUrl: apiBaseUrl });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMemberNoticeHandlerState();
});

afterAll(() => {
  server.close();
});
