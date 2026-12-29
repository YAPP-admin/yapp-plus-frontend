import type {
  AdminGatheringCertificationRepresentativePostResponse,
  AdminGatheringCertificationResponse,
  AdminGatheringRowResponse,
  AdminGenerationDetailResponse,
  AdminGenerationListResponse,
  AdminMemberDetailResponse,
  AdminMemberListResponse,
  AdminMemberTeamOptionResponse,
  AdminAfterpartyResponse,
  AfterpartyGroupResponse,
  AfterpartyRecipientResponse,
  AdminPostDetailResponse,
  AdminPostListResponse,
  AdminPostRecipientListResponse,
  CurrentWeekSessionResponse,
  NotificationHistoryPageResponse,
  TeamMemberCandidateResponse,
  TeamResponse,
  SessionListResponse,
  StaffLoginResponse,
} from '../generated/types.gen';

// 실제 인증 정보나 회원 데이터가 아닌 개발 전용 합성 데이터입니다.
export const staffLogin = {
  staff: { id: 1, displayName: '개발 운영진' },
  accessToken: 'mock-staff-access-token',
} satisfies StaffLoginResponse;

export const adminGenerations = {
  generations: [
    { generationId: 33, generationNumber: 33, generationName: '33기' },
    { generationId: 32, generationNumber: 32, generationName: '32기' },
  ],
} satisfies AdminGenerationListResponse;

export const adminGenerationDetails = [
  {
    generationId: 33,
    generationNumber: 33,
    generationName: '33기',
    activityStartDate: '2026-11-01',
    activityEndDate: '2027-02-28',
    current: true,
  },
  {
    generationId: 32,
    generationNumber: 32,
    generationName: '32기',
    activityStartDate: '2026-05-01',
    activityEndDate: '2026-08-31',
    current: false,
  },
] satisfies AdminGenerationDetailResponse[];

const gatheringDetails = {
  capacity: null,
  participationTarget: null,
  currentWeekStatus: null,
  openingGenerationId: 33,
  description: null,
  openChatUrl: null,
  thumbnailReference: null,
  thumbnailUrl: null,
};

export const adminGatherings = [
  {
    ...gatheringDetails,
    id: 1,
    title: 'iOS 아키텍처 소모임',
    leaderName: '개발 모임장',
    participantCount: 6,
    status: 'ACTIVE',
    currentWeekStatus: 'IN_PROGRESS',
    createdAt: '2026-11-20T03:00:00Z',
    recruitmentClosesAt: '2026-11-29T15:00:00Z',
    startDate: '2026-11-30',
    endDate: '2027-02-20',
  },
  {
    ...gatheringDetails,
    id: 2,
    title: '주말 알고리즘 스터디',
    leaderName: null,
    participantCount: 4,
    status: 'SCHEDULED',
    createdAt: '2026-12-20T03:00:00Z',
    recruitmentClosesAt: '2026-12-31T15:00:00Z',
    startDate: '2027-01-01',
    endDate: '2027-02-20',
  },
  {
    ...gatheringDetails,
    id: 3,
    title: '디자인 시스템 읽기 모임',
    leaderName: '개발 회원 A',
    participantCount: 5,
    status: 'ENDED',
    createdAt: '2026-08-20T03:00:00Z',
    recruitmentClosesAt: '2026-08-31T15:00:00Z',
    startDate: '2026-09-01',
    endDate: '2026-11-30',
  },
] satisfies AdminGatheringRowResponse[];

export const adminGatheringCertification = {
  gatheringId: 1,
  title: 'iOS 아키텍처 소모임',
  activityStartedAt: '2026-11-29T15:00:00Z',
  activityEndsAt: '2027-02-20T15:00:00Z',
  leaderName: '개발 모임장',
  participantCount: 6,
  completedWeekCount: 2,
  countedWeekCount: 3,
  currentWeekStatus: 'IN_PROGRESS',
  participationTarget: {
    generations: [
      { generationId: 33, generationNumber: 33 },
      { generationId: 32, generationNumber: 32 },
    ],
    memberCategories: ['PLAYER', 'ACTIVE_STAFF'],
  },
  weeks: [
    {
      week: 4,
      startsAt: '2026-12-20T15:00:00Z',
      endsAt: '2026-12-27T15:00:00Z',
      status: 'IN_PROGRESS',
      post: null,
    },
    {
      week: 3,
      startsAt: '2026-12-13T15:00:00Z',
      endsAt: '2026-12-20T15:00:00Z',
      status: 'COMPLETED',
      post: { id: 302, authorName: '개발 회원 A', createdAt: '2026-12-19T13:10:00Z' },
    },
    {
      week: 2,
      startsAt: '2026-12-06T15:00:00Z',
      endsAt: '2026-12-13T15:00:00Z',
      status: 'COMPLETED',
      post: { id: 301, authorName: null, createdAt: '2026-12-13T12:02:00Z' },
    },
    {
      week: 1,
      startsAt: '2026-11-29T15:00:00Z',
      endsAt: '2026-12-06T15:00:00Z',
      status: 'NOT_CERTIFIED',
      post: null,
    },
  ],
} satisfies AdminGatheringCertificationResponse;

const mockPhoto = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="${color}"/></svg>`)}`;

/** 글이 있는 모든 주차에 같은 본문·사진·댓글을 사용합니다. */
export const adminGatheringPostContent = {
  body: '이번 주는 의존성 규칙을 읽고 정리했어요.\n다음 주에는 예제를 함께 만들어요.',
  photoUrls: [mockPhoto('#8fb3a5'), mockPhoto('#a5a8c9')],
  likeCount: 4,
  commentCount: 2,
  comments: [
    { id: 2, authorName: '개발 모임장', body: '좋네요! 다음 주에 같이 얘기해요.' },
    { id: 1, authorName: null, body: '저도 읽어볼게요.' },
  ],
} satisfies Omit<
  AdminGatheringCertificationRepresentativePostResponse,
  'id' | 'authorName' | 'createdAt'
>;

export const adminAfterparties = [
  {
    hyperlink: null,
    afterpartyId: 9001,
    generationId: 33,
    generationNumber: 33,
    title: '33기 겨울 뒤풀이',
    content: '한 해를 마무리하며 함께 식사해요.',
    startsAt: '2026-12-12T09:00:00Z',
    startsAtDisplay: '2026.12.12 (토) 18:00',
    deadline: '2026-12-10T14:59:00Z',
    deadlineDisplay: '2026.12.10 (목) 23:59',
    invitationRoles: ['PLAYER', 'STAFF'],
    state: 'OPEN',
    counts: {
      totalCount: 3,
      respondedCount: 2,
      attendingCount: 2,
      notAttendingCount: 0,
      unansweredCount: 1,
    },
  },
  {
    hyperlink: null,
    afterpartyId: 9002,
    generationId: 33,
    generationNumber: 33,
    title: '33기 가을 뒤풀이',
    content: '가을 뒤풀이 응답 결과입니다.',
    startsAt: '2026-10-31T09:00:00Z',
    startsAtDisplay: '2026.10.31 (토) 18:00',
    deadline: '2026-10-29T14:59:00Z',
    deadlineDisplay: '2026.10.29 (목) 23:59',
    invitationRoles: ['PLAYER', 'STAFF'],
    state: 'ENDED',
    counts: {
      totalCount: 3,
      respondedCount: 3,
      attendingCount: 2,
      notAttendingCount: 1,
      unansweredCount: 0,
    },
  },
] satisfies AdminAfterpartyResponse[];

export const adminAfterpartyGroups: Record<number, AfterpartyGroupResponse[]> = {
  9001: [
    {
      groupId: 'TEAM:201',
      kind: 'TEAM',
      teamId: 201,
      name: 'Orbit',
      counts: {
        totalCount: 2,
        respondedCount: 1,
        attendingCount: 1,
        notAttendingCount: 0,
        unansweredCount: 1,
      },
    },
    {
      groupId: 'STAFF',
      kind: 'STAFF',
      teamId: null,
      name: '운영진',
      counts: {
        totalCount: 1,
        respondedCount: 1,
        attendingCount: 1,
        notAttendingCount: 0,
        unansweredCount: 0,
      },
    },
  ],
  9002: [
    {
      groupId: 'TEAM:201',
      kind: 'TEAM',
      teamId: 201,
      name: 'Orbit',
      counts: {
        totalCount: 2,
        respondedCount: 2,
        attendingCount: 1,
        notAttendingCount: 1,
        unansweredCount: 0,
      },
    },
    {
      groupId: 'STAFF',
      kind: 'STAFF',
      teamId: null,
      name: '운영진',
      counts: {
        totalCount: 1,
        respondedCount: 1,
        attendingCount: 1,
        notAttendingCount: 0,
        unansweredCount: 0,
      },
    },
  ],
};

export const adminAfterpartyRecipients: Record<number, AfterpartyRecipientResponse[]> = {
  9001: [
    {
      recipientId: 9101,
      userId: 101,
      membershipId: 1001,
      name: '개발 회원 A',
      teamId: 201,
      teamName: 'Orbit',
      position: 'WEB',
      response: 'ATTENDING',
      respondedAt: '2026-11-20T01:00:00Z',
      respondedAtDisplay: '2026.11.20 10:00',
    },
    {
      recipientId: 9102,
      userId: 102,
      membershipId: 1002,
      name: '개발 회원 B',
      teamId: 201,
      teamName: 'Orbit',
      position: 'DESIGN',
      response: 'UNANSWERED',
      respondedAt: null,
      respondedAtDisplay: null,
    },
    {
      recipientId: 9103,
      userId: 103,
      membershipId: 1003,
      name: '개발 운영진',
      teamId: null,
      teamName: null,
      position: 'PM',
      response: 'ATTENDING',
      respondedAt: '2026-11-21T03:00:00Z',
      respondedAtDisplay: '2026.11.21 12:00',
    },
  ],
  9002: [
    {
      recipientId: 9201,
      userId: 101,
      membershipId: 1001,
      name: '개발 회원 A',
      teamId: 201,
      teamName: 'Orbit',
      position: 'WEB',
      response: 'ATTENDING',
      respondedAt: '2026-10-25T01:00:00Z',
      respondedAtDisplay: '2026.10.25 10:00',
    },
    {
      recipientId: 9202,
      userId: 102,
      membershipId: 1002,
      name: '개발 회원 B',
      teamId: 201,
      teamName: 'Orbit',
      position: 'DESIGN',
      response: 'NOT_ATTENDING',
      respondedAt: '2026-10-25T02:00:00Z',
      respondedAtDisplay: '2026.10.25 11:00',
    },
    {
      recipientId: 9203,
      userId: 103,
      membershipId: 1003,
      name: '개발 운영진',
      teamId: null,
      teamName: null,
      position: 'PM',
      response: 'ATTENDING',
      respondedAt: '2026-10-25T03:00:00Z',
      respondedAtDisplay: '2026.10.25 12:00',
    },
  ],
};

export const adminMembers = {
  items: [
    {
      memberId: 101,
      membershipId: 1001,
      name: '개발 회원 A',
      position: 'WEB',
      status: 'PLAYER',
      previousActivities: [{ generationNumber: 32, status: 'PLAYER', position: 'WEB' }],
      attendanceScore: 92,
      signedUpDate: '2026-09-01T00:00:00Z',
      teamName: 'Orbit',
    },
    {
      memberId: 102,
      membershipId: 1002,
      name: '개발 회원 B',
      position: 'DESIGN',
      status: 'PLAYER',
      previousActivities: [],
      attendanceScore: null,
      signedUpDate: '2026-09-02T00:00:00Z',
      teamName: null,
    },
    {
      memberId: 103,
      membershipId: 1003,
      name: '개발 회원 C',
      position: 'ANDROID',
      status: 'DEFERRED',
      previousActivities: [{ generationNumber: 31, status: 'COMPLETED_MEMBER', position: 'IOS' }],
      attendanceScore: 80,
      signedUpDate: '2026-09-03T00:00:00Z',
      teamName: 'Nova',
    },
  ],
  nextCursor: null,
} satisfies AdminMemberListResponse;

export const adminMemberTeams = [
  { teamId: 201, name: 'Orbit', playerMemberCount: 1 },
  { teamId: 202, name: 'Nova', playerMemberCount: 1 },
] satisfies AdminMemberTeamOptionResponse[];

const firstAdminMember = adminMembers.items[0];
if (firstAdminMember === undefined) {
  throw new Error('관리자 회원 모의 응답이 비어 있습니다.');
}

export const adminMemberDetail = {
  ...firstAdminMember,
  generationId: 33,
  phoneNumber: '010-1234-5678',
  revision: 1,
  changes: [
    {
      field: 'position',
      before: 'DESIGN',
      after: 'WEB',
      changedByStaffId: 7,
      changedAt: '2026-09-05T09:00:00Z',
    },
    {
      field: 'status',
      before: 'DEFERRED',
      after: 'PLAYER',
      changedByStaffId: 7,
      changedAt: '2026-09-06T09:30:00Z',
    },
  ],
} satisfies AdminMemberDetailResponse;

const teamDefinitions = [
  { teamId: 201, name: 'Orbit', serviceName: 'YAPP Orbit', membershipIds: [1, 2, 3, 4, 5, 6] },
  { teamId: 202, name: 'Pocket', serviceName: 'Pocket', membershipIds: [7, 8, 9, 10, 11, 12] },
  { teamId: 203, name: 'Mosaic', serviceName: 'Mosaic', membershipIds: [13, 14, 15, 16, 17, 18] },
  { teamId: 204, name: 'Nori', serviceName: 'Nori', membershipIds: [19, 20, 21, 22, 23, 29] },
  { teamId: 205, name: 'Loop', serviceName: 'Loop', membershipIds: [24, 25, 26, 27, 28, 33] },
  { teamId: 206, name: 'Canvas', serviceName: 'Canvas', membershipIds: [30, 31, 32, 34, 41, 42] },
  { teamId: 207, name: 'Beacon', serviceName: 'Beacon', membershipIds: [35, 36, 37, 38, 39] },
  {
    teamId: 208,
    name: '혼자서 준비하는 아주 긴 이름의 팀',
    serviceName: null,
    membershipIds: [40],
  },
  // PM·Design 없이 AI Native로만 구성된 팀 사례다.
  { teamId: 209, name: 'Synapse', serviceName: 'Synapse', membershipIds: [53, 54, 55] },
] as const;

const candidateNames = [
  '김민서',
  '이서윤',
  '박지훈',
  '최하늘',
  '정도윤',
  '한유진',
  '김도현',
  '장하은',
  '오세훈',
  '윤서아',
  '강민재',
  '황지민',
  '전유나',
  '배수빈',
  '임건우',
  '송지호',
  '문지아',
  '조은채',
  '정다은',
  '이주원',
  '김태윤',
  '박서연',
  '이현우',
  '김가람',
  '서유진',
  '김태윤',
  '신예은',
  '노준혁',
  '강예린',
  '권예린',
  '조현우',
  '남도윤',
  '이채원',
  '윤지호',
  '한서준',
  '김나연',
  '배준서',
  '최준영',
  '황도경',
  '김하늘아주긴이름을가진회원입니다',
  '고은우',
  '류다빈',
  '이도윤',
  '차유림',
  '정하림',
  '서준호',
  '김서현',
  '문예린',
  '유건우',
  '박다온',
  '오유진',
  '신도현',
  '한지안',
  '오태경',
  '임소율',
] as const;

/** AI Native로만 구성된 팀의 회원 활동 식별자다. */
const aiNativeMembershipIds = new Set<number>([53, 54, 55]);

const candidatePositions = ['PM', 'DESIGN', 'ANDROID', 'WEB', 'SERVER', 'IOS'] as const;

const teamIdByMembershipId = new Map<number, number>(
  teamDefinitions.flatMap((team) =>
    team.membershipIds.map((membershipId) => [membershipId, team.teamId]),
  ),
);

export const adminTeamMemberCandidates = candidateNames.map((name, index) => {
  const membershipId = index + 1;
  const teamId = teamIdByMembershipId.get(membershipId) ?? null;
  const position = aiNativeMembershipIds.has(membershipId)
    ? 'AI_NATIVE'
    : (candidatePositions[index % candidatePositions.length] ?? 'WEB');
  const team = teamDefinitions.find((candidate) => candidate.teamId === teamId);
  return {
    membershipId,
    name,
    position,
    assigned: teamId !== null,
    currentTeam: team === undefined || teamId === null ? null : { teamId, name: team.name },
    userId: 1000 + membershipId,
    memberCategory: 'PLAYER',
  } satisfies TeamMemberCandidateResponse;
});

export const adminTeams = teamDefinitions.map((team) => ({
  teamId: team.teamId,
  name: team.name,
  serviceName: team.serviceName,
  totalMemberCount: team.membershipIds.length,
  version: 1,
  members: team.membershipIds.flatMap((membershipId) => {
    const candidate = adminTeamMemberCandidates[membershipId - 1];
    return candidate === undefined
      ? []
      : [{ membershipId, name: candidate.name, position: candidate.position }];
  }),
})) satisfies TeamResponse[];

export const sessions = {
  totalCount: 2,
  allCount: 2,
  regularCount: 1,
  teamCount: 1,
  sessions: [
    {
      roadAddress: '서울특별시 중구 세종대로 110',
      latitude: 37.5665,
      longitude: 126.978,
      detailAddress: '개발용 교육장',
      sessionId: 101,
      name: '정규 세션',
      location: '개발용 교육장',
      date: '2026-10-31',
      startDate: '2026-10-31',
      endDate: '2026-10-31',
      startTime: '14:00:00',
      endTime: '18:00:00',
      type: 'REGULAR',
      attendancePhase: 'OPEN',
      attendanceClosedAt: null,
      attendanceSummary: {
        status: 'STARTED',
        totalCount: 3,
        presentCount: 1,
        absentCount: 1,
        undecidedCount: 1,
        lateCount: 0,
        reportCount: 0,
      },
    },
    {
      roadAddress: null,
      latitude: null,
      longitude: null,
      detailAddress: null,
      sessionId: 102,
      name: '팀 세션',
      location: null,
      date: '2026-11-07',
      startDate: '2026-11-07',
      endDate: '2026-11-07',
      startTime: '14:00:00',
      endTime: '18:00:00',
      type: 'TEAM',
      attendancePhase: 'OPEN',
      attendanceClosedAt: null,
      attendanceSummary: {
        status: 'NOT_STARTED',
        totalCount: 3,
        presentCount: 0,
        absentCount: 0,
        undecidedCount: 3,
        lateCount: 0,
        reportCount: 0,
      },
    },
  ],
} satisfies SessionListResponse;

export const currentWeek = {
  weekStartDate: '2026-10-25',
  weekEndDate: '2026-10-31',
  session: {
    roadAddress: null,
    latitude: null,
    longitude: null,
    detailAddress: null,
    sessionId: 101,
    name: '정규 세션',
    date: '2026-10-31',
    endDate: '2026-10-31',
    startTime: '14:00:00',
    endTime: '18:00:00',
    type: 'REGULAR',
    location: '개발용 교육장',
    attendanceDisplayStatus: null,
    attendanceStatus: 'AVAILABLE',
    canSubmitTeamPhoto: false,
  },
} satisfies CurrentWeekSessionResponse;

export const postRecipients = {
  asOf: '2026-10-26T02:00:00Z',
  recipientCount: 2,
  readCount: 1,
  items: [
    {
      userId: 11,
      name: '개발 회원 A',
      generationNumber: 30,
      position: 'WEB',
      read: true,
      readAt: '2026-10-26T01:00:00Z',
    },
    {
      userId: 12,
      name: '개발 회원 B',
      generationNumber: null,
      position: null,
      read: false,
      readAt: null,
    },
  ],
  nextCursor: null,
} satisfies AdminPostRecipientListResponse;

export const adminPosts = {
  totalPostCount: 3,
  nextCursor: null,
  items: [
    {
      postId: 101,
      title: '세션 안내',
      publishedAt: '2026-10-20T00:00:00Z',
      type: 'SESSION',
      audience: { type: 'GROUP', target: 'ALL_USERS', positions: [] },
      recipientCount: 4,
      readCount: 1,
      deadlineDate: null,
      daysUntilDeadline: null,
    },
    {
      postId: 102,
      title: '제출 안내',
      publishedAt: '2026-10-21T00:00:00Z',
      type: 'ASSIGNMENT',
      audience: { type: 'GROUP', target: 'PLAYER', positions: [] },
      recipientCount: 4,
      readCount: 2,
      deadlineDate: '2026-11-01',
      daysUntilDeadline: 7,
    },
    {
      postId: 103,
      title: '운영 안내',
      publishedAt: '2026-10-22T00:00:00Z',
      type: 'OPERATION',
      audience: { type: 'GROUP', target: 'COMPLETED_MEMBER', positions: [] },
      recipientCount: 2,
      readCount: 0,
      deadlineDate: null,
      daysUntilDeadline: null,
    },
  ],
} satisfies AdminPostListResponse;

export const adminPostDetails: Record<number, AdminPostDetailResponse> = {
  101: {
    postId: 101,
    title: '세션 안내',
    contentMarkdown: '이번 세션 안내입니다.',
    type: 'SESSION',
    audience: { type: 'GROUP', target: 'ALL_USERS', positions: [] },
    createdAt: '2026-10-20T00:00:00Z',
    publishedAt: '2026-10-20T00:00:00Z',
    updatedAt: '2026-10-20T00:00:00Z',
    recipientCount: 2,
    readCount: 1,
    assignment: null,
    images: [],
  },
  102: {
    postId: 102,
    title: '제출 안내',
    contentMarkdown: '제출 방법을 안내합니다.',
    type: 'ASSIGNMENT',
    audience: { type: 'GROUP', target: 'PLAYER', positions: [] },
    createdAt: '2026-10-21T00:00:00Z',
    publishedAt: '2026-10-21T00:00:00Z',
    updatedAt: '2026-10-21T00:00:00Z',
    recipientCount: 2,
    readCount: 1,
    assignment: {
      deadlineDate: '2026-11-01',
      daysUntilDeadline: 7,
      submissionUrl: 'https://example.com/submit',
      submissionLinkText: '제출 방법',
    },
    images: [],
  },
  103: {
    postId: 103,
    title: '운영 안내',
    contentMarkdown: '운영 관련 안내입니다.',
    type: 'OPERATION',
    audience: { type: 'GROUP', target: 'COMPLETED_MEMBER', positions: [] },
    createdAt: '2026-10-22T00:00:00Z',
    publishedAt: '2026-10-22T00:00:00Z',
    updatedAt: '2026-10-22T00:00:00Z',
    recipientCount: 2,
    readCount: 0,
    assignment: null,
    images: [],
  },
};

export const adminNotifications = {
  items: [
    {
      id: 1001,
      content: '3차 세미나가 내일 오후 2시에 시작돼요. 장소를 다시 확인해 주세요.',
      targetRole: 'PLAYER',
      position: 'ALL',
      status: 'SCHEDULED',
      referenceAt: '2026-11-26T05:00:00Z',
    },
    {
      id: 1002,
      content: '팀 매칭 결과가 업데이트됐어요. 내 팀을 확인해 주세요.',
      targetRole: 'PLAYER',
      position: 'PM',
      status: 'COMPLETED',
      referenceAt: '2026-11-24T10:05:00Z',
    },
    {
      id: 1003,
      content: '이번 주 세션 출석 안내를 확인해 주세요.',
      targetRole: 'PLAYER',
      position: 'ALL',
      status: 'COMPLETED',
      referenceAt: '2026-11-22T04:55:00Z',
    },
    {
      id: 1004,
      content: '29기 만족도 조사에 참여해 주세요.',
      targetRole: 'ALL_USERS',
      position: 'ALL',
      status: 'COMPLETED',
      referenceAt: '2026-11-20T01:00:00Z',
    },
    {
      id: 1005,
      content: '제출 마감까지 하루 남았어요. 아직 제출하지 않았다면 확인해 주세요.',
      targetRole: 'PLAYER',
      position: 'ALL',
      status: 'COMPLETED',
      referenceAt: '2026-11-18T09:30:00Z',
    },
    {
      id: 1006,
      content: 'YAPP 활동을 시작한 여러분을 환영해요.',
      targetRole: 'PLAYER',
      position: 'ALL',
      status: 'FAILED',
      referenceAt: '2026-11-10T03:00:00Z',
    },
  ],
  nextCursor: null,
} satisfies NotificationHistoryPageResponse;

export const emptyAdminNotifications = {
  items: [],
  nextCursor: null,
} satisfies NotificationHistoryPageResponse;

export const emptySessions = {
  totalCount: 0,
  allCount: 0,
  regularCount: 0,
  teamCount: 0,
  sessions: [],
} satisfies SessionListResponse;
export const emptyWeek = { ...currentWeek, session: null } satisfies CurrentWeekSessionResponse;
export const emptyRecipients = {
  ...postRecipients,
  recipientCount: 0,
  readCount: 0,
  items: [],
} satisfies AdminPostRecipientListResponse;
