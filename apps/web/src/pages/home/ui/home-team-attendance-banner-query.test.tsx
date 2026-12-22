/** 인증된 홈의 Suspense 현황 조회와 정상적인 세션 부재를 검증합니다. */
import type * as Auth from '@/features/auth';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { currentWeekFixture } from '@/mocks/session-handlers';
import { HomeTeamAttendanceBanner } from './home-team-attendance-banner';

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof Auth>()),
  useNativeAuthSession: () => ({
    phase: 'SIGNED_IN',
    apiOptions: { baseUrl: apiBaseUrl, retry: 0 },
  }),
}));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: React.ReactNode }) => (
    <a href="/team-attendance/proofs">{children}</a>
  ),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it('인증된 홈에서 이번 주 현황을 로드하고 404는 배너 없이 처리한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-07T05:00:00Z'));
  vi.stubEnv('VITE_TEAM_ATTENDANCE_GALLERY', 'true');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  let progressCalls = 0;
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
      HttpResponse.json({
        weekStartDate: '2026-11-01',
        weekEndDate: '2026-11-07',
        session: {
          ...currentWeekFixture.session,
          sessionId: 1,
          type: 'TEAM',
          date: '2026-11-07',
          endDate: '2026-11-07',
          startTime: '14:00',
          attendanceStatus: 'NOT_ELIGIBLE',
        },
      }),
    ),
    http.get(`${apiBaseUrl}/api/sessions/current-week/team-attendance-photos`, () => {
      progressCalls += 1;
      return HttpResponse.json({
        sessionId: 1,
        sessionName: '팀 세션',
        approvedTeamCount: 0,
        totalTeamCount: 0,
        teams: [],
      });
    }),
  );
  render(
    <QueryClientProvider client={client}>
      <HomeTeamAttendanceBanner />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole('link', { name: '이번 주 팀별 인증 모아보기 확인하기' }),
  ).toBeVisible();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(progressCalls).toBe(1);
  server.use(
    http.get(`${apiBaseUrl}/api/sessions/current-week/team-attendance-photos`, () =>
      HttpResponse.json({ code: 'TEAM_PHOTO_NOT_FOUND' }, { status: 404 }),
    ),
  );
  await act(() => client.invalidateQueries());
  await waitFor(() => expect(screen.queryByRole('link')).not.toBeInTheDocument());
});
