/** 이번 주의 시작된 팀 세션만 인증 현황 조회 대상으로 선택합니다. */
import type * as Auth from '@/features/auth';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { find6QueryKey } from '@yapp-plus/api/generated';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { currentWeekFixture } from '@/mocks/session-handlers';
import { useCurrentWeekTeamPhotoSession } from './use-current-week-team-photo-session';

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof Auth>()),
  useNativeAuthSession: () => ({ phase: 'SIGNED_IN', apiOptions: {} }),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-04T13:59:59+09:00'));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderSession(date: string) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(find6QueryKey(), {
    ...currentWeekFixture,
    session: {
      ...currentWeekFixture.session,
      type: 'TEAM',
      date,
      endDate: date,
      startTime: '14:00:00',
    },
  });

  return renderHook(() => useCurrentWeekTeamPhotoSession(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

it('수요일 팀 세션은 시작부터 주간 종료까지 조회 대상으로 삼는다', async () => {
  const { result } = renderSession('2026-11-04');
  expect(result.current.sessionId).toBeUndefined();

  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(result.current.sessionId).toBe(currentWeekFixture.session.sessionId);

  await act(() => vi.advanceTimersByTimeAsync(10 * 60 * 60 * 1000));
  expect(result.current.sessionId).toBe(currentWeekFixture.session.sessionId);

  await act(() => vi.advanceTimersByTimeAsync(3 * 24 * 60 * 60 * 1000));
  expect(result.current.sessionId).toBeUndefined();
});

it.each(['2026-10-31', '2026-11-08'])(
  '선택된 세션이 이번 주 밖인 %s이면 조회 대상에서 제외한다',
  (date) => {
    expect(renderSession(date).result.current.sessionId).toBeUndefined();
  },
);
