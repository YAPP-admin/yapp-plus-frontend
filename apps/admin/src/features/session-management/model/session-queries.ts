import {
  mutationOptions,
  queryOptions,
  useMutation,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  get,
  find2Options,
  list8InfiniteOptions,
  list7,
  list11Options,
  badge,
  cancel1,
  close,
  decide,
  detail5Options,
  override,
  reissue,
  start,
  type AdminAttendanceListResponse,
  type AdminAttendanceStatisticsDetailResponse,
  type AttendanceCodeResponse,
  type OverrideAttendanceRequest,
  type TeamPhotoWithUrl,
} from '@yapp-plus/api/generated';
import { useEffect } from 'react';
import type { CreateSessionInput } from './session';
import { attendanceResultSchema } from './attendance';
import { attendanceEditInputSchema } from './attendance-input';
import type {
  AttendanceEditInput,
  AttendanceMutationInput,
  BadgeEditInput,
  TeamDecisionInput,
} from './attendance-input';
import type {
  AttendanceCodeViewModel,
  AttendanceMemberViewModel,
  MemberScoreViewModel,
  TeamReviewViewModel,
} from './attendance-view-model';
import {
  createSession,
  getAttendanceHistory,
  getAttendanceCode,
  getTeamReviews,
  updateSession,
} from '../service';

type MockAttendanceSelection = Pick<
  AttendanceEditInput,
  'status' | 'penaltyCategory' | 'durationBand'
> & {
  reason?: string | null;
};
type MockAttendanceRow = AdminAttendanceListResponse['items'][number] & {
  mockSelections?: MockAttendanceSelection[];
};

const POSITION_BY_API_VALUE: Record<string, string> = {
  PM: 'pm',
  DESIGN: 'design',
  ANDROID: 'android',
  IOS: 'ios',
  WEB: 'web',
  MOBILE: 'mobile',
  SERVER: 'server',
  AI_NATIVE: 'ai-native',
};

function toPosition(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  return POSITION_BY_API_VALUE[value.toUpperCase()] ?? null;
}

export const sessionsQueryOptions = (generationId: number) => {
  const options = find2Options({
    path: { generationId },
    query: { type: 'ALL' },
  });
  return queryOptions({
    ...options,
    retry: false,
    select: (response) =>
      response.sessions.map((session) => ({
        id: String(session.sessionId),
        name: session.name,
        type: session.type === 'TEAM' ? 'team' : 'regular',
        startDate: session.startDate,
        endDate: session.endDate,
        date: session.startDate,
        startTime: session.startTime,
        endTime: session.endTime,
        phase:
          session.attendanceSummary.status === 'STARTED' ? ('open' as const) : ('unknown' as const),
        attendance: {
          present: session.attendanceSummary.presentCount,
          pending: session.attendanceSummary.undecidedCount,
        },
      })),
  });
};

export const memberScoresQueryOptions = (generationId: number) => {
  const options = list11Options({ path: { generationId } });
  return queryOptions({
    ...options,
    retry: false,
    select: (response) =>
      response.items.map((item) => ({
        membershipId: String(item.membershipId),
        name: item.name,
        part: toPosition(item.position),
        initialScore: 100 as const,
        attendanceEntries: [],
        adjustmentEntries: [],
        totalScore: item.totalScore,
        warning: item.totalScore !== null && item.totalScore < 40,
      })),
  });
};

const deductionStatusLabels = {
  LATE: '지각',
  EARLY_LEAVE: '조퇴',
  ABSENT: '결석',
} as const;

export function toMemberScoreDetailViewModel(
  response: AdminAttendanceStatisticsDetailResponse,
): Pick<MemberScoreViewModel, 'attendanceEntries' | 'adjustmentEntries' | 'totalScore'> {
  return {
    attendanceEntries: response.deductions.map((deduction) => ({
      sessionId: String(deduction.sessionId),
      title: deduction.sessionName,
      score: {
        source: 'server' as const,
        delta: deduction.delta,
        description: `서버 확정 ${deductionStatusLabels[deduction.status]} 감점`,
      },
    })),
    adjustmentEntries: [],
    totalScore: response.totalScore,
  };
}

export const memberScoreDetailQueryOptions = (generationId: number, membershipId: string) => {
  const options = detail5Options({
    path: { generationId, membershipId: toNumberId(membershipId, '회원 ID') },
  });
  return queryOptions({
    ...options,
    retry: false,
    select: toMemberScoreDetailViewModel,
  });
};

function toReportType(value: string | null) {
  if (value === null) {
    return null;
  }

  switch (value.toUpperCase()) {
    case 'LATE':
      return 'late' as const;
    case 'EARLY_LEAVE':
      return 'earlyLeave' as const;
    case 'ABSENCE':
    case 'ABSENT':
      return 'absence' as const;
    default:
      return null;
  }
}

type SelectedAttendanceStatus =
  AdminAttendanceListResponse['items'][number]['selectedStatuses'][number];

function toAttendanceEditFromSelectedStatus(
  membershipId: string,
  selectedStatus: SelectedAttendanceStatus,
): AttendanceEditInput {
  switch (selectedStatus) {
    case 'PRESENT':
      return {
        membershipId,
        reason: null,
        status: 'present',
        penaltyCategory: null,
        durationBand: null,
      };
    case 'ABSENT':
      return {
        membershipId,
        reason: null,
        status: 'absent',
        penaltyCategory: 'regular',
        durationBand: null,
      };
    case 'UNEXCUSED_ABSENT':
      return {
        membershipId,
        reason: null,
        status: 'absent',
        penaltyCategory: 'unauthorized',
        durationBand: null,
      };
    case 'LATE_ONE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'late',
        penaltyCategory: 'regular',
        durationBand: 'withinOneHour',
      };
    case 'LATE_THREE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'late',
        penaltyCategory: 'regular',
        durationBand: 'withinThreeHours',
      };
    case 'UNEXCUSED_LATE_ONE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'late',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
      };
    case 'UNEXCUSED_LATE_THREE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'late',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinThreeHours',
      };
    case 'EARLY_LEAVE_ONE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'earlyLeave',
        penaltyCategory: 'regular',
        durationBand: 'withinOneHour',
      };
    case 'EARLY_LEAVE_THREE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'earlyLeave',
        penaltyCategory: 'regular',
        durationBand: 'withinThreeHours',
      };
    case 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'earlyLeave',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
      };
    case 'UNEXCUSED_EARLY_LEAVE_THREE_HOUR':
      return {
        membershipId,
        reason: null,
        status: 'earlyLeave',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinThreeHours',
      };
    default:
      throw new Error(`지원하지 않는 선택 출석 상태입니다: ${String(selectedStatus)}`);
  }
}

function toAttendanceResult(row: AdminAttendanceListResponse['items'][number]) {
  const selectedStatus = row.selectedStatuses[0];
  const status = selectedStatus ?? row.status;
  const selectedPenaltyCategory = selectedStatus?.startsWith('UNEXCUSED_')
    ? ('unauthorized' as const)
    : ('regular' as const);
  const common = {
    checkedInAt: row.checkedInAt,
    earlyLeaveAt: row.earlyLeaveAt,
    reason: null,
    explicitlyOverridden: false,
  } as const;

  switch (status) {
    case 'UNDECIDED':
      return attendanceResultSchema.parse({
        ...common,
        status: 'undecided',
        penaltyCategory: null,
        durationBand: null,
      });
    case 'PRESENT':
      return attendanceResultSchema.parse({
        ...common,
        status: 'present',
        penaltyCategory: null,
        durationBand: null,
      });
    case 'LATE_ONE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'late',
        penaltyCategory: selectedStatus === undefined ? 'unknown' : selectedPenaltyCategory,
        durationBand: 'withinOneHour',
      });
    case 'LATE_THREE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'late',
        penaltyCategory: selectedStatus === undefined ? 'unknown' : selectedPenaltyCategory,
        durationBand: 'withinThreeHours',
      });
    case 'UNEXCUSED_LATE_ONE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'late',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
      });
    case 'UNEXCUSED_LATE_THREE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'late',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinThreeHours',
      });
    case 'EARLY_LEAVE':
      return attendanceResultSchema.parse({
        ...common,
        status: 'earlyLeave',
        penaltyCategory: 'unknown',
        durationBand: null,
      });
    case 'EARLY_LEAVE_ONE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'earlyLeave',
        penaltyCategory: selectedStatus === undefined ? 'unknown' : selectedPenaltyCategory,
        durationBand: 'withinOneHour',
      });
    case 'EARLY_LEAVE_THREE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'earlyLeave',
        penaltyCategory: selectedStatus === undefined ? 'unknown' : selectedPenaltyCategory,
        durationBand: 'withinThreeHours',
      });
    case 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'earlyLeave',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinOneHour',
      });
    case 'UNEXCUSED_EARLY_LEAVE_THREE_HOUR':
      return attendanceResultSchema.parse({
        ...common,
        status: 'earlyLeave',
        penaltyCategory: 'unauthorized',
        durationBand: 'withinThreeHours',
      });
    case 'ABSENT':
      return attendanceResultSchema.parse({
        ...common,
        status: 'absent',
        penaltyCategory: selectedStatus === undefined ? 'unknown' : selectedPenaltyCategory,
        durationBand: null,
      });
    case 'UNEXCUSED_ABSENT':
      return attendanceResultSchema.parse({
        ...common,
        status: 'absent',
        penaltyCategory: 'unauthorized',
        durationBand: null,
      });
    case 'EXCUSED_ABSENCE':
      return attendanceResultSchema.parse({
        ...common,
        status: 'unsupported',
        penaltyCategory: 'unknown',
        durationBand: null,
      });
    default:
      throw new Error(`지원하지 않는 출석 상태입니다: ${String(status)}`);
  }
}

function toMemberViewModel(
  row: AdminAttendanceListResponse['items'][number],
): AttendanceMemberViewModel {
  const reportType =
    toReportType(row.latestReportType) ??
    row.latestReportTypes.map(toReportType).find((type) => type !== null) ??
    null;
  const mockSelections = (row as MockAttendanceRow).mockSelections;
  const attendanceEdits =
    mockSelections?.flatMap((selection) => {
      const parsed = attendanceEditInputSchema.safeParse({
        membershipId: String(row.membershipId),
        reason: selection.reason ?? null,
        ...selection,
      });
      return parsed.success ? [parsed.data] : [];
    }) ??
    row.selectedStatuses.map((selectedStatus) =>
      toAttendanceEditFromSelectedStatus(String(row.membershipId), selectedStatus),
    );
  return {
    membershipId: String(row.membershipId),
    name: row.userName,
    part: toPosition(row.position),
    teamId: null,
    attendance: toAttendanceResult(row),
    ...(attendanceEdits.length > 0 ? { attendanceEdits } : {}),
    selectedStatuses: row.selectedStatuses,
    effectiveStatus: row.effectiveStatus,
    correctedAt: row.correctedAt,
    latestReportTypes: row.latestReportTypes,
    latestReportSubmittedAt: row.latestReportSubmittedAt,
    latestReport:
      reportType === null
        ? null
        : {
            id: `attendance-report-${row.membershipId}`,
            membershipId: String(row.membershipId),
            type: reportType,
            reason: row.latestReportReason ?? '사유 없음',
            submittedAt: row.latestReportSubmittedAt,
            eligibility: 'unknown',
          },
    badge: {
      verified: row.badgeVerified,
      verifiedAt: row.badgeVerifiedAt,
    },
    score:
      row.scoreDelta === null
        ? { source: 'unknown', delta: null, description: '서버 점수 확인 필요' }
        : { source: 'server', delta: row.scoreDelta, description: '서버 출결 점수' },
    isEditable: row.status !== 'EXCUSED_ABSENCE',
  };
}

export const sessionAttendanceQueryOptions = (generationId: number, sessionId: string) => {
  const path = { generationId, sessionId: Number(sessionId) };
  const generated = list8InfiniteOptions({ path, query: { size: '50' } });
  return {
    ...generated,
    // 생성 타입에는 skipToken도 포함되지만 Suspense는 함수 queryFn만 허용합니다.
    queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
    retry: false,
    initialPageParam: { path, query: { size: '50' } },
    getNextPageParam: (lastPage: AdminAttendanceListResponse) => lastPage.nextCursor ?? undefined,
  };
};

function toNumberId(id: string, label: string) {
  const value = Number(id);
  if (!Number.isInteger(value)) {
    throw new Error(`${label}는 숫자 식별자여야 합니다.`);
  }
  return value;
}

type TimedAttendanceEditInput = Extract<AttendanceEditInput, { status: 'late' | 'earlyLeave' }>;

type AttendanceOverrideStatus = OverrideAttendanceRequest['statuses'][number];

function toLateOverrideStatus(
  input: Extract<TimedAttendanceEditInput, { status: 'late' | 'earlyLeave' }>,
): AttendanceOverrideStatus {
  if (input.penaltyCategory === 'unauthorized') {
    return input.durationBand === 'withinThreeHours'
      ? 'UNEXCUSED_LATE_THREE_HOUR'
      : 'UNEXCUSED_LATE_ONE_HOUR';
  }
  return input.durationBand === 'withinThreeHours' ? 'LATE_THREE_HOUR' : 'LATE_ONE_HOUR';
}

function toEarlyLeaveOverrideStatus(
  input: Extract<TimedAttendanceEditInput, { status: 'late' | 'earlyLeave' }>,
): AttendanceOverrideStatus {
  if (input.penaltyCategory === 'unauthorized') {
    return input.durationBand === 'withinThreeHours'
      ? 'UNEXCUSED_EARLY_LEAVE_THREE_HOUR'
      : 'UNEXCUSED_EARLY_LEAVE_ONE_HOUR';
  }
  return input.durationBand === 'withinThreeHours'
    ? 'EARLY_LEAVE_THREE_HOUR'
    : 'EARLY_LEAVE_ONE_HOUR';
}

function toAttendanceOverrideStatus(input: AttendanceEditInput): AttendanceOverrideStatus | null {
  switch (input.status) {
    case 'late':
      return toLateOverrideStatus(input);
    case 'earlyLeave':
      return toEarlyLeaveOverrideStatus(input);
    case 'absent':
      return input.penaltyCategory === 'unauthorized' ? 'UNEXCUSED_ABSENT' : 'ABSENT';
    case 'present':
      return 'PRESENT';
    case 'undecided':
      return null;
    default:
      return null;
  }
}

export function toAttendanceOverrideRequest(
  input: AttendanceMutationInput,
): OverrideAttendanceRequest {
  const inputs = Array.isArray(input) ? input : [input];
  const [firstInput] = inputs;
  if (firstInput === undefined) {
    return { statuses: [], reason: null };
  }

  return {
    statuses: inputs.flatMap((edit) => {
      const status = toAttendanceOverrideStatus(edit);
      return status === null ? [] : [status];
    }),
    reason: firstInput.reason,
  };
}

function toMockAttendanceSelection(input: AttendanceEditInput): MockAttendanceSelection {
  return {
    status: input.status,
    penaltyCategory: input.penaltyCategory,
    durationBand: input.durationBand,
    reason: input.reason,
  };
}

function toAttendanceOverridePath(
  generationId: number,
  sessionId: string,
  input: AttendanceEditInput,
) {
  return {
    generationId,
    sessionId: toNumberId(sessionId, '세션 ID'),
    membershipId: toNumberId(input.membershipId, '회원 ID'),
  };
}

export const attendanceOverrideMutationOptions = (generationId: number, sessionId: string) =>
  mutationOptions({
    mutationFn: async (input: AttendanceMutationInput) => {
      const inputs = Array.isArray(input) ? input : [input];
      const [primaryInput] = inputs;
      if (primaryInput === undefined) {
        return;
      }

      if (import.meta.env.VITE_API_MOCKING === 'true') {
        const body: OverrideAttendanceRequest & {
          mockSelections: MockAttendanceSelection[];
        } = {
          ...toAttendanceOverrideRequest(input),
          mockSelections: inputs.map(toMockAttendanceSelection),
        };
        await override({
          path: toAttendanceOverridePath(generationId, sessionId, primaryInput),
          body,
          throwOnError: true,
        });
        return;
      }

      await override({
        path: toAttendanceOverridePath(generationId, sessionId, primaryInput),
        body: toAttendanceOverrideRequest(input),
        throwOnError: true,
      });
    },
  });

export const attendanceBadgeMutationOptions = (generationId: number, sessionId: string) =>
  mutationOptions({
    mutationFn: async (input: BadgeEditInput) => {
      await badge({
        path: {
          generationId,
          sessionId: toNumberId(sessionId, '세션 ID'),
          membershipId: toNumberId(input.membershipId, '회원 ID'),
        },
        body: { enabled: input.verified },
        throwOnError: true,
      });
    },
  });

export const attendanceCloseMutationOptions = (generationId: number, sessionId: string) =>
  mutationOptions({
    mutationFn: async () => {
      await close({
        path: { generationId, sessionId: toNumberId(sessionId, '세션 ID') },
        throwOnError: true,
      });
    },
  });

export const attendanceCloseCancelMutationOptions = (generationId: number, sessionId: string) =>
  mutationOptions({
    mutationFn: async () => {
      await cancel1({
        path: { generationId, sessionId: toNumberId(sessionId, '세션 ID') },
        throwOnError: true,
      });
    },
  });

export const attendanceCodeIssueMutationOptions = (generationId: number, sessionId: string) =>
  mutationOptions({
    mutationFn: async () => {
      const response = await start({
        path: { generationId, sessionId: toNumberId(sessionId, '세션 ID') },
        throwOnError: true,
      });
      return toAttendanceCodeViewModel(response.data);
    },
  });

export const attendanceCodeReissueMutationOptions = (generationId: number, sessionId: string) =>
  mutationOptions({
    mutationFn: async () => {
      const response = await reissue({
        path: { generationId, sessionId: toNumberId(sessionId, '세션 ID') },
        throwOnError: true,
      });
      return toAttendanceCodeViewModel(response.data);
    },
  });

export const teamReviewDecisionMutationOptions = (generationId: number, sessionId: string) =>
  mutationOptions({
    mutationFn: async (input: TeamDecisionInput) => {
      await decide({
        path: {
          generationId,
          sessionId: toNumberId(sessionId, '세션 ID'),
          photoId: toNumberId(input.photoId, '사진 ID'),
        },
        body: {
          decision: input.decision === 'approve' ? 'APPROVED' : 'REJECTED',
          reason: input.reason,
        },
        throwOnError: true,
      });
    },
  });

export function useSessionAttendanceQuery(generationId: number, sessionId: string) {
  const query = useSuspenseInfiniteQuery(sessionAttendanceQueryOptions(generationId, sessionId));
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = query;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return {
    ...query,
    members: data.pages.flatMap((page) => page.items.map(toMemberViewModel)),
  };
}

/** 화면의 다른 API 실패가 출석 명단 조회를 막지 않도록 non-suspense query로 제공합니다. */
export function useSessionAttendanceQueryState(generationId: number, sessionId: string) {
  const query = useInfiniteQuery(sessionAttendanceQueryOptions(generationId, sessionId));
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = query;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return {
    ...query,
    members: data?.pages.flatMap((page) => page.items.map(toMemberViewModel)) ?? [],
  };
}

function toAttendanceCodeViewModel(response: AttendanceCodeResponse): AttendanceCodeViewModel {
  if (response.status === 'NOT_ISSUED' || response.code === null) {
    return { state: 'notIssued', code: null, expiresAt: null };
  }
  return { state: 'active', code: String(response.code), expiresAt: null };
}

export const attendanceCodeApiQueryOptions = (generationId: number, sessionId: string) => {
  const path = { generationId, sessionId: Number(sessionId) };
  return queryOptions({
    queryKey: [
      'admin',
      'generations',
      String(generationId),
      'sessions',
      sessionId,
      'attendance-code',
    ],
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const response = await get({ path, signal, throwOnError: true });
        return toAttendanceCodeViewModel(response.data);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return { state: 'notIssued' as const, code: null, expiresAt: null };
        }
        throw error;
      }
    },
  });
};

export function useAttendanceCodeQueryState(generationId: number, sessionId: string) {
  return useQuery(attendanceCodeApiQueryOptions(generationId, sessionId));
}

function toTeamMemberViewModel(teamId: number, membershipId: number, name: string | null) {
  return {
    membershipId: String(membershipId),
    name: name ?? '회원 정보 없음',
    part: null,
    teamId: String(teamId),
    attendance: attendanceResultSchema.parse({
      status: 'unsupported',
      checkedInAt: null,
      earlyLeaveAt: null,
      reason: null,
      explicitlyOverridden: false,
      penaltyCategory: 'unknown',
      durationBand: null,
    }),
    latestReport: null,
    selectedStatuses: [],
    effectiveStatus: null,
    correctedAt: null,
    latestReportTypes: [],
    latestReportSubmittedAt: null,
    badge: { verified: false, verifiedAt: null },
    score: { source: 'unknown' as const, delta: null, description: '점수 확인 필요' },
    isEditable: false,
  } satisfies AttendanceMemberViewModel;
}

function toTeamReviewViewModel(photo: TeamPhotoWithUrl): TeamReviewViewModel {
  const status = photo.status.toUpperCase();
  let reviewState: TeamReviewViewModel['reviewState'];
  if (status === 'PENDING' || status === 'SUBMITTED') {
    reviewState = 'pending';
  } else if (status === 'APPROVED') {
    reviewState = 'approved';
  } else if (status === 'REJECTED') {
    reviewState = 'rejected';
  } else {
    reviewState = 'unknown';
  }
  const members = photo.members.map((member) =>
    toTeamMemberViewModel(photo.teamId, member.membershipId, member.userName),
  );
  const selectedMembershipIds = photo.members
    .filter((member) => member.selected)
    .map((member) => String(member.membershipId));
  const teamPhoto = photo.readUrl
    ? {
        access: 'available' as const,
        photoId: String(photo.photoId),
        uploaderName: photo.uploaderName,
        submittedAt: photo.submittedAt,
        selectedMembershipIds,
        readUrl: photo.readUrl,
      }
    : {
        access: 'unavailable' as const,
        photoId: String(photo.photoId),
        uploaderName: photo.uploaderName,
        submittedAt: photo.submittedAt,
        selectedMembershipIds,
        readUrl: null,
      };
  return {
    teamId: String(photo.teamId),
    teamName: photo.teamName,
    members,
    reviewState,
    photo: teamPhoto,
    decisionDraft: null,
  };
}

export const teamReviewsApiQueryOptions = (generationId: number, sessionId: string) => {
  const path = { generationId, sessionId: Number(sessionId) };
  return queryOptions({
    queryKey: ['admin', 'generations', String(generationId), 'sessions', sessionId, 'team-reviews'],
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await list7({ path, signal, throwOnError: true });
      return response.data.items.map(toTeamReviewViewModel);
    },
  });
};

export const attendanceHistoryQueryOptions = (sessionId: string, membershipId: string) =>
  queryOptions({
    queryKey: ['admin', 'sessions', sessionId, 'attendance-history', membershipId],
    queryFn: () => getAttendanceHistory(sessionId, membershipId),
    retry: false,
  });

export const teamReviewsQueryOptions = (sessionId: string) =>
  queryOptions({
    queryKey: ['admin', 'sessions', sessionId, 'team-reviews'],
    queryFn: () => getTeamReviews(sessionId),
    retry: false,
  });

export const attendanceCodeQueryOptions = (sessionId: string) =>
  queryOptions({
    queryKey: ['admin', 'sessions', sessionId, 'attendance-code'],
    queryFn: () => getAttendanceCode(sessionId),
    retry: false,
  });

export function useSessionsQuery(generationId: number) {
  return useSuspenseQuery(sessionsQueryOptions(generationId));
}

export function useSessionsQueryState(generationId: number) {
  return useQuery(sessionsQueryOptions(generationId));
}

export function useMemberScoresQuery(generationId: number) {
  return useSuspenseQuery(memberScoresQueryOptions(generationId));
}

/** 생성 결과가 목록과 개수에 반영될 때까지 저장 완료를 기다립니다. */
export function useCreateSessionMutation() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createSession,
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'generations'] }),
  });
}

/** 수정 후에도 현재 필터를 유지하며 목록·정렬·개수를 다시 조회합니다. */
export function useUpdateSessionMutation() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CreateSessionInput }) =>
      updateSession(id, input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'generations'] }),
  });
}
