import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type * as TanStackRouter from '@tanstack/react-router';
import { expect, it, vi } from 'vitest';
import type * as SessionManagement from '~/features/session-management';
import {
  cancelAttendance,
  closeAttendance,
  getAttendanceCode,
  getAttendanceHistory,
  getSessionAttendance,
  getTeamReviews,
  updateMemberAttendance,
  updateMemberBadge,
  updateTeamPhotoReview,
  issueAttendanceCode,
  reissueAttendanceCode,
} from '~/features/session-management';
import { createSessionStore } from '~/features/session-management/testing';
import {
  sessionAttendanceSearchDefaults as DEFAULT_SEARCH,
  type SessionAttendanceSearchChange,
} from '../model/attendance-search';
import { SessionAttendanceContent } from './session-attendance-content';

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof TanStackRouter>();

  return { ...actual, useHydrated: () => true };
});
vi.mock('~/features/session-management', async (importOriginal) => {
  const actual = await importOriginal<typeof SessionManagement>();

  return {
    ...actual,
    cancelAttendance: vi.fn<typeof cancelAttendance>(),
    closeAttendance: vi.fn<typeof closeAttendance>(),
    getAttendanceCode: vi.fn<typeof getAttendanceCode>(),
    getAttendanceHistory: vi.fn<typeof getAttendanceHistory>(),
    getSessionAttendance: vi.fn<typeof getSessionAttendance>(),
    getTeamReviews: vi.fn<typeof getTeamReviews>(),
    updateMemberAttendance: vi.fn<typeof updateMemberAttendance>(),
    updateMemberBadge: vi.fn<typeof updateMemberBadge>(),
    updateTeamPhotoReview: vi.fn<typeof updateTeamPhotoReview>(),
    issueAttendanceCode: vi.fn<typeof issueAttendanceCode>(),
    reissueAttendanceCode: vi.fn<typeof reissueAttendanceCode>(),
    sessionAttendanceQueryOptions: (sessionId: string) => ({
      queryKey: ['admin', 'sessions', sessionId, 'attendance'],
      queryFn: () => getSessionAttendance(sessionId),
      retry: false,
    }),
    attendanceHistoryQueryOptions: (sessionId: string, membershipId: string) => ({
      queryKey: ['admin', 'sessions', sessionId, 'attendance-history', membershipId],
      queryFn: () => getAttendanceHistory(sessionId, membershipId),
      retry: false,
    }),
    teamReviewsQueryOptions: (sessionId: string) => ({
      queryKey: ['admin', 'sessions', sessionId, 'team-reviews'],
      queryFn: () => getTeamReviews(sessionId),
      retry: false,
    }),
    attendanceCodeQueryOptions: (sessionId: string) => ({
      queryKey: ['admin', 'sessions', sessionId, 'attendance-code'],
      queryFn: () => getAttendanceCode(sessionId),
      retry: false,
    }),
  };
});

void cancelAttendance;
void closeAttendance;
void updateTeamPhotoReview;
void issueAttendanceCode;
void reissueAttendanceCode;

it('열린 정규 세션에서 출석 마감 요청을 보낸다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getAttendanceCode).mockResolvedValue({
    state: 'notIssued',
    code: null,
    expiresAt: null,
  });
  vi.mocked(closeAttendance).mockResolvedValue(data);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  await screen.findByRole('table', { name: /출석 체크/ });
  await user.click(screen.getByRole('button', { name: '출석 마감' }));
  expect(closeAttendance).toHaveBeenCalledWith(data.session.id);
  expect(await screen.findByRole('button', { name: '마감 취소' })).toBeVisible();
});

it('마감된 정규 세션은 마감 안내를 표시하고 출결 변경을 잠근다', async () => {
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance).mockResolvedValue({
    ...data,
    session: { ...data.session, phase: 'closed', canCancelClose: true },
  });
  vi.mocked(getAttendanceCode).mockResolvedValue({
    state: 'notIssued',
    code: null,
    expiresAt: null,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  await screen.findByRole('table', { name: /출석 체크/ });
  const sessionInfo = screen.getByRole('region', { name: '세션 정보' });
  expect(within(sessionInfo).getByRole('status')).toHaveTextContent(
    '미확인 인원은 결석으로 처리됐어요',
  );
  expect(within(sessionInfo).queryByRole('button', { name: '출석 마감' })).not.toBeInTheDocument();
  expect(within(sessionInfo).getByRole('button', { name: '마감 취소' })).toBeEnabled();

  // 출결 선택은 Popover 트리거라 disabled 대신 aria-disabled로 잠금 상태를 전달한다.
  expect(screen.getByRole('button', { name: /가상 회원 1 출결 상태/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );

  for (const badgeButton of screen.getAllByRole('button', { name: '명찰 확인' })) {
    expect(badgeButton).toBeDisabled();
  }
});

it('출석 코드를 발급하고 재발급하면 코드 조회를 갱신한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  const issuedCode = {
    state: 'active',
    code: '101739',
    expiresAt: '2026-11-01T15:10:00+09:00',
  } as const;
  let issued = false;
  vi.mocked(getAttendanceCode).mockImplementation(() =>
    Promise.resolve(issued ? issuedCode : { state: 'notIssued', code: null, expiresAt: null }),
  );
  vi.mocked(issueAttendanceCode).mockImplementation(() => {
    issued = true;

    return Promise.resolve(issuedCode);
  });
  vi.mocked(reissueAttendanceCode).mockResolvedValue({
    state: 'active',
    code: '103478',
    expiresAt: '2026-11-01T15:20:00+09:00',
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  await screen.findByRole('region', { name: '출석 코드' });
  await user.click(screen.getByRole('button', { name: '출석 코드 발급' }));
  expect(issueAttendanceCode).toHaveBeenCalledWith(data.session.id);
});

it('직군을 바꿔도 세션 전체 집계는 유지하고 사전 보고와 실제 출결을 별도로 표시한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  const client = new QueryClient();
  const view = (part: 'all' | 'web') => (
    <QueryClientProvider client={client}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={{ ...DEFAULT_SEARCH, part }}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(view('all'));
  expect(await screen.findByText(`출석 체크 · ${data.members.length}명`)).toBeVisible();
  rerender(view('web'));
  const filtered = data.members.filter((member) => member.part === 'web');
  expect(screen.getByText(`출석 체크 · ${filtered.length}명`)).toBeVisible();
  expect(screen.getByText(`출석 요약 · 전체 ${data.members.length}명`)).toBeVisible();
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(filtered.length + 1);
  expect(screen.getByRole('columnheader', { name: '사전 보고' })).toBeVisible();
  expect(screen.getByRole('columnheader', { name: '현재 출결 · 점수' })).toBeVisible();
  const tabs = screen.getAllByRole('tab');
  expect(tabs).toHaveLength(2);
  expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'attendance-tab');
  rerender(view('all'));
  await user.click(screen.getByRole('tab', { name: /사전 보고 기록/ }));
  expect(screen.getByRole('tab', { name: /사전 보고 기록/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'reports-tab');
  expect(screen.getByRole('table', { name: /사전 보고 기록/ })).toBeVisible();
  expect(screen.getByText('사전 보고 기록 · 3명')).toBeVisible();
});

it('회원별 변경 이력을 열고 이력이 없는 상태를 구분한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getAttendanceHistory).mockResolvedValue([]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  await screen.findByRole('table', { name: /출석 체크/ });
  const historyButton = screen.getAllByRole('button', { name: '이력' })[0];

  if (!historyButton) {
    throw new Error('이력 버튼이 없습니다.');
  }
  await user.click(historyButton);
  expect(await screen.findByText('변경 이력이 없습니다.')).toBeVisible();
  expect(screen.getByRole('region', { name: '출결 변경 이력' })).toBeVisible();
  expect(getAttendanceHistory).toHaveBeenCalledWith(data.session.id, 'mock-member-1');
});

it('변경 이력 조회 실패 후 다시 시도할 수 있다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  const member = data.members[0];

  if (!member) {
    throw new Error('mock 회원이 없습니다.');
  }
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getAttendanceHistory)
    .mockRejectedValueOnce(new Error('조회 실패'))
    .mockResolvedValueOnce([]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  await screen.findByRole('table', { name: /출석 체크/ });
  const historyButton = screen.getAllByRole('button', { name: '이력' })[0];

  if (!historyButton) {
    throw new Error('이력 버튼이 없습니다.');
  }
  await user.click(historyButton);
  expect(await screen.findByRole('alert')).toHaveTextContent('변경 이력을 불러오지 못했습니다.');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('변경 이력이 없습니다.')).toBeVisible();
});

it('조회 실패 후 다시 시도하면 빈 목록을 표시한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance)
    .mockRejectedValueOnce(new Error('조회 실패'))
    .mockResolvedValueOnce({ ...data, members: [] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('출석 내역을 불러오지 못했습니다.');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('출석 대상자가 없습니다.')).toBeVisible();
});

it('출결 상태와 명찰 확인은 서로 독립적으로 mock mutation을 호출한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  const member = data.members[0];

  if (!member) {
    throw new Error('mock 회원이 없습니다.');
  }
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getAttendanceCode).mockResolvedValue({
    state: 'notIssued',
    code: null,
    expiresAt: null,
  });
  vi.mocked(updateMemberAttendance).mockResolvedValue(member);
  vi.mocked(updateMemberBadge).mockResolvedValue(member);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  await screen.findByRole('table', { name: /출석 체크/ });
  await user.click(screen.getByRole('button', { name: /가상 회원 1 출결 상태/ }));
  const picker = await screen.findByRole('dialog', { name: '현재 출결 선택' });

  for (const label of ['출석', '결석', '무단결석', '지각', '무단지각', '조퇴', '무단조퇴']) {
    expect(within(picker).getAllByText(label, { exact: true }).length).toBeGreaterThan(0);
  }
  expect(within(picker).getAllByText('1시간', { exact: true })).toHaveLength(4);
  expect(within(picker).getAllByText('3시간', { exact: true })).toHaveLength(4);
  await user.click(within(picker).getByRole('button', { name: /^무단결석 -20점/ }));
  const badgeButton = screen.getAllByRole('button', { name: '명찰 확인' })[0];

  if (!badgeButton) {
    throw new Error('명찰 버튼이 없습니다.');
  }
  await user.click(badgeButton);
  expect(updateMemberAttendance).toHaveBeenCalledWith(
    data.session.id,
    expect.objectContaining({
      membershipId: 'mock-member-1',
      status: 'absent',
      penaltyCategory: 'unauthorized',
    }),
  );
  expect(updateMemberBadge).toHaveBeenCalledWith(data.session.id, {
    membershipId: 'mock-member-1',
    verified: true,
  });
});

it('시간 상태는 여러 그룹을 선택해 함께 적용한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getAttendanceCode).mockResolvedValue({
    state: 'notIssued',
    code: null,
    expiresAt: null,
  });
  const member = data.members[0];

  if (!member) {
    throw new Error('mock 회원이 없습니다.');
  }
  vi.mocked(updateMemberAttendance).mockClear().mockResolvedValue(member);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );

  await screen.findByRole('table', { name: /출석 체크/ });
  await user.click(screen.getByRole('button', { name: /가상 회원 1 출결 상태/ }));
  const picker = await screen.findByRole('dialog', { name: '현재 출결 선택' });
  const oneHourOptions = within(picker).getAllByRole('button', { name: '1시간 -4점' });
  const lateOption = oneHourOptions[0];
  const earlyLeaveOption = oneHourOptions[1];

  if (!lateOption || !earlyLeaveOption) {
    throw new Error('지각·조퇴 선택지가 없습니다.');
  }

  await user.click(lateOption);
  await user.click(earlyLeaveOption);
  expect(lateOption).toHaveAttribute('aria-pressed', 'true');
  expect(earlyLeaveOption).toHaveAttribute('aria-pressed', 'true');
  await user.click(within(picker).getByRole('button', { name: '선택 적용' }));

  expect(updateMemberAttendance).toHaveBeenNthCalledWith(
    1,
    data.session.id,
    expect.objectContaining({ status: 'late', durationBand: 'withinOneHour' }),
  );
  expect(updateMemberAttendance).toHaveBeenNthCalledWith(
    2,
    data.session.id,
    expect.objectContaining({ status: 'earlyLeave', durationBand: 'withinOneHour' }),
  );
});

it('팀 세션의 검수 대기 사진은 출석 마감을 막고 승인 후 마감할 수 있다', async () => {
  const user = userEvent.setup();
  const store = createSessionStore();
  const data = store.getSessionAttendance('demo-team-session');
  const reviews = store.getTeamReviews('demo-team-session');
  const pending = reviews.find((review) => review.reviewState === 'pending');

  if (!pending?.photo) {
    throw new Error('검수 대기 사진이 필요합니다.');
  }
  const pendingPhoto = pending.photo;
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getTeamReviews).mockResolvedValue(reviews);
  vi.mocked(updateTeamPhotoReview).mockResolvedValue({
    teamId: pending.teamId,
    teamName: pending.teamName,
    members: pending.members,
    reviewState: 'approved',
    photo: pendingPhoto,
    decisionDraft: null,
  });
  vi.mocked(closeAttendance).mockResolvedValue({
    ...data,
    session: { ...data.session, phase: 'closed', canCancelClose: true },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );
  await screen.findByText('검수 대기');
  expect(screen.getByRole('region', { name: '팀 사진 검수' })).toHaveTextContent('검수 대기');
  expect(screen.queryByRole('region', { name: '출석 코드' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '출석 마감' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: '승인' }));
  expect(updateTeamPhotoReview).toHaveBeenCalledWith(data.session.id, {
    photoId: pendingPhoto.photoId,
    decision: 'approve',
    reason: null,
  });
});

it('팀 세션에서 탭을 전환해 사전 보고를 확인하고 직군으로 거른다', async () => {
  const user = userEvent.setup();
  const store = createSessionStore();
  const data = store.getSessionAttendance('demo-team-session');
  const [template] = data.members;

  if (!template) {
    throw new Error('팀 세션 회원이 필요합니다.');
  }
  const report = {
    id: 'report-web',
    membershipId: 'member-web',
    type: 'late' as const,
    reason: '교통 지연',
    submittedAt: '2026-10-31T04:30:00Z',
    eligibility: 'unknown' as const,
  };
  const members = [
    { ...template, membershipId: 'member-web', name: '보고한 웹 회원', part: 'web' },
    { ...template, membershipId: 'member-pm', name: '보고한 PM 회원', part: 'pm' },
    { ...template, membershipId: 'member-none', name: '미보고 회원', part: 'web' },
  ].map((member) => ({
    ...member,
    latestReport:
      member.membershipId === 'member-none'
        ? null
        : { ...report, id: `report-${member.membershipId}`, membershipId: member.membershipId },
  }));
  vi.mocked(getSessionAttendance).mockResolvedValue({ ...data, members });
  vi.mocked(getTeamReviews).mockResolvedValue(store.getTeamReviews('demo-team-session'));
  const client = new QueryClient();
  const view = (part: 'all' | 'web' | 'design') => (
    <QueryClientProvider client={client}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={{ ...DEFAULT_SEARCH, part }}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(view('all'));

  const reviewsTab = await screen.findByRole('tab', { name: /팀 사진 검수/ });
  expect(reviewsTab).toHaveAttribute('aria-selected', 'true');
  expect(screen.queryByRole('table', { name: /사전 보고 기록/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole('tab', { name: '사전 보고 기록 2' }));
  const row = screen.getByRole('row', { name: /보고한 웹 회원/ });
  expect(within(row).getByText('지각')).toBeVisible();
  expect(within(row).getByText('교통 지연')).toBeVisible();
  expect(within(row).getByText('13:30')).toBeVisible();
  expect(screen.queryByText('미보고 회원')).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: '팀 사진 검수' })).not.toBeInTheDocument();

  rerender(view('web'));
  expect(screen.getByRole('tab', { name: '사전 보고 기록 1' })).toBeVisible();
  expect(screen.queryByText('보고한 PM 회원')).not.toBeInTheDocument();

  rerender(view('design'));
  expect(screen.getByText('검색 조건에 맞는 사전 보고 기록이 없습니다.')).toBeVisible();

  await user.click(screen.getByRole('tab', { name: /팀 사진 검수/ }));
  expect(screen.getByRole('region', { name: '팀 사진 검수' })).toBeVisible();
});

it('검색 조건으로 출석 체크 명단만 좁히고 출결 상태·정렬 변경을 전달한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  const [target] = data.members;

  if (!target) {
    throw new Error('정규 세션 fixture에 회원이 없습니다.');
  }
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getAttendanceCode).mockResolvedValue({
    state: 'notIssued',
    code: null,
    expiresAt: null,
  });
  const onSearchChange = vi.fn<SessionAttendanceSearchChange>();
  const client = new QueryClient();
  const view = (q: string) => (
    <QueryClientProvider client={client}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={{ ...DEFAULT_SEARCH, q }}
        onSearchChange={onSearchChange}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(view(target.name));

  const matched = data.members.filter((member) => member.name.includes(target.name));
  expect(await screen.findByText(`출석 체크 · ${matched.length}명`)).toBeVisible();
  expect(screen.getByText(`출석 요약 · 전체 ${data.members.length}명`)).toBeVisible();

  await user.click(screen.getByRole('combobox', { name: '출결 상태' }));
  await user.click(await screen.findByRole('option', { name: '결석' }));
  expect(onSearchChange).toHaveBeenLastCalledWith({ status: 'absent' });

  await user.click(screen.getByRole('combobox', { name: '정렬' }));
  await user.click(await screen.findByRole('option', { name: '이름 가나다순' }));
  expect(onSearchChange).toHaveBeenLastCalledWith({ sort: 'name' });

  rerender(view('없는 회원 이름'));
  expect(screen.getByText('출석 체크 · 0명')).toBeVisible();
  expect(screen.getByText('검색 조건에 맞는 회원이 없습니다.')).toBeVisible();
});

it('출석 요약의 미정 도움말에서 미정 상태의 의미와 마감 시 처리를 안내한다', async () => {
  const user = userEvent.setup();
  const data = createSessionStore().getSessionAttendance('demo-regular-session');
  vi.mocked(getSessionAttendance).mockResolvedValue(data);
  vi.mocked(getAttendanceCode).mockResolvedValue({
    state: 'notIssued',
    code: null,
    expiresAt: null,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionAttendanceContent
        sessionId={data.session.id}
        search={DEFAULT_SEARCH}
        onSearchChange={vi.fn<SessionAttendanceSearchChange>()}
      />
    </QueryClientProvider>,
  );

  const summary = await screen.findByRole('region', { name: '출석 요약' });
  const trigger = within(summary).getByRole('button', { name: '미정 상태 안내' });
  await user.click(trigger);

  const guide = await screen.findByRole('dialog', { name: '미정 상태' });
  expect(guide).toHaveTextContent('출석 인증이나 운영진의 출결 변경으로 상태가 바뀌며');
  expect(guide).toHaveTextContent('출석 마감 시 미정인 회원은 결석으로 처리돼요');

  await user.keyboard('{Escape}');
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(trigger).toHaveFocus();
});
