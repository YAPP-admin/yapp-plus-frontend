/** 개발 브라우저에서 회식 조회·응답 저장을 검수합니다. 실제 서버 데이터는 변경하지 않습니다. */
import { fakeSettlementCandidateResponse } from '@yapp-plus/api/generated/faker';
import { zAfterpartyVoteRequest, type AppAfterpartyDetailResponse } from '@yapp-plus/api/generated';
import { createMswHandlers } from '@yapp-plus/api/generated/msw';
import { HttpResponse } from 'msw';

/** 개발 화면과 테스트가 같은 기수 목록을 사용합니다. */
export const createSettlementGenerationsFixture = () => ({
  generations: [
    { generationId: 12, generationNumber: 29, generationName: '29기' },
    { generationId: 501, generationNumber: 27, generationName: '27기' },
  ],
});

/** 뒤풀이별 정산 후보를 새 응답으로 만듭니다. */
export const createSettlementCandidatesFixture = (afterpartyId: number) => ({
  afterpartyId,
  settlementId: null,
  nextCursor: null,
  items: ['서야뿌', '정야뿌', '김야뿌', '박야뿌', '최야뿌', '강야뿌'].map((name, index) => ({
    ...fakeSettlementCandidateResponse(),
    recipientId: index === 0 ? null : index + 900,
    userId: index + 2,
    membershipId: index + 2,
    generationIds: index === 0 ? [501, 12] : [12],
    name,
    teamId: index + 1,
    teamName: `${index + 1}팀`,
    position: 'WEB' as const,
    paymentStatus: null,
    statusChangedAt: null,
    isMe: false,
  })),
});

/** 생성 시각을 기준으로 상태를 제공하고 응답은 핸들러 인스턴스가 유지되는 동안만 보존합니다. */
export function createMemberDiningHandlers(baseUrl: string) {
  const now = Date.now();
  const day = 86_400_000;
  const date = (days: number) => new Date(now + days * day).toISOString();
  const dinings: AppAfterpartyDetailResponse[] = (
    [
      {
        afterpartyId: 1,
        title: '세션 뒤풀이',
        state: 'OPEN',
        response: 'UNANSWERED',
        startsAt: date(3),
        deadline: date(2),
      },
      {
        afterpartyId: 2,
        title: '팀 교류 뒤풀이',
        state: 'CLOSED',
        response: 'ATTENDING',
        startsAt: date(1),
        deadline: date(-1),
      },
      {
        afterpartyId: 4,
        title: '33기 OT 뒤풀이',
        state: 'ENDED',
        response: 'ATTENDING',
        startsAt: '2026-03-21T09:30:00Z',
        deadline: '2026-03-20T09:30:00Z',
      },
      {
        afterpartyId: 3,
        title: '지난 세션 뒤풀이',
        state: 'ENDED',
        response: 'NOT_ATTENDING',
        startsAt: date(-3),
        deadline: date(-4),
      },
    ] satisfies Omit<
      AppAfterpartyDetailResponse,
      'attendingCount' | 'settlementOpen' | 'hyperlink'
    >[]
  ).map((item) => ({
    ...item,
    content: '세션 종료 후 함께 식사해요. 자세한 장소는 공지를 확인해 주세요.',
    hyperlink: null,
    settlementOpen: Date.parse(item.deadline) <= now,
    attendingCount: 7,
  })) satisfies AppAfterpartyDetailResponse[];
  const factory = createMswHandlers({ baseUrl });

  return [
    factory.pick.list5(() => HttpResponse.json(createSettlementGenerationsFixture())),

    // 현재 기수 전체를 단일 응답으로 받는 변경 예정 계약을 개발 환경에서 제공합니다.
    factory.pick.participants2(({ params }) =>
      HttpResponse.json(createSettlementCandidatesFixture(Number(params.afterpartyId))),
    ),
    factory.pick.list7(({ request }) => {
      const filter = new URL(request.url).searchParams.get('filter');
      const items = dinings
        .filter((item) => !filter || filter === 'ALL' || item.state === filter)
        .map(({ afterpartyId, title, startsAt, deadline, state, settlementOpen, response }) => ({
          afterpartyId,
          title,
          startsAt,
          deadline,
          state,
          response,
          respondedCount: 9,
          settlementOpen,
        }));

      return HttpResponse.json({ items, nextCursor: null });
    }),
    factory.pick.attendees(({ params }) => {
      const dining = dinings.find((item) => String(item.afterpartyId) === params.afterpartyId);

      if (!dining) {
        return new HttpResponse(null, { status: 404 });
      }

      if (dining.response === 'UNANSWERED') {
        return new HttpResponse(null, { status: 403 });
      }
      const names = ['김야뿌', '이야뿌', '박야뿌', '최야뿌', '정야뿌', '강야뿌', '서야뿌'];
      const positions = ['DESIGN', 'DESIGN', 'PM', 'ANDROID', 'IOS', 'WEB', 'SERVER'] as const;

      return HttpResponse.json({
        afterpartyId: dining.afterpartyId,
        attendingCount: 7,
        nextCursor: null,
        items: names.map((name, index) => ({
          recipientId: index + 100,
          userId: index + (dining.response === 'ATTENDING' ? 1 : 2),
          membershipId: index + 1,
          name,
          teamId: (index % 4) + 1,
          teamName: `${(index % 4) + 1}팀`,
          position: positions[index],
          isMe: dining.response === 'ATTENDING' && index === 0,
        })),
      });
    }),
    factory.pick.detail6(({ params }) => {
      const dining = dinings.find((item) => String(item.afterpartyId) === params.afterpartyId);

      return dining ? HttpResponse.json(dining) : new HttpResponse(null, { status: 404 });
    }),
    factory.pick.respond(async ({ params, request }) => {
      const dining = dinings.find((item) => String(item.afterpartyId) === params.afterpartyId);

      if (!dining) {
        return new HttpResponse(null, { status: 404 });
      }

      if (
        dining.state !== 'OPEN' ||
        !dining.deadline ||
        Date.now() >= Date.parse(dining.deadline)
      ) {
        return HttpResponse.json({ code: 'AFTERPARTY_RESPONSE_CLOSED' }, { status: 409 });
      }
      const parsed = zAfterpartyVoteRequest.safeParse(await request.json());

      if (!parsed.success) {
        return new HttpResponse(null, { status: 400 });
      }
      dining.response = parsed.data.response;

      return HttpResponse.json({
        afterpartyId: dining.afterpartyId,
        response: dining.response,
        respondedAt: new Date().toISOString(),
      });
    }),
  ];
}
