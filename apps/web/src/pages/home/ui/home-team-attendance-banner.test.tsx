/** 홈 조회 시 한국 일요일부터 토요일까지 팀 세션 주간을 판정합니다. */
import type * as Auth from '@/features/auth';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { find3QueryKey, find6QueryKey, find9QueryKey } from '@yapp-plus/api/generated';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { profileFixture } from '@/mocks/member-profile-handlers';
import { currentWeekFixture, scheduleFixture } from '@/mocks/session-handlers';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { currentWeekQueryOptions } from '@/features/team-attendance';
import { HomeTeamAttendanceBanner } from './home-team-attendance-banner';

const auth = vi.hoisted(() => ({ phase: 'SIGNED_IN' as 'SIGNED_IN' | 'BROWSER' }));

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof Auth>()),
  useNativeAuthSession: () => ({ phase: auth.phase, apiOptions: {} }),
}));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: React.ReactNode }) => (
    <a href="/team-attendance/proofs">{children}</a>
  ),
}));

function TestBanner() {
  const week = useQuery(currentWeekQueryOptions());

  return <HomeTeamAttendanceBanner week={week} />;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-07T23:59:59+09:00'));
  auth.phase = 'SIGNED_IN';
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function renderBanner(date: string) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  client.setQueryData(find3QueryKey(), profileFixture);
  client.setQueryData(find9QueryKey(), scheduleFixture);
  const weekFixture = {
    ...currentWeekFixture,
    session: {
      ...currentWeekFixture.session,
      type: 'TEAM' as const,
      date,
      endDate: date,
    },
  };
  client.setQueryData(find6QueryKey(), weekFixture);
  const banner = (active: boolean) => (
    <QueryClientProvider client={client}>
      <ScreenActiveContext value={active}>
        <TestBanner />
      </ScreenActiveContext>
    </QueryClientProvider>
  );
  const { rerender } = render(banner(true));

  return {
    setActive: (active: boolean) => rerender(banner(active)),
    refreshWeek: () =>
      client.setQueryData(find6QueryKey(), {
        ...weekFixture,
        weekStartDate: '2026-11-08',
        weekEndDate: '2026-11-14',
      }),
  };
}

it.each(['2026-10-31', '2026-11-08', '2026-11-14'])(
  '선택된 팀 세션 날짜 %s가 이번 주 밖이면 배너를 숨긴다',
  (date) => {
    renderBanner(date);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  },
);

it('주간 경계에서 강제로 갱신하지 않고 홈 재진입 시 현재 주를 다시 확인한다', async () => {
  const { setActive } = renderBanner('2026-11-07');
  expect(screen.getByRole('link')).toBeVisible();
  await act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByRole('link')).toBeVisible();
  setActive(false);
  setActive(true);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('새 주의 응답을 받으면 토요일 세션 시작 전부터 배너를 표시한다', async () => {
  const { refreshWeek } = renderBanner('2026-11-14');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  vi.setSystemTime(new Date('2026-11-08T00:00:00+09:00'));
  await act(async () => {
    refreshWeek();
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByRole('link')).toBeVisible();
});

it('정적 화면과 미인증 브라우저에서는 팀 세션이 있어도 프로필을 조회하지 않는다', () => {
  vi.stubEnv('VITE_API_MOCKING', 'false');

  for (const [staticContent, phase] of [
    ['true', 'SIGNED_IN'],
    ['false', 'BROWSER'],
  ] as const) {
    vi.stubEnv('VITE_STATIC_CONTENT', staticContent);
    auth.phase = phase;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(find6QueryKey(), {
      ...currentWeekFixture,
      session: { ...currentWeekFixture.session, type: 'TEAM' },
    });
    const { unmount } = render(
      <QueryClientProvider client={client}>
        <TestBanner />
      </QueryClientProvider>,
    );
    expect(client.getQueryState(find3QueryKey())).toBeUndefined();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    unmount();
  }
});
