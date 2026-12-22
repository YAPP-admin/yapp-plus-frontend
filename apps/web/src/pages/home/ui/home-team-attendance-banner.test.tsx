/** 홈 세션에 따라 현황 조회를 시작하는 시점과 권한을 검증합니다. */
import type * as ReactQuery from '@tanstack/react-query';
import type * as Auth from '@/features/auth';
import type * as TeamAttendance from '@/features/team-attendance';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { HomeTeamAttendanceBanner } from './home-team-attendance-banner';

const state = vi.hoisted(() => ({
  enabled: true,
  progress: { sessionId: 42 } as { sessionId: number } | null,
  error: false,
  calls: 0,
  week: {
    weekStartDate: '2026-11-01',
    weekEndDate: '2026-11-07',
    session: {
      sessionId: 42,
      type: 'TEAM',
      date: '2026-11-07',
      startTime: '14:00',
      attendanceStatus: 'NOT_ELIGIBLE',
    },
  },
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQuery>()),
  useSuspenseQuery: () => ({ data: state.week, isError: false, error: null }),
}));
vi.mock('@/features/team-attendance/model/current-week-query', () => ({
  currentWeekQueryOptions: () => ({ queryKey: ['week'] }),
}));
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof Auth>()),
  useNativeAuthSession: () => ({
    phase: state.enabled ? 'SIGNED_IN' : 'SIGNED_OUT',
    apiOptions: {},
  }),
}));
vi.mock('@/features/team-attendance', async (importOriginal) => ({
  ...(await importOriginal<typeof TeamAttendance>()),
  useCurrentWeekTeamPhotoProgress: () => {
    state.calls += 1;
    return { data: state.progress, error: state.error ? new Error('조회 실패') : null };
  },
}));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: React.ReactNode }) => (
    <a href="/team-attendance/proofs">{children}</a>
  ),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-07T05:00:00Z'));
  vi.stubEnv('VITE_TEAM_ATTENDANCE_GALLERY', 'true');
  state.enabled = true;
  state.progress = { sessionId: 42 };
  state.error = false;
  state.calls = 0;
  state.week = {
    weekStartDate: '2026-11-01',
    weekEndDate: '2026-11-07',
    session: {
      sessionId: 42,
      type: 'TEAM',
      date: '2026-11-07',
      startTime: '14:00',
      attendanceStatus: 'NOT_ELIGIBLE',
    },
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it('활동 운영진도 팀 세션 시작 후 배너를 본다', () => {
  render(<HomeTeamAttendanceBanner />);
  expect(screen.getByRole('link', { name: '이번 주 팀별 인증 모아보기 확인하기' })).toHaveAttribute(
    'href',
    '/team-attendance/proofs',
  );
  expect(state.calls).toBeGreaterThan(0);
});

it('정기 세션과 다음 주 팀 세션은 현황을 조회하지 않는다', () => {
  state.week.session.type = 'REGULAR';
  const { rerender } = render(<HomeTeamAttendanceBanner />);
  expect(state.calls).toBe(0);
  state.week.session.type = 'TEAM';
  state.week.session.date = '2026-11-14';
  rerender(<HomeTeamAttendanceBanner />);
  expect(state.calls).toBe(0);
});

it('팀 세션 시작 전에는 요청하지 않고 시작 정각부터 요청한다', async () => {
  vi.setSystemTime(new Date('2026-11-07T04:59:59Z'));
  render(<HomeTeamAttendanceBanner />);
  expect(state.calls).toBe(0);
  await act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByRole('link')).toBeVisible();
});

it('일요일 자정에 이전 현황을 숨긴다', async () => {
  vi.setSystemTime(new Date('2026-11-07T14:59:59Z'));
  render(<HomeTeamAttendanceBanner />);
  expect(screen.getByRole('link')).toBeVisible();
  await act(() => vi.advanceTimersByTime(1000));
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('비활성 화면이 다음 주에 돌아오면 지난 현황을 요청하지 않는다', () => {
  const { rerender } = render(
    <ScreenActiveContext value>
      <HomeTeamAttendanceBanner />
    </ScreenActiveContext>,
  );
  rerender(
    <ScreenActiveContext value={false}>
      <HomeTeamAttendanceBanner />
    </ScreenActiveContext>,
  );
  const calls = state.calls;
  vi.setSystemTime(new Date('2026-11-07T15:00:00Z'));
  rerender(
    <ScreenActiveContext value>
      <HomeTeamAttendanceBanner />
    </ScreenActiveContext>,
  );
  expect(state.calls).toBe(calls);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('다른 세션 응답, 정상 부재, 일반 오류와 공개 전에는 배너를 숨긴다', () => {
  state.progress = { sessionId: 41 };
  const { rerender } = render(<HomeTeamAttendanceBanner />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  state.progress = null;
  rerender(<HomeTeamAttendanceBanner />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  state.progress = { sessionId: 42 };
  state.error = true;
  rerender(<HomeTeamAttendanceBanner />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  state.error = false;
  state.enabled = false;
  const calls = state.calls;
  rerender(<HomeTeamAttendanceBanner />);
  expect(state.calls).toBe(calls);
});
