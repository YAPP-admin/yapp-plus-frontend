/** 실제 생성 Query를 MSW에 연결해 목록 cursor·필터와 상세 응답·실패를 확인합니다. */
import { configureAnalyticsCapture, type AnalyticsEvent } from '@/shared/lib/analytics/capture';
import { detail6Options } from '@yapp-plus/api/generated';
import { SnackbarProvider } from '@yapp-plus/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { expectControlEnabled } from '@/shared/testing/expect-control-enabled';
import { useState } from 'react';
import type { CommunityTab } from '@/app/navigation/tab';
import { http, HttpResponse } from 'msw';
import { fakeAppAfterpartyListItemResponse } from '@yapp-plus/api/generated/faker';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { apiBaseUrl, server } from '@/mocks/server';
import { DiningDetailPage } from './dining-detail-page';
import { DiningListPage } from './dining-list-page';

function CommunityPage({ initialTab = 'dining' }: { initialTab?: CommunityTab }) {
  const [selectedTab, setSelectedTab] = useState<CommunityTab>(initialTab);

  return <DiningListPage selectedTab={selectedTab} onTabChange={setSelectedTab} />;
}

const goBack = vi.hoisted(() => vi.fn<() => void>());
vi.mock('@stackflow/react', () => ({ useActivity: () => ({ isActive: true }) }));
vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => (
    <button type="button" onClick={goBack}>
      뒤로가기
    </button>
  ),
}));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({
    children,
    activityParams,
    activityName,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    children: React.ReactNode;
    activityName: string;
    activityParams: { diningId: string; settlementId?: string };
  }) => (
    <a
      {...props}
      href={`${activityName}/${activityParams.diningId}/${activityParams.settlementId ?? ''}`}
    >
      {children}
    </a>
  ),
}));
const item = {
  ...fakeAppAfterpartyListItemResponse(),
  settlementOpen: false,
  hyperlink: null,
  startsAtDisplay: undefined,
  afterpartyId: 42,
  title: '서버 회식',
  startsAt: '2026-12-01T11:00:00Z',
  deadline: '2026-11-30T12:00:00Z',
  respondedCount: 7,
  state: 'OPEN',
};
function mount(page: React.ReactNode) {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const events: AnalyticsEvent[] = [];
  configureAnalyticsCapture(client, (event) => events.push(event));
  const view = render(
    <QueryClientProvider client={client}>
      <SnackbarProvider>{page}</SnackbarProvider>
    </QueryClientProvider>,
  );

  return { ...view, client, events };
}
beforeEach(() => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () =>
      HttpResponse.json({ afterpartyId: 42, attendingCount: 7, items: [], nextCursor: null }),
    ),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  goBack.mockClear();
});

it('서버의 상세 응답과 실제 시각을 표시하며 차수별 응답을 추정하지 않는다', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-01T11:00:00Z'));
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({ ...item, content: '안내', response: 'ATTENDING', attendingCount: 7 }),
    ),
  );
  mount(<DiningDetailPage diningId="42" />);
  expect(await screen.findByRole('heading', { name: '서버 회식' })).toBeVisible();
  expect(screen.getByText('2026.12.01 (화) 20:00')).toBeVisible();
  expect(screen.getByText('참석 7명')).toBeVisible();
  expect(screen.queryByText('1차')).not.toBeInTheDocument();
});

it('갱신된 상세에 응답 상태가 생기면 명단 조회가 한 번 시작된다', async () => {
  let response = 'UNANSWERED';
  const attendees = vi.fn<() => Response>(() =>
    HttpResponse.json({ afterpartyId: 42, attendingCount: 7, items: [], nextCursor: null }),
  );
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({ ...item, content: '안내', response, attendingCount: 7 }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, attendees),
  );
  const { client } = mount(<DiningDetailPage diningId="42" settlements={[]} />);
  const title = await screen.findByRole('heading', { name: '서버 회식' });
  expect(attendees).not.toHaveBeenCalled();

  pullToRefresh(screen.getByRole('heading', { name: '참석 여부' }));
  expect(client.isFetching()).toBe(0);
  response = 'ATTENDING';
  pullToRefresh(title);
  expect(await screen.findByText('아직 참석자가 없어요.')).toBeVisible();
  expect(attendees).toHaveBeenCalledTimes(1);
});

it('조회 실패 시 재시도로 상세 정보를 복구한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () => new HttpResponse(null, { status: 503 })),
  );
  const { events } = mount(<DiningDetailPage diningId="42" />);
  const retry = await screen.findByRole('button', { name: '다시 시도' });
  expect(events).toEqual([]);
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({ ...item, content: '안내', response: 'UNANSWERED', attendingCount: null }),
    ),
  );
  await user.click(retry);
  expect(await screen.findByRole('heading', { name: '서버 회식' })).toBeVisible();
  expect(screen.queryByText(/참석 \d+명/)).not.toBeInTheDocument();
  expect(events.map((event) => event.name)).toEqual(['dining_viewed']);
});

it('조사 상태 재조회는 노출을 추가하지 않고 전면 복귀 시 최신 상태를 기록한다', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-27T11:00:00Z'));
  let state = 'OPEN';
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        ...item,
        state,
        content: '안내',
        response: 'ATTENDING',
        attendingCount: 7,
      }),
    ),
  );
  const { client, events } = mount(<DiningDetailPage diningId="42" />);
  await screen.findByRole('link', { name: '수정' });
  state = 'CLOSED';
  await act(() =>
    client.invalidateQueries({ queryKey: detail6Options({ path: { afterpartyId: 42 } }).queryKey }),
  );
  await screen.findByText(/기한이 지났어요/);
  expect(events).toHaveLength(1);

  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  visibility.mockRestore();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(events.map((event) => event.properties?.survey_status)).toEqual(['OPEN', 'CLOSED']);
});

it('목록 조회 실패 중에도 커뮤니티 헤더를 유지하고 재시도로 목록을 복구한다', async () => {
  const user = userEvent.setup();
  const path = `${apiBaseUrl}/api/afterparties`;
  server.use(http.get(path, () => new HttpResponse(null, { status: 503 })));
  mount(<CommunityPage />);
  expect(screen.getAllByRole('heading', { name: '커뮤니티' })).toHaveLength(1);
  expect(
    await screen.findByRole('heading', { name: '뒤풀이 정보를 불러오지 못했어요.' }),
  ).toBeVisible();
  expect(screen.getByRole('heading', { name: '커뮤니티' })).toBeVisible();
  expect(screen.getByRole('tablist', { name: '커뮤니티 메뉴' })).toBeVisible();
  server.use(http.get(path, () => HttpResponse.json({ items: [item], nextCursor: null })));
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('heading', { name: '서버 회식' })).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('목록 다음 페이지와 상태 필터를 서버에 전달한다', async () => {
  const user = userEvent.setup();
  const requests: string[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, ({ request }) => {
      const url = new URL(request.url);
      requests.push(url.search);

      if (url.searchParams.get('filter') === 'CLOSED') {
        return HttpResponse.json({ items: [], nextCursor: null });
      }

      return HttpResponse.json(
        url.searchParams.has('cursor')
          ? { items: [{ ...item, afterpartyId: 43, title: '다음 회식' }], nextCursor: null }
          : { items: [item], nextCursor: 'next' },
      );
    }),
  );
  mount(<CommunityPage />);
  expect(await screen.findByText('7명 참여')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '더 보기' }));
  expect(await screen.findByText('다음 회식')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '투표 마감' }));
  expect(await screen.findByText('초대된 뒤풀이가 없어요.')).toBeVisible();
  expect(requests.some((query) => query.includes('cursor=next'))).toBe(true);
  expect(requests.some((query) => query.includes('filter=CLOSED'))).toBe(true);
});

it('빈 목록을 당기면 선택한 뒤풀이 필터만 다시 조회한다', async () => {
  const user = userEvent.setup();
  const filters: (string | null)[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, ({ request }) => {
      filters.push(new URL(request.url).searchParams.get('filter'));

      return HttpResponse.json({ items: filters.length === 3 ? [item] : [], nextCursor: null });
    }),
  );
  mount(<CommunityPage />);
  await user.click(await screen.findByRole('button', { name: '진행 중' }));
  await screen.findByRole('button', { name: '진행 중', pressed: true });
  pullToRefresh(screen.getByText('초대된 뒤풀이가 없어요.'));
  expect(await screen.findByText('서버 회식')).toBeVisible();
  expect(filters).toEqual(['ALL', 'OPEN', 'OPEN']);
});

it('개발 기본 모킹으로 목록과 상세를 조회한다', async () => {
  const list = mount(<CommunityPage />);
  expect(await screen.findByText('세션 뒤풀이')).toBeVisible();
  list.unmount();
  mount(<DiningDetailPage diningId="1" />);
  expect(await screen.findByRole('heading', { name: '세션 뒤풀이' })).toBeVisible();
  expect(screen.getByRole('button', { name: '제출하기' })).toBeDisabled();
});

it.each(['목록', '상세'] as const)(
  '%s 지연 조회는 전용 스켈레톤을 표시하고 상세 뒤로가기는 유지한다',
  async (view) => {
    const user = userEvent.setup();
    const detail = view === '상세';
    let finish: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties${detail ? '/42' : ''}`, async () => {
        await pending;

        return HttpResponse.json(
          detail
            ? { ...item, content: '안내', response: 'ATTENDING', attendingCount: 7 }
            : { items: [item], nextCursor: null },
        );
      }),
    );
    mount(detail ? <DiningDetailPage diningId="42" /> : <CommunityPage />);
    const loading = await screen.findByRole('region', {
      name: `뒤풀이 ${detail ? '상세를' : '목록을'} 불러오고 있어요`,
    });
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.querySelector('.seed-skeleton')).toBeVisible();
    expect(within(loading).queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: '뒤로가기' })).toHaveLength(detail ? 1 : 0);

    if (detail) {
      await user.click(screen.getByRole('button', { name: '뒤로가기' }));
    }
    expect(goBack).toHaveBeenCalledTimes(detail ? 1 : 0);
    await act(async () => {
      finish?.();
      await pending;
    });
    expect(await screen.findByText('서버 회식')).toBeVisible();
    expect(
      screen.queryByLabelText(`뒤풀이 ${detail ? '상세를' : '목록을'} 불러오고 있어요`),
    ).not.toBeInTheDocument();
  },
);

it('잘못된 상세 ID는 로딩에 머물지 않고 뒤로가기를 유지한다', () => {
  mount(<DiningDetailPage diningId="invalid" />);
  expect(screen.getByText('뒤풀이를 찾을 수 없어요.')).toBeVisible();
  expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
  expect(screen.queryByLabelText('뒤풀이 상세를 불러오고 있어요')).not.toBeInTheDocument();
});

it.each([0, 1, 2])('제공된 정산 %i건은 API 조회 없이 표시한다', async (count) => {
  const listRequest = vi.fn<() => Response>(() =>
    HttpResponse.json({ items: [], nextCursor: null }),
  );
  server.use(http.get(`${apiBaseUrl}/api/afterparties/3/settlements`, listRequest));
  const items = Array.from({ length: count }, (_, index) => ({
    id: String(index),
    payerName: `정산자${index}`,
    isMine: index === 0,
    memberCount: 3,
    chargeAmount: 3333,
  }));
  mount(<DiningDetailPage diningId="3" settlements={items} />);
  expect(await screen.findByRole('heading', { name: '정산' })).toBeVisible();
  expect(screen.getByRole('link', { name: '정산 추가하기' })).toBeVisible();
  expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(count);
  expect(screen.queryAllByText('나')).toHaveLength(count > 0 ? 1 : 0);
  expect(screen.queryByText('아직 정산이 없어요') !== null).toBe(count === 0);
  expect(listRequest).not.toHaveBeenCalled();
});

it('조사 마감 직후 상세에서 정산 작성을 제공한다', async () => {
  mount(<DiningDetailPage diningId="2" settlements={[]} />);
  expect(await screen.findByRole('heading', { name: '팀 교류 뒤풀이' })).toBeVisible();
  expect(screen.getByRole('link', { name: '정산 추가하기' })).toBeVisible();
});

it('정산이 열린 상세에서 최초 정산 목록 오류는 페이지 경계로 전달되고 다시 시도할 수 있다', async () => {
  const user = userEvent.setup();
  const settlements = vi
    .fn<() => Response>()
    .mockReturnValueOnce(new HttpResponse(null, { status: 503 }))
    .mockImplementation(() => HttpResponse.json({ items: [], nextCursor: null }));
  server.use(http.get(`${apiBaseUrl}/api/afterparties/3/settlements`, settlements));

  mount(<DiningDetailPage diningId="3" />);

  expect(await screen.findByText('뒤풀이 정보를 불러오지 못했어요.')).toBeVisible();
  expect(screen.queryByRole('link', { name: '정산 추가하기' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('link', { name: '정산 추가하기' })).toBeVisible();
  expect(settlements).toHaveBeenCalledTimes(2);
});

it.each([1, 3])(
  '뒤풀이 %i의 정산 금액을 갱신하고 이후 403이면 마지막 성공 금액을 유지한다',
  async (diningId) => {
    const settlementsUrl = `${apiBaseUrl}/api/afterparties/${diningId}/settlements`;
    const summaryUrl = `${settlementsUrl}/9/summary`;
    server.use(
      http.get(settlementsUrl, () =>
        HttpResponse.json({
          items: [
            {
              settlementId: 9,
              afterpartyId: diningId,
              creatorName: '김야뿌',
              creatorUserId: 1,
              participantCount: 3,
              myAmount: 0,
              isMe: true,
              paymentStatus: null,
              bank: null,
              accountNumber: null,
              accountHolder: null,
            },
          ],
          nextCursor: null,
        }),
      ),
      http.get(summaryUrl, () =>
        HttpResponse.json({ perPersonAmount: 333, debtorCount: 2, paidCount: 0 }),
      ),
    );
    mount(<DiningDetailPage diningId={String(diningId)} />);
    expect(await screen.findByText('김야뿌님 정산')).toBeVisible();
    expect(screen.getByText('333원')).toBeVisible();
    server.use(
      http.get(summaryUrl, () =>
        HttpResponse.json({ perPersonAmount: 500, debtorCount: 2, paidCount: 0 }),
      ),
    );
    pullToRefresh(screen.getByText('김야뿌님 정산'));
    expect(await screen.findByText('500원')).toBeVisible();
    expect(screen.getByText('총 3명')).toBeVisible();
    expect(screen.queryByText('계산한 사람이 정산을 요청할 수 있어요.') !== null).toBe(
      diningId === 3,
    );

    const denied = vi.fn<() => Response>(() => new HttpResponse(null, { status: 403 }));
    server.use(http.get(summaryUrl, denied));
    pullToRefresh(screen.getByText('김야뿌님 정산'));
    await waitFor(() => expect(denied).toHaveBeenCalledTimes(1));
    expect(screen.getByText('500원')).toBeVisible();
    expect(screen.queryByText('뒤풀이 정보를 불러오지 못했어요.')).not.toBeInTheDocument();
  },
);

it.each(['ATTENDING', 'NOT_ATTENDING'] as const)(
  '미응답 상세에서 %s를 저장하고 재진입하면 결과를 조회한다',
  async (choice) => {
    const user = userEvent.setup();
    let response = 'UNANSWERED';
    const save = vi.fn<({ request }: { request: Request }) => Promise<Response>>(
      async ({ request }) => {
        const body: unknown = await request.json();
        expect(body).toEqual({ response: choice });
        response = choice;

        return HttpResponse.json({
          afterpartyId: 42,
          response,
          respondedAt: new Date().toISOString(),
        });
      },
    );
    const deadline = new Date(Date.now() + 60_000).toISOString();
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
        HttpResponse.json({
          ...item,
          startsAt: deadline,
          deadline,
          content: '안내',
          response,
          attendingCount: response === 'UNANSWERED' ? null : 7,
        }),
      ),
      http.put(`${apiBaseUrl}/api/afterparties/42/response`, save),
    );
    const view = mount(<DiningDetailPage diningId="42" />);
    expect(await screen.findByRole('button', { name: '제출하기' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: choice === 'ATTENDING' ? '참석' : '불참' }));
    expect(save).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '제출하기' }));
    expect(
      await screen.findByText(`${choice === 'ATTENDING' ? '참석' : '불참'}으로 제출했어요`),
    ).toBeVisible();
    expect(await screen.findByText('참석 7명')).toBeVisible();
    expect(save).toHaveBeenCalledTimes(1);
    view.unmount();
    mount(<DiningDetailPage diningId="42" />);
    expect(await screen.findByText('참석 7명')).toBeVisible();
    expect(screen.queryByRole('button', { name: '제출하기' })).not.toBeInTheDocument();
  },
);

it.each([503, 409])(
  '제출 중 중복 요청을 막고 %i 응답은 선택 보존 또는 마감으로 처리한다',
  async (status) => {
    const user = userEvent.setup();
    let finish: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const save = vi.fn<() => Promise<Response>>(async () => {
      await pending;

      return new HttpResponse(null, { status });
    });
    const deadline = new Date(Date.now() + 60_000).toISOString();
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
        HttpResponse.json({
          ...item,
          startsAt: deadline,
          deadline,
          content: '안내',
          response: 'UNANSWERED',
          attendingCount: null,
        }),
      ),
      http.put(`${apiBaseUrl}/api/afterparties/42/response`, save),
    );
    mount(<DiningDetailPage diningId="42" />);
    const submit = await screen.findByRole('button', { name: '제출하기' });
    await user.click(screen.getByRole('radio', { name: '참석' }));
    await user.dblClick(submit);
    expect(submit).toBeDisabled();
    await act(async () => {
      finish?.();
      await pending;
    });
    expect(
      await screen.findByText(
        status === 409
          ? '참석 조사가 마감되었어요.'
          : '저장하지 못했어요. 선택을 확인하고 다시 제출해 주세요.',
      ),
    ).toBeVisible();
    expectControlEnabled(submit, status !== 409);
    expect(screen.getByRole('radio', { name: '참석' })).toBeChecked();
    expect(save).toHaveBeenCalledTimes(1);
  },
);

it('저장 후 일반 재조회 실패는 기존 화면과 제출 성공을 유지한다', async () => {
  const user = userEvent.setup();
  let saved = false;
  const deadline = new Date(Date.now() + 60_000).toISOString();
  const save = vi.fn<() => Response>(() => {
    saved = true;

    return HttpResponse.json({ respondedAt: new Date().toISOString() });
  });
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      saved
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json({
            ...item,
            startsAt: deadline,
            deadline,
            content: '안내',
            response: 'UNANSWERED',
            attendingCount: null,
          }),
    ),
    http.put(`${apiBaseUrl}/api/afterparties/42/response`, save),
  );
  mount(<DiningDetailPage diningId="42" />);
  await user.click(await screen.findByRole('radio', { name: '참석' }));
  await user.click(screen.getByRole('button', { name: '제출하기' }));
  expect(await screen.findByText('참석으로 제출했어요')).toBeVisible();
  expect(screen.getByRole('heading', { name: '서버 회식' })).toBeVisible();
  expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  expect(screen.queryByText(/저장하지 못했어요/)).not.toBeInTheDocument();
  expect(save).toHaveBeenCalledTimes(1);
});

it('정산자와 납부 대상은 역할별 API와 링크를 사용한다', async () => {
  const summaries: string[] = [];
  const details: string[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/3/settlements`, () =>
      HttpResponse.json({
        items: [true, false, false].map((isMe, index) => ({
          settlementId: index + 10,
          afterpartyId: 3,
          creatorName: isMe ? '본인' : '다른 회원',
          creatorUserId: isMe ? 1 : 2,
          participantCount: 3,
          myAmount: isMe ? 0 : 700,
          isMe,
          paymentStatus: isMe || index === 2 ? null : 'UNPAID',
          bank: null,
          accountNumber: null,
          accountHolder: null,
        })),
        nextCursor: null,
      }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/3/settlements/:id/summary`, ({ params }) => {
      summaries.push(String(params.id));

      return HttpResponse.json({ perPersonAmount: 500, debtorCount: 2, paidCount: 0 });
    }),
    http.get(`${apiBaseUrl}/api/afterparties/3/settlements/:id`, ({ params }) => {
      details.push(String(params.id));

      return HttpResponse.json({
        perPersonAmount: 700,
        myAmount: 700,
        paymentStatus: 'UNPAID',
        statusChangedAt: null,
        isMe: false,
      });
    }),
  );
  mount(<DiningDetailPage diningId="3" />);
  expect(await screen.findByRole('link', { name: '본인님 정산' })).toHaveAttribute(
    'href',
    'SettlementStatus/3/10',
  );
  expect(screen.getByRole('link', { name: '다른 회원님 정산' })).toHaveAttribute(
    'href',
    'SettlementSend/3/',
  );
  expect(
    within(screen.getByRole('link', { name: '본인님 정산' })).getByText('500원'),
  ).toBeVisible();
  expect(
    within(screen.getByRole('link', { name: '본인님 정산' })).getByText('총 3명'),
  ).toBeVisible();
  expect(screen.getByText('700원')).toBeVisible();
  expect(summaries).toEqual(['10']);
  expect(details).toEqual(['11']);
});

it('모임 직접 진입은 목록을 조회하지 않고 탭 전환 후 필터를 보존한다', async () => {
  const user = userEvent.setup();
  const requests = vi.fn<() => Response>(() => HttpResponse.json({ items: [], nextCursor: null }));
  server.use(http.get(`${apiBaseUrl}/api/afterparties`, requests));
  mount(<CommunityPage initialTab="moim" />);
  expect(screen.getByText('아직 준비 중이에요')).toBeVisible();
  expect(requests).not.toHaveBeenCalled();
  await user.click(screen.getByRole('tab', { name: '뒤풀이' }));
  await screen.findByRole('button', { name: '투표 마감' });
  await user.click(screen.getByRole('button', { name: '투표 마감' }));
  await user.click(screen.getByRole('tab', { name: '모임' }));
  await user.click(screen.getByRole('tab', { name: '뒤풀이' }));
  expect(screen.getByRole('button', { name: '투표 마감' })).toHaveAttribute('aria-pressed', 'true');
});

it('뒤풀이 조회 오류가 있어도 모임 안내로 전환한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties`, () => new HttpResponse(null, { status: 503 })),
  );
  mount(<CommunityPage />);
  await screen.findByRole('heading', { name: '뒤풀이 정보를 불러오지 못했어요.' });
  await user.click(screen.getByRole('tab', { name: '모임' }));
  expect(screen.getByText('아직 준비 중이에요')).toBeVisible();
});

it('응답한 뒤풀이도 조사 중에는 상단 수정 링크와 D-day·뒤풀이 표기를 표시한다', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-25T12:00:00Z'));
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({ ...item, content: '안내', response: 'ATTENDING', attendingCount: 7 }),
    ),
  );
  mount(<DiningDetailPage diningId="42" />);
  expect(await screen.findByText('D-5')).toBeVisible();
  expect(screen.getByRole('banner')).toContainElement(screen.getByRole('link', { name: '수정' }));
  expect(screen.getByText('뒤풀이 날짜')).toBeVisible();
  expect(screen.getByText('조사 기한')).toBeVisible();
  expect(screen.getByRole('heading', { name: '뒤풀이 참여 여부' })).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: '참석 응답' })).getByText('뒤풀이'),
  ).toBeVisible();
});

it.each(['UNANSWERED', 'ATTENDING', 'NOT_ATTENDING'] as const)(
  '투표가 마감된 %s 회원은 뒤풀이 시작 전에 정산을 작성한다',
  async (response) => {
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
        HttpResponse.json({
          ...item,
          content: '안내',
          response,
          attendingCount: response === 'UNANSWERED' ? null : 7,
          startsAt: '2099-12-01T11:00:00Z',
          deadline: '2099-11-30T12:00:00Z',
          settlementOpen: true,
        }),
      ),
    );
    mount(<DiningDetailPage diningId="42" settlements={[]} />);
    expect(await screen.findByRole('link', { name: '정산 추가하기' })).toBeVisible();
  },
);

it('투표 중 정산이 없으면 참석 여부만 표시한다', async () => {
  mount(<DiningDetailPage diningId="1" settlements={[]} />);
  expect(await screen.findByRole('form', { name: '뒤풀이 참여 여부' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: '정산' })).not.toBeInTheDocument();
  expect(screen.queryByText('아직 정산이 없어요')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: '정산 추가하기' })).not.toBeInTheDocument();
});

it('투표 중 정산 목록이 로딩되어도 참석 응답을 먼저 입력할 수 있다', async () => {
  const user = userEvent.setup();
  let releaseSettlements: (() => void) | undefined;
  const settlementsReady = new Promise<void>((resolve) => {
    releaseSettlements = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/1/settlements`, async () => {
      await settlementsReady;

      return HttpResponse.json({ items: [], nextCursor: null });
    }),
  );
  const { client } = mount(<DiningDetailPage diningId="1" />);

  try {
    await user.click(await screen.findByRole('radio', { name: '참석' }));
    expect(screen.getByRole('button', { name: '제출하기' })).toBeEnabled();
    expect(client.isFetching()).toBe(1);
  } finally {
    releaseSettlements?.();
  }
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.getByRole('radio', { name: '참석' })).toBeChecked();
});

it('투표 중 정산 최초 실패는 정산 영역의 다시 시도로 복구한다', async () => {
  const user = userEvent.setup();
  let title = '세션 뒤풀이';
  const settlements = vi
    .fn<() => Response>()
    .mockReturnValueOnce(new HttpResponse(null, { status: 503 }))
    .mockImplementation(() => HttpResponse.json({ items: [], nextCursor: null }));
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        ...item,
        title,
        content: '안내',
        response: 'UNANSWERED',
        attendingCount: null,
        deadline: '2099-11-30T12:00:00Z',
      }),
    ),
    http.get(`${apiBaseUrl}/api/afterparties/42/settlements`, settlements),
  );
  mount(<DiningDetailPage diningId="42" />);
  expect(await screen.findByText('정산 내역을 불러오지 못했어요.')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '참석' }));
  expect(screen.getByRole('button', { name: '제출하기' })).toBeEnabled();

  title = '갱신된 뒤풀이';
  pullToRefresh(screen.getByRole('heading', { name: '세션 뒤풀이' }));
  expect(await screen.findByRole('heading', { name: title })).toBeVisible();
  expect(settlements).toHaveBeenCalledTimes(1);
  expect(screen.getByText('정산 내역을 불러오지 못했어요.')).toBeVisible();

  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await waitFor(() => {
    expect(settlements).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('정산 내역을 불러오지 못했어요.')).not.toBeInTheDocument();
  });
  expect(screen.getByRole('radio', { name: '참석' })).toBeChecked();
});

it('투표가 다시 열리면 참석 여부 아래에 기존 정산만 표시한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42`, () =>
      HttpResponse.json({
        ...item,
        content: '안내',
        response: 'UNANSWERED',
        attendingCount: null,
        settlementOpen: false,
        deadline: '2099-11-30T12:00:00Z',
      }),
    ),
  );
  mount(
    <DiningDetailPage
      diningId="42"
      settlements={[
        { id: '1', payerName: '본인', isMine: true, memberCount: 2, chargeAmount: 500 },
      ]}
    />,
  );
  const settlement = await screen.findByRole('link', { name: '본인님 정산' });
  expect(settlement).toBeVisible();
  expect(screen.getByRole('form', { name: '뒤풀이 참여 여부' })).toAppearBefore(settlement);
  expect(screen.queryByText('계산한 사람이 정산을 요청할 수 있어요.')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: '정산 추가하기' })).not.toBeInTheDocument();
});
