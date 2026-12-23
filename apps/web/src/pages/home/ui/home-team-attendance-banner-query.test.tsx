/** 홈은 선택 세션과 회원의 현재 기수 자격으로 모아보기 배너를 표시합니다. */
import type * as Auth from '@/features/auth';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { find3QueryKey, find9QueryKey } from '@yapp-plus/api/generated';
import { act, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { profileFixture } from '@/mocks/member-profile-handlers';
import { apiBaseUrl, server } from '@/mocks/server';
import { currentWeekFixture, scheduleFixture } from '@/mocks/session-handlers';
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

it.each(['2026-11-01T00:00:00+09:00', '2026-11-07T14:00:00+09:00'])(
  '%s에 현재 기수 운영진도 배너를 보고 이전 기수와 대상 외 회원에게는 숨긴다',
  async (now) => {
    vi.setSystemTime(new Date(now));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    });
    let extraRequests = 0;
    let scheduleRequests = 0;
    const unexpectedRequest = () => {
      extraRequests += 1;
      return HttpResponse.json({}, { status: 404 });
    };
    const profile = `${apiBaseUrl}/api/users/me`;
    server.use(
      http.get(`${apiBaseUrl}/api/sessions/current-week`, () =>
        HttpResponse.json({
          ...currentWeekFixture,
          session: {
            ...currentWeekFixture.session,
            type: 'TEAM',
            attendanceStatus: 'NOT_ELIGIBLE',
          },
        }),
      ),
      http.get(profile, () => HttpResponse.json({ ...profileFixture, membershipStatus: 'STAFF' })),
      http.get(`${apiBaseUrl}/api/generations/current/sessions`, () => {
        scheduleRequests += 1;
        return HttpResponse.json(scheduleFixture);
      }),
      http.get(`${apiBaseUrl}/api/sessions/current-week/team-attendance-photos`, unexpectedRequest),
    );
    render(
      <QueryClientProvider client={client}>
        <HomeTeamAttendanceBanner />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole('link', { name: '이번 주 팀별 인증 모아보기 확인하기' }),
    ).toHaveAttribute('href', '/team-attendance/proofs');

    const key = find3QueryKey({ baseUrl: apiBaseUrl });
    for (const [membershipStatus, generationId, visible] of [
      ['OB', 28, false],
      ['PLAYER', 28, true],
      ['STAFF', 28, true],
      ['PLAYER', 27, false],
      ['OB', 27, false],
      ['STAFF', 27, false],
    ] as const) {
      server.use(
        http.get(profile, () =>
          HttpResponse.json({ ...profileFixture, membershipStatus, generationId }),
        ),
      );
      await act(() => client.invalidateQueries({ queryKey: key }));
      await waitFor(() => expect(Boolean(screen.queryByRole('link'))).toBe(visible));
    }

    server.use(
      http.get(profile, () => HttpResponse.json({ ...profileFixture, membershipStatus: 'STAFF' })),
    );
    await act(() => client.invalidateQueries({ queryKey: key }));
    expect(await screen.findByRole('link')).toBeVisible();
    server.use(
      http.get(profile, () =>
        HttpResponse.json({ code: 'MEMBER_APPROVAL_REQUIRED' }, { status: 403 }),
      ),
    );
    await act(() => client.invalidateQueries({ queryKey: key }));
    await waitFor(() => expect(client.getQueryState(key)?.status).toBe('error'));
    expect(screen.getByRole('link')).toBeVisible();
    expect(extraRequests).toBe(0);
    expect(scheduleRequests).toBe(1);

    server.use(
      http.get(profile, () => HttpResponse.json({ ...profileFixture, membershipStatus: 'STAFF' })),
    );
    await act(() => client.invalidateQueries({ queryKey: key }));
    expect(await screen.findByRole('link')).toBeVisible();
    server.use(
      http.get(`${apiBaseUrl}/api/generations/current/sessions`, () =>
        HttpResponse.json({ code: 'FAILED' }, { status: 500 }),
      ),
    );
    await act(() => client.invalidateQueries({ queryKey: find9QueryKey({ baseUrl: apiBaseUrl }) }));
    await waitFor(() =>
      expect(client.getQueryState(find9QueryKey({ baseUrl: apiBaseUrl }))?.status).toBe('error'),
    );
    expect(screen.getByRole('link')).toBeVisible();
  },
);
