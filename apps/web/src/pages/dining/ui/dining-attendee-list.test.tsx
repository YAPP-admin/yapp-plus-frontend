/** 실제 생성 Query와 커서·스크롤 관찰기를 연결해 응답 권한·명단 복구를 검증합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import type {
  AppAfterpartyDetailResponse,
  AfterpartyAttendeeResponse,
} from '@yapp-plus/api/generated';
import { apiBaseUrl, server } from '@/mocks/server';
import { DiningDetailPage } from './dining-detail-page';

const observer = vi.hoisted(() => ({ trigger: undefined as (() => void) | undefined }));
vi.mock('@stackflow/react', () => ({ useActivity: () => ({ isActive: true }) }));
vi.mock('@/app/navigation/back-button', () => ({
  BackButton: () => <button type="button">뒤로가기</button>,
}));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({ children }: { children: React.ReactNode }) => (
    <a href="/attendance">{children}</a>
  ),
}));
const first = {
  recipientId: 10,
  userId: 1,
  membershipId: 1,
  name: '김야뿌',
  teamId: 1,
  teamName: '1팀',
  position: 'DESIGN',
  isMe: true,
} satisfies AfterpartyAttendeeResponse;
const second = {
  ...first,
  recipientId: 11,
  userId: 2,
  name: '이야뿌',
  teamId: null,
  teamName: null,
  position: null,
  isMe: false,
};
const page = (
  items: AfterpartyAttendeeResponse[] = [first],
  nextCursor: string | null = null,
  attendingCount = 12,
) => ({
  afterpartyId: 42,
  items,
  nextCursor,
  attendingCount,
});
function mount(
  response: NonNullable<AppAfterpartyDetailResponse['response']> = 'ATTENDING',
  state: AppAfterpartyDetailResponse['state'] = 'OPEN',
  ended = false,
) {
  const dining = {
    afterpartyId: 42,
    title: '명단 회식',
    content: '안내',
    startsAt: new Date(Date.now() + (ended ? -2 : 2) * 86_400_000).toISOString(),
    deadline: new Date(Date.now() + (state === 'OPEN' ? 1 : -1) * 60_000).toISOString(),
    state,
    response,
    hyperlink: null,
    settlementOpen: ended,
    attendingCount: response === 'UNANSWERED' ? null : 77,
  };
  server.use(http.get(`${apiBaseUrl}/api/afterparties/42`, () => HttpResponse.json(dining)));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DiningDetailPage diningId="42" settlements={ended ? [] : undefined} />
    </QueryClientProvider>,
  );

  return dining;
}
beforeEach(() => {
  vi.stubEnv('VITE_API_MOCKING', 'true');
  observer.trigger = undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        observer.trigger = () => callback([{ isIntersecting: true }]);
      }

      observe = vi.fn<() => void>();
      disconnect = () => {
        observer.trigger = undefined;
      };
    },
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each(['ATTENDING', 'NOT_ATTENDING'] as const)(
  '%s 응답자는 서버 명단·전체 참석 수와 본인 표시를 본다',
  async (response) => {
    server.use(
      http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () =>
        HttpResponse.json(page([{ ...first, isMe: response === 'ATTENDING' }])),
      ),
    );
    mount(response);
    expect(await screen.findByText('김야뿌')).toBeVisible();
    const list = within(screen.getByRole('region', { name: '참석자 명단' }));
    expect(list.getByRole('heading', { name: '참석 12명' })).toBeVisible();
    expect(list.getByText('1팀')).toBeVisible();
    expect(list.getByText('Designer')).toBeVisible();
    expect(list.queryByText('나') !== null).toBe(response === 'ATTENDING');
    expect(list.getAllByRole('listitem')).toHaveLength(1);
  },
);

it.each(['OPEN', 'CLOSED'] as const)('미응답·%s는 참석자 API를 요청하지 않는다', async (state) => {
  const read = vi.fn<() => Response>(() => new HttpResponse(null, { status: 403 }));
  server.use(http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, read));
  mount('UNANSWERED', state);
  expect(await screen.findByRole('heading', { name: '명단 회식' })).toBeVisible();
  expect(screen.queryByRole('region', { name: '참석자 명단' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '제출하기' }) !== null).toBe(state === 'OPEN');
  expect(read).not.toHaveBeenCalled();
  expect(screen.queryByRole('region', { name: '마감 안내' }) !== null).toBe(state === 'CLOSED');
  expect(screen.queryByText(/기한이 지났어요. 변경은 운영진에게 문의해 주세요./) !== null).toBe(
    state === 'CLOSED',
  );
  expect(screen.queryByText('내 응답')).not.toBeInTheDocument();
});

it('마감된 응답자는 수정 진입 없이 읽기 전용 결과와 명단을 본다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () => HttpResponse.json(page())),
  );
  mount('NOT_ATTENDING', 'CLOSED');
  expect(await screen.findByText('김야뿌')).toBeVisible();
  expect(within(screen.getByRole('region', { name: '참석 응답' })).getByText('불참')).toBeVisible();
  expect(screen.queryByRole('link', { name: '수정' })).not.toBeInTheDocument();
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
});

it('정산 개시 뒤에는 정산 영역을 표시하고 참석자 명단은 요청하지 않는다', async () => {
  const read = vi.fn<() => Response>(() => HttpResponse.json(page()));
  server.use(http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, read));
  mount('ATTENDING', 'ENDED', true);
  expect(await screen.findByRole('heading', { name: '정산' })).toBeVisible();
  expect(screen.queryByRole('region', { name: '참석자 명단' })).not.toBeInTheDocument();
  expect(read).not.toHaveBeenCalled();
});

it('빈 명단과 소속 누락은 서버 값에 맞게 표시한다', async () => {
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () =>
      HttpResponse.json(page([], null, 0)),
    ),
  );
  mount();
  expect(await screen.findByText('아직 참석자가 없어요.')).toBeVisible();
  expect(screen.getByRole('heading', { name: '참석 0명' })).toBeVisible();
});

it('초기 조회 실패는 응답 요약을 유지하고 명단 영역만 재시도한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(
      `${apiBaseUrl}/api/afterparties/42/attendees`,
      () => new HttpResponse(null, { status: 503 }),
    ),
  );
  mount();
  const retry = await screen.findByRole('button', { name: '명단 다시 시도' });
  expect(within(screen.getByRole('region', { name: '참석 응답' })).getByText('참석')).toBeVisible();
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, () => HttpResponse.json(page())),
  );
  await user.click(retry);
  expect(await screen.findByText('김야뿌')).toBeVisible();
});

it('무한 스크롤의 다음 페이지 실패는 기존 명단을 보존하고 같은 커서로 재시도한다', async () => {
  const user = userEvent.setup();
  let fail = true;
  const cursors: (string | null)[] = [];
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      cursors.push(cursor);

      if (!cursor) {
        return HttpResponse.json(page([first], 'tail'));
      }

      if (fail) {
        return new HttpResponse(null, { status: 503 });
      }

      return HttpResponse.json(page([second], null));
    }),
  );
  mount();
  expect(await screen.findByText('김야뿌')).toBeVisible();
  await vi.waitFor(() => expect(observer.trigger).toBeDefined());
  act(() => observer.trigger?.());
  expect(await screen.findByText('다음 참석자 명단을 불러오지 못했어요.')).toBeVisible();
  expect(screen.getByText('김야뿌')).toBeVisible();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  fail = false;
  await user.click(screen.getByRole('button', { name: '명단 다시 시도' }));
  expect(await screen.findByText('이야뿌')).toBeVisible();
  const rows = within(screen.getByRole('list', { name: '참석 회원' })).getAllByRole('listitem');
  expect(rows).toHaveLength(2);
  expect(screen.getByRole('heading', { name: '참석 12명' })).toBeVisible();
  const secondRow = rows[1];

  if (!secondRow) {
    throw new Error('추가 참석자 행이 필요합니다.');
  }
  expect(within(secondRow).getByText('이야뿌')).toBeVisible();
  expect(within(secondRow).queryByText(/팀|Designer/)).not.toBeInTheDocument();
  expect(cursors).toEqual([null, 'tail', 'tail']);
});

it('명단 로딩은 Suspense 스켈레톤을 표시하고 응답 결과를 가리지 않는다', async () => {
  let finish: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/api/afterparties/42/attendees`, async () => {
      await pending;

      return HttpResponse.json(page());
    }),
  );
  mount();
  expect(
    await screen.findByRole('region', { name: '참석자 명단을 불러오고 있어요' }),
  ).toHaveAttribute('aria-busy', 'true');
  expect(within(screen.getByRole('region', { name: '참석 응답' })).getByText('참석')).toBeVisible();
  await act(async () => {
    finish?.();
    await pending;
  });
  expect(await screen.findByText('김야뿌')).toBeVisible();
});
