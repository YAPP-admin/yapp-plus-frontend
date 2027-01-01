/** 소모임 목록의 조회 조건 전달, 이어 보기, 목록 전환과 빈 결과·오류 안내를 검증합니다. */
import { QueryClientProvider } from '@tanstack/react-query';
import type * as Router from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  AdminGatheringListResponse,
  AdminGatheringRowResponse,
} from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '~/mocks/server';
import { createAdminQueryClient } from '~/query-client';
import type { GatheringListSearch } from '../model/gathering-list-search';
import { GatheringsPage } from './gatherings-page';

const generation = vi.hoisted(() => ({ id: 29 }));

vi.mock('~/features/admin-generation', () => ({
  useAdminGeneration: () => ({ currentGeneration: { generationId: generation.id } }),
}));

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useNavigate: () => vi.fn<() => void>(),
  Link: ({ children, params }: { children: ReactNode; params: { gatheringId: string } }) => (
    <a href={`/gatherings/${params.gatheringId}`}>{children}</a>
  ),
}));

const ENDPOINT = `${apiBaseUrl}/api/admin/gatherings`;
const OPERATING: GatheringListSearch = { tab: 'OPERATING', q: '' };

function row(id: number, change: Partial<AdminGatheringRowResponse> = {}) {
  return {
    id,
    title: `소모임 ${id}`,
    leaderName: '모임장',
    participantCount: 4,
    capacity: null,
    status: 'ACTIVE',
    createdAt: '2026-12-01T00:00:00Z',
    recruitmentClosesAt: '2026-12-02T00:00:00Z',
    participationTarget: null,
    currentWeekStatus: null,
    openingGenerationId: 29,
    startDate: '2026-12-02',
    endDate: '2027-02-20',
    description: null,
    openChatUrl: null,
    thumbnailReference: null,
    thumbnailUrl: null,
    ...change,
  } satisfies AdminGatheringRowResponse;
}

function list(
  items: AdminGatheringRowResponse[],
  change: Partial<AdminGatheringListResponse> = {},
) {
  return HttpResponse.json<AdminGatheringListResponse>({
    items,
    operatingCount: 21,
    endedCount: 3,
    nextCursor: null,
    ...change,
  });
}

function renderPage(initialSearch = OPERATING) {
  const client = createAdminQueryClient();
  const page = (search: GatheringListSearch) => (
    <QueryClientProvider client={client}>
      <GatheringsPage search={search} onTabChange={() => undefined} onSearch={() => undefined} />
    </QueryClientProvider>
  );
  const { rerender } = render(page(initialSearch));

  return (search: GatheringListSearch) => rerender(page(search));
}

async function rowTexts(name: RegExp) {
  const element = await screen.findByRole('row', { name });

  return within(element)
    .getAllByRole('cell')
    .map(({ textContent }) => textContent);
}

beforeEach(() => {
  generation.id = 29;
});

it('서버 건수를 표시하고 다음 커서로 이어서 조회한다', async () => {
  const requests: string[] = [];
  server.use(
    http.get(ENDPOINT, ({ request }) => {
      const { search, searchParams } = new URL(request.url);
      requests.push(search);

      return searchParams.has('cursor')
        ? list([row(2)])
        : list([row(1, { leaderName: null })], { nextCursor: 'next' });
    }),
  );
  const user = userEvent.setup();
  renderPage({ tab: 'OPERATING', q: ' 모임 ' });

  const first = await screen.findByRole('row', { name: /소모임 1/ });
  expect(within(first).getByText('탈퇴 사용자')).toBeVisible();
  expect(screen.getByRole('button', { name: '운영 중 21' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('button', { name: '종료 3' })).toHaveAttribute('aria-pressed', 'false');

  await user.click(screen.getByRole('button', { name: '더 보기' }));
  expect(await screen.findByRole('row', { name: /소모임 2/ })).toBeVisible();
  expect(first).toBeVisible();
  expect(screen.queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument();

  const [initial, next] = requests.map((search) => Object.fromEntries(new URLSearchParams(search)));
  expect(initial).toEqual({ generationId: '29', tab: 'OPERATING', query: '모임' });
  expect(next).toEqual({ ...initial, cursor: 'next' });
});

it('참여 대상과 이번 주 인증 상태를 표시하고, 인증 상태가 없으면 줄표로 표시한다', async () => {
  server.use(
    http.get(ENDPOINT, () =>
      list([
        row(1, {
          participationTarget: {
            generations: [
              { generationId: 29, generationNumber: 29 },
              { generationId: 28, generationNumber: 28 },
            ],
            memberCategories: ['PLAYER', 'ACTIVE_STAFF'],
          },
          currentWeekStatus: 'NOT_CERTIFIED',
        }),
        row(2, { status: 'SCHEDULED' }),
      ]),
    ),
  );
  renderPage();

  expect(await rowTexts(/소모임 1/)).toEqual([
    '운영 중',
    '29기·28기 · 활동회원·활동 운영진',
    '모임장',
    '4명',
    '미인증',
    '',
  ]);
  expect(await rowTexts(/소모임 2/)).toEqual(['시작 전', '전체', '모임장', '4명', '–', '삭제']);
});

it('현황을 조회할 수 있는 활동 중·종료 소모임만 상세로 연결한다', async () => {
  server.use(
    http.get(ENDPOINT, () =>
      list([row(1), row(2, { status: 'SCHEDULED' }), row(3, { status: 'ENDED' })]),
    ),
  );
  renderPage();

  expect(await screen.findByRole('link', { name: '소모임 1' })).toHaveAttribute(
    'href',
    '/gatherings/1',
  );
  expect(screen.getByRole('link', { name: '소모임 3' })).toBeVisible();
  expect(screen.getByRole('row', { name: /시작 전 소모임 2/ })).toBeVisible();
  expect(screen.queryByRole('link', { name: '소모임 2' })).not.toBeInTheDocument();
});

it('검색 중에는 이전 목록을 유지하고 탭이나 기수가 바뀌면 바로 비운다', async ({
  onTestFinished,
}) => {
  const pending = Promise.withResolvers<void>();
  onTestFinished(() => pending.resolve());
  server.use(
    http.get(ENDPOINT, async ({ request }) => {
      const { searchParams } = new URL(request.url);

      if (
        searchParams.get('generationId') === '29' &&
        searchParams.get('tab') === 'OPERATING' &&
        searchParams.size === 2
      ) {
        return list([row(1)]);
      }
      await pending.promise;

      return list([]);
    }),
  );
  const show = renderPage();
  expect(await screen.findByText('소모임 1')).toBeVisible();

  show({ tab: 'OPERATING', q: '알고리즘' });
  expect(screen.getByText('소모임 1')).toBeVisible();

  show({ tab: 'ENDED', q: '' });
  expect(screen.queryByText('소모임 1')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '종료 -' })).toBeVisible();

  show(OPERATING);
  expect(screen.getByText('소모임 1')).toBeVisible();
  generation.id = 28;
  show(OPERATING);
  expect(screen.queryByText('소모임 1')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '운영 중 -' })).toBeVisible();
});

it.each<[GatheringListSearch, string]>([
  [OPERATING, '운영 중인 소모임이 없어요.'],
  [{ tab: 'ENDED', q: '' }, '종료된 소모임이 없어요.'],
  [{ tab: 'OPERATING', q: '없는 이름' }, '검색 결과가 없어요.'],
])('%j의 결과가 비면 "%s"로 안내한다', async (search, message) => {
  server.use(http.get(ENDPOINT, () => list([])));
  renderPage(search);

  expect(await screen.findByText(message)).toBeVisible();
});

it('이어 보기에 실패하면 불러온 목록을 유지하고 실패한 페이지만 다시 조회한다', async () => {
  let failed = false;
  server.use(
    http.get(ENDPOINT, ({ request }) => {
      if (!new URL(request.url).searchParams.has('cursor')) {
        return list([row(1)], { nextCursor: 'next' });
      }

      if (!failed) {
        failed = true;

        return HttpResponse.json({ code: 'INVALID', message: '실패' }, { status: 400 });
      }

      return list([row(2)]);
    }),
  );
  const user = userEvent.setup();
  renderPage();

  await user.click(await screen.findByRole('button', { name: '더 보기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('소모임 목록을 불러오지 못했어요.');
  expect(screen.getByText('소모임 1')).toBeVisible();

  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('소모임 2')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
