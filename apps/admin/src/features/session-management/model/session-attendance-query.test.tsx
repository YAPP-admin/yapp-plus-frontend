import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider, useSuspenseQuery } from '@tanstack/react-query';
import { Suspense, type ReactNode } from 'react';
import { HttpResponse, http } from 'msw';
import { expect, it } from 'vitest';
import { closeMutation, cancel1Mutation, zList10Response } from '@yapp-plus/api/generated';
import { fakeAdminSessionResponse, fakeSessionListResponse } from '@yapp-plus/api/generated/faker';
import { createAdminQueryClient } from '~/query-client';
import { apiBaseUrl, server } from '~/mocks/server';
import {
  attendanceBadgeMutationOptions,
  attendanceCodeIssueMutationOptions,
  attendanceCodeReissueMutationOptions,
  attendanceOverrideMutationOptions,
  attendanceCodeApiQueryOptions,
  memberScoreDetailQueryOptions,
  sessionsQueryOptions,
  teamReviewDecisionMutationOptions,
  toAttendanceOverrideRequest,
  teamReviewsApiQueryOptions,
  useSessionAttendanceQuery,
  useSessionAttendanceQueryState,
} from './session-queries';

const attendanceResponse = {
  items: [
    {
      membershipId: 1001,
      attendanceRegistered: true,
      userName: '테스트 회원',
      position: 'IOS',
      latestReportType: 'LATE',
      latestReportReason: '운영진 확인 필요',
      checkedInAt: '2026-10-31T05:00:00Z',
      earlyLeaveAt: '2026-10-31T07:00:00Z',
      status: 'EARLY_LEAVE',
      scoreDelta: -4,
      badgeVerified: true,
      badgeVerifiedAt: '2026-10-31T05:05:00Z',
      selectedStatuses: ['EARLY_LEAVE_ONE_HOUR'],
      effectiveStatus: 'EARLY_LEAVE',
      correctedAt: '2026-10-31T08:00:00Z',
      latestReportTypes: ['LATE'],
      latestReportSubmittedAt: '2026-10-31T04:30:00Z',
    },
  ],
  nextCursor: null,
} as const;

function createWrapper() {
  const client = createAdminQueryClient();

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <Suspense fallback={<output>불러오는 중</output>}>{children}</Suspense>
      </QueryClientProvider>
    );
  };
}

it('출석 명단 조회 실패 후 원본 조회 상태로 재시도하면 명단을 반환한다', async () => {
  let requests = 0;
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      () => {
        requests += 1;

        return requests === 1
          ? HttpResponse.json({ message: '조회 실패' }, { status: 500 })
          : HttpResponse.json(attendanceResponse);
      },
    ),
  );

  const { result } = renderHook(
    () => {
      const { query, members } = useSessionAttendanceQueryState(33, '101');

      return { isError: query.isError, refetch: query.refetch, members };
    },
    { wrapper: createWrapper() },
  );

  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.members).toEqual([]);

  await act(async () => {
    await result.current.refetch();
  });

  await waitFor(() => expect(result.current.members).toHaveLength(1));
  expect(result.current.isError).toBe(false);
  expect(result.current.members[0]?.membershipId).toBe('1001');
});

it('생성 SDK 출석 명단을 실제 체크인·조퇴 시각이 포함된 회원 모델로 변환한다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      () => HttpResponse.json(attendanceResponse),
    ),
  );

  const { result } = renderHook(() => useSessionAttendanceQuery(33, '101'), {
    wrapper: createWrapper(),
  });

  await waitFor(() => expect(result.current.members).toHaveLength(1));

  expect(result.current.members[0]).toMatchObject({
    membershipId: '1001',
    name: '테스트 회원',
    part: 'ios',
    attendance: {
      status: 'earlyLeave',
      checkedInAt: '2026-10-31T05:00:00Z',
      earlyLeaveAt: '2026-10-31T07:00:00Z',
    },
    badge: { verified: true, verifiedAt: '2026-10-31T05:05:00Z' },
    score: { source: 'server', delta: -4 },
    latestReport: {
      type: 'late',
      reason: '운영진 확인 필요',
      submittedAt: '2026-10-31T04:30:00Z',
    },
    selectedStatuses: ['EARLY_LEAVE_ONE_HOUR'],
    effectiveStatus: 'EARLY_LEAVE',
    correctedAt: '2026-10-31T08:00:00Z',
  });
});

it.each([
  ['MOBILE', 'mobile'],
  ['AI_NATIVE', 'ai-native'],
] as const)('API 직군 %s를 출석 화면 직군 %s로 변환한다', async (apiPosition, part) => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      () =>
        HttpResponse.json({
          ...attendanceResponse,
          items: [{ ...attendanceResponse.items[0], position: apiPosition }],
        }),
    ),
  );

  const { result } = renderHook(() => useSessionAttendanceQuery(33, '101'), {
    wrapper: createWrapper(),
  });

  await waitFor(() => expect(result.current.members).toHaveLength(1));

  expect(result.current.members[0]?.part).toBe(part);
});

it.each([
  ['EARLY_LEAVE_ONE_HOUR', 'withinOneHour'],
  ['EARLY_LEAVE_THREE_HOUR', 'withinThreeHours'],
] as const)('새 조퇴 상태 %s를 시간 구간으로 보존한다', async (status, durationBand) => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      () =>
        HttpResponse.json({
          ...attendanceResponse,
          items: [{ ...attendanceResponse.items[0], status, selectedStatuses: [status] }],
        }),
    ),
  );

  const { result } = renderHook(() => useSessionAttendanceQuery(33, '101'), {
    wrapper: createWrapper(),
  });

  await waitFor(() => expect(result.current.members).toHaveLength(1));

  expect(result.current.members[0]?.attendance).toMatchObject({
    status: 'earlyLeave',
    durationBand,
  });
});

it('selectedStatuses가 있으면 기존 status보다 선택된 출석 상태를 우선 표시한다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      () =>
        HttpResponse.json({
          ...attendanceResponse,
          items: [
            {
              ...attendanceResponse.items[0],
              status: 'PRESENT',
              selectedStatuses: ['UNEXCUSED_LATE_ONE_HOUR'],
            },
          ],
        }),
    ),
  );

  const { result } = renderHook(() => useSessionAttendanceQuery(33, '101'), {
    wrapper: createWrapper(),
  });

  await waitFor(() => expect(result.current.members).toHaveLength(1));

  expect(result.current.members[0]?.attendance).toMatchObject({
    status: 'late',
    penaltyCategory: 'unauthorized',
    durationBand: 'withinOneHour',
  });
});

it('복수 selectedStatuses를 화면의 복수 출결 선택값으로 변환한다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      () =>
        HttpResponse.json({
          ...attendanceResponse,
          items: [
            {
              ...attendanceResponse.items[0],
              status: 'LATE_ONE_HOUR',
              selectedStatuses: ['UNEXCUSED_LATE_ONE_HOUR', 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR'],
            },
          ],
        }),
    ),
  );

  const { result } = renderHook(() => useSessionAttendanceQuery(33, '101'), {
    wrapper: createWrapper(),
  });

  await waitFor(() => expect(result.current.members).toHaveLength(1));

  expect(result.current.members[0]?.attendanceEdits).toMatchObject([
    {
      status: 'late',
      penaltyCategory: 'unauthorized',
      durationBand: 'withinOneHour',
    },
    {
      status: 'earlyLeave',
      penaltyCategory: 'unauthorized',
      durationBand: 'withinOneHour',
    },
  ]);
});

it('selectedStatuses가 비어 있으면 기존 status를 출석 상태로 표시한다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance`,
      () =>
        HttpResponse.json({
          ...attendanceResponse,
          items: [
            {
              ...attendanceResponse.items[0],
              status: 'EARLY_LEAVE_THREE_HOUR',
              selectedStatuses: [],
            },
          ],
        }),
    ),
  );

  const { result } = renderHook(() => useSessionAttendanceQuery(33, '101'), {
    wrapper: createWrapper(),
  });

  await waitFor(() => expect(result.current.members).toHaveLength(1));

  expect(result.current.members[0]?.attendance).toMatchObject({
    status: 'earlyLeave',
    penaltyCategory: 'unknown',
    durationBand: 'withinThreeHours',
  });
});

it.each([
  ['withinOneHour', 'EARLY_LEAVE_ONE_HOUR'],
  ['withinThreeHours', 'EARLY_LEAVE_THREE_HOUR'],
] as const)('조퇴 시간 구간 %s를 서버 상태 %s로 전송한다', (durationBand, status) => {
  expect(
    toAttendanceOverrideRequest({
      membershipId: '1001',
      status: 'earlyLeave',
      penaltyCategory: 'regular',
      durationBand,
      reason: '운영진 판정',
    }),
  ).toEqual({ statuses: [status], reason: '운영진 판정' });
});

it('지각과 조퇴를 함께 선택하면 하나의 요청에 두 상태를 전송한다', () => {
  expect(
    toAttendanceOverrideRequest([
      {
        membershipId: '1001',
        status: 'late',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
        reason: '운영진 판정',
      },
      {
        membershipId: '1001',
        status: 'earlyLeave',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
        reason: '운영진 판정',
      },
    ]),
  ).toEqual({
    statuses: ['UNEXCUSED_LATE_ONE_HOUR', 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR'],
    reason: '운영진 판정',
  });
});

it('생성 SDK 출석 코드와 팀 사진 검수 응답을 화면 모델로 변환한다', async () => {
  const paths: string[] = [];
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance-code`,
      ({ request }) => {
        paths.push(new URL(request.url).pathname);

        return HttpResponse.json({
          status: 'ISSUED',
          code: 123456,
          revision: 1,
          issuedAt: '2026-10-31T05:00:00Z',
          issuedByStaffId: 1,
        });
      },
    ),
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/team-attendance-photos`,
      ({ request }) => {
        paths.push(new URL(request.url).pathname);

        return HttpResponse.json({
          items: [
            {
              photoId: 1,
              teamId: 2,
              teamName: '테스트 팀',
              uploaderId: 3,
              uploaderName: '업로더',
              submittedAt: '2026-10-31T05:00:00Z',
              status: 'PENDING',
              readUrl: 'https://example.com/team-photo.jpg',
              members: [
                {
                  membershipId: 1001,
                  userName: '테스트 회원',
                  selected: true,
                  provisionalStatus: 'PRESENT',
                  priorReports: [],
                },
              ],
            },
          ],
        });
      },
    ),
  );

  const client = createAdminQueryClient();
  const code = await client.fetchQuery(attendanceCodeApiQueryOptions(33, '101'));
  const reviews = await client.fetchQuery(teamReviewsApiQueryOptions(33, '101'));

  expect(attendanceCodeApiQueryOptions(33, '101').queryKey).toEqual([
    'admin',
    'generations',
    '33',
    'sessions',
    '101',
    'attendance-code',
  ]);
  expect(teamReviewsApiQueryOptions(33, '101').queryKey).toEqual([
    'admin',
    'generations',
    '33',
    'sessions',
    '101',
    'team-reviews',
  ]);
  expect(paths).toEqual([
    '/api/admin/generations/33/sessions/101/attendance-code',
    '/api/admin/generations/33/sessions/101/team-attendance-photos',
  ]);
  expect(code).toEqual({ state: 'active', code: '123456', expiresAt: null });
  expect(reviews[0]).toMatchObject({
    teamId: '2',
    teamName: '테스트 팀',
    reviewState: 'pending',
    photo: {
      access: 'available',
      selectedMembershipIds: ['1001'],
      readUrl: 'https://example.com/team-photo.jpg',
    },
  });
});

it('출결 변경 mutation이 생성 SDK 계약에 맞는 요청을 보낸다', async () => {
  let overrideBody: unknown;
  let badgeBody: unknown;
  let closeRequestCount = 0;
  let cancelRequestCount = 0;

  server.use(
    http.patch(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance/:membershipId`,
      async ({ request }) => {
        overrideBody = await request.json();

        return HttpResponse.json({});
      },
    ),
    http.patch(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance/:membershipId/badge`,
      async ({ request }) => {
        badgeBody = await request.json();

        return HttpResponse.json({});
      },
    ),
    http.post(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance/close`,
      () => {
        closeRequestCount += 1;

        return HttpResponse.json({});
      },
    ),
    http.post(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance/close/cancel`,
      () => {
        cancelRequestCount += 1;

        return HttpResponse.json({});
      },
    ),
  );

  const client = createAdminQueryClient();
  await client
    .getMutationCache()
    .build(client, attendanceOverrideMutationOptions(33, '101'))
    .execute({
      membershipId: '1001',
      status: 'late',
      penaltyCategory: 'regular',
      durationBand: 'withinThreeHours',
      reason: '운영진 판정',
    });
  await client
    .getMutationCache()
    .build(client, attendanceBadgeMutationOptions(33, '101'))
    .execute({ membershipId: '1001', verified: true });
  await client
    .getMutationCache()
    .build(client, closeMutation())
    .execute({ path: { generationId: 33, sessionId: 101 } });
  await client
    .getMutationCache()
    .build(client, cancel1Mutation())
    .execute({ path: { generationId: 33, sessionId: 101 } });

  expect(overrideBody).toEqual({
    statuses: ['LATE_THREE_HOUR'],
    reason: '운영진 판정',
  });
  expect(badgeBody).toEqual({ enabled: true });
  expect(closeRequestCount).toBe(1);
  expect(cancelRequestCount).toBe(1);
});

it('복수 출결 상태를 하나의 PATCH 요청으로 전송한다', async () => {
  const overrideBodies: unknown[] = [];

  server.use(
    http.patch(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance/:membershipId`,
      async ({ request }) => {
        overrideBodies.push(await request.json());

        return HttpResponse.json({});
      },
    ),
  );

  const client = createAdminQueryClient();
  await client
    .getMutationCache()
    .build(client, attendanceOverrideMutationOptions(33, '101'))
    .execute([
      {
        membershipId: '1001',
        status: 'late',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
        reason: '운영진 판정',
      },
      {
        membershipId: '1001',
        status: 'earlyLeave',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
        reason: '운영진 판정',
      },
    ]);

  expect(overrideBodies).toEqual([
    {
      statuses: ['UNEXCUSED_LATE_ONE_HOUR', 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR'],
      reason: '운영진 판정',
    },
  ]);
});

it('mock 출결 수정 결과가 다시 조회한 명단에 반영된다', async () => {
  const attendanceUrl = `${apiBaseUrl}/api/admin/generations/997/sessions/998/attendance?size=50`;
  const initialResponse = await fetch(attendanceUrl);
  const initial = zList10Response.parse(await initialResponse.json());
  const [member] = initial.items;

  expect(initialResponse.ok).toBe(true);
  expect(member).toBeDefined();

  if (member === undefined) {
    throw new Error('mock 출석 명단이 비어 있습니다.');
  }

  const updateResponse = await fetch(
    `${apiBaseUrl}/api/admin/generations/997/sessions/998/attendance/${String(member.membershipId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statuses: ['ABSENT'], reason: null }),
    },
  );
  const refreshedResponse = await fetch(attendanceUrl);
  const refreshed = zList10Response.parse(await refreshedResponse.json());
  const refreshedMember = refreshed.items.find(
    (candidate) => candidate.membershipId === member.membershipId,
  );

  expect(updateResponse.ok).toBe(true);
  expect(refreshedMember).toMatchObject({ status: 'ABSENT', scoreDelta: -12 });
});

it('mock 무단결석 선택은 -20점과 선택 정보를 다시 조회해도 유지한다', async () => {
  const attendanceUrl = `${apiBaseUrl}/api/admin/generations/1001/sessions/1002/attendance`;
  const initialResponse = await fetch(attendanceUrl);
  const initial = zList10Response.parse(await initialResponse.json());
  const membershipId = initial.items[0]?.membershipId;
  expect(membershipId).toBeDefined();

  const updateResponse = await fetch(`${attendanceUrl}/${String(membershipId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      statuses: ['UNEXCUSED_ABSENT'],
      reason: null,
    }),
  });
  const refreshedResponse = await fetch(attendanceUrl);
  const refreshed = zList10Response.parse(await refreshedResponse.json());

  expect(updateResponse.ok).toBe(true);
  expect(refreshed.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        membershipId: Number(membershipId),
        status: 'ABSENT',
        scoreDelta: -20,
        selectedStatuses: ['UNEXCUSED_ABSENT'],
        effectiveStatus: 'ABSENT',
      }),
    ]),
  );
});

it('출석 코드와 팀 사진 검수 mutation이 생성 SDK 계약에 맞는 요청을 보낸다', async () => {
  let issueRequestCount = 0;
  let reissueRequestCount = 0;
  let decisionBody: unknown;

  server.use(
    http.post(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance-code`,
      () => {
        issueRequestCount += 1;

        return HttpResponse.json({
          status: 'ISSUED',
          code: 123456,
          revision: 1,
          issuedAt: '2026-10-31T05:00:00Z',
          issuedByStaffId: 1,
        });
      },
    ),
    http.post(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/attendance-code/reissue`,
      () => {
        reissueRequestCount += 1;

        return HttpResponse.json({
          status: 'ISSUED',
          code: 654321,
          revision: 2,
          issuedAt: '2026-10-31T06:00:00Z',
          issuedByStaffId: 1,
        });
      },
    ),
    http.post(
      `${apiBaseUrl}/api/admin/generations/:generationId/sessions/:sessionId/team-attendance-photos/:photoId/decision`,
      async ({ request }) => {
        decisionBody = await request.json();

        return HttpResponse.json({
          photoId: 7,
          status: 'REJECTED',
          decidedAt: '2026-10-31T06:05:00Z',
        });
      },
    ),
  );

  const client = createAdminQueryClient();
  const issuedCode = await client
    .getMutationCache()
    .build(client, attendanceCodeIssueMutationOptions(33, '101'))
    .execute(undefined);
  const reissuedCode = await client
    .getMutationCache()
    .build(client, attendanceCodeReissueMutationOptions(33, '101'))
    .execute(undefined);
  await client
    .getMutationCache()
    .build(client, teamReviewDecisionMutationOptions(33, '101'))
    .execute({ photoId: '7', decision: 'reject', reason: '사진이 기준과 다릅니다.' });

  expect(issuedCode).toEqual({ state: 'active', code: '123456', expiresAt: null });
  expect(reissuedCode).toEqual({ state: 'active', code: '654321', expiresAt: null });
  expect(issueRequestCount).toBe(1);
  expect(reissueRequestCount).toBe(1);
  expect(decisionBody).toEqual({ decision: 'REJECTED', reason: '사진이 기준과 다릅니다.' });
});

it('회원별 출석 점수 상세 API 응답을 점수 근거 모델로 변환한다', async () => {
  server.use(
    http.get(
      `${apiBaseUrl}/api/admin/generations/:generationId/memberships/:membershipId/attendance-statistics`,
      () =>
        HttpResponse.json({
          membershipId: 1001,
          name: '테스트 회원',
          generationNumber: 12,
          position: 'IOS',
          totalScore: 88,
          deductions: [
            {
              sessionId: 101,
              sessionName: '1회차 정규 세션',
              status: 'LATE',
              delta: -4,
              checkedInAt: '2026-10-31T05:00:00Z',
              earlyLeaveAt: null,
            },
            {
              sessionId: 102,
              sessionName: '2회차 팀 세션',
              status: 'ABSENT',
              delta: -8,
              checkedInAt: null,
              earlyLeaveAt: null,
            },
          ],
        }),
    ),
  );

  const { result } = renderHook(() => useSuspenseQuery(memberScoreDetailQueryOptions(33, '1001')), {
    wrapper: createWrapper(),
  });
  await waitFor(() => expect(result.current.data.attendanceEntries).toHaveLength(2));
  const detail = result.current.data;

  expect(detail).toEqual({
    totalScore: 88,
    adjustmentEntries: [],
    attendanceEntries: [
      {
        sessionId: '101',
        title: '1회차 정규 세션',
        score: {
          source: 'server',
          delta: -4,
          description: '서버 확정 지각 감점',
        },
      },
      {
        sessionId: '102',
        title: '2회차 팀 세션',
        score: {
          source: 'server',
          delta: -8,
          description: '서버 확정 결석 감점',
        },
      },
    ],
  });
});

it('저장된 마감 상태를 진행 여부보다 우선해 세션 출석 단계로 변환한다', () => {
  const session = fakeAdminSessionResponse();
  const toSession = (
    attendancePhase: 'OPEN' | 'CLOSED',
    status: 'NOT_STARTED' | 'STARTED',
  ): typeof session => ({
    ...session,
    attendancePhase,
    attendanceSummary: { ...session.attendanceSummary, status },
  });
  const { select } = sessionsQueryOptions(33);

  if (!select) {
    throw new Error('세션 목록 변환 함수가 필요합니다.');
  }

  const phases = select({
    ...fakeSessionListResponse(),
    sessions: [
      toSession('CLOSED', 'STARTED'),
      toSession('CLOSED', 'NOT_STARTED'),
      toSession('OPEN', 'STARTED'),
      toSession('OPEN', 'NOT_STARTED'),
    ],
  }).map((item) => item.phase);

  expect(phases).toEqual(['closed', 'closed', 'open', 'unknown']);
});
