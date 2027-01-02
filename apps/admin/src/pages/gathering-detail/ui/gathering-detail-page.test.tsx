/** 주차별 인증 현황의 서버 값 표시, 오류별 안내와 소모임 전환을 검증합니다. */
import { QueryClientProvider } from '@tanstack/react-query';
import type * as Router from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AdminGatheringCertificationResponse } from '@yapp-plus/api/generated';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '~/mocks/server';
import { createAdminQueryClient } from '~/query-client';
import { GatheringDetailPage } from './gathering-detail-page';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useNavigate: () => vi.fn<() => void>(),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/gatherings">{children}</a>,
}));

const ENDPOINT = `${apiBaseUrl}/api/admin/gatherings/:gatheringId/certification-status`;
const GATHERING: AdminGatheringCertificationResponse = {
  gatheringId: 1,
  title: '첫 번째 소모임',
  activityStartedAt: '2026-12-02T03:00:00Z',
  activityEndsAt: '2099-02-20T15:00:00Z',
  leaderName: null,
  participantCount: 6,
  completedWeekCount: 5,
  countedWeekCount: 9,
  currentWeekStatus: 'IN_PROGRESS',
  participationTarget: null,
  weeks: [
    {
      week: 3,
      startsAt: '2026-12-13T15:00:00Z',
      endsAt: '2026-12-20T15:00:00Z',
      status: 'IN_PROGRESS',
      post: null,
    },
    {
      week: 2,
      startsAt: '2026-12-06T15:00:00Z',
      endsAt: '2026-12-13T15:00:00Z',
      status: 'COMPLETED',
      post: { id: 1, authorName: null, createdAt: '2026-12-12T15:05:00Z' },
    },
    {
      week: 1,
      startsAt: '2026-12-02T03:00:00Z',
      endsAt: '2026-12-06T15:00:00Z',
      status: 'NOT_CERTIFIED',
      post: null,
    },
  ],
};

function renderPage(gatheringId = '1') {
  const client = createAdminQueryClient();
  const page = (id: string) => (
    <QueryClientProvider client={client}>
      <GatheringDetailPage gatheringId={id} week={undefined} onWeekChange={() => undefined} />
    </QueryClientProvider>
  );
  const { rerender } = render(page(gatheringId));

  return { changeGathering: (id: string) => rerender(page(id)) };
}

it('집계와 주차 순서는 서버 값을 유지하고 기간은 한국 시간의 마지막 날까지 표시한다', async () => {
  server.use(http.get(ENDPOINT, () => HttpResponse.json(GATHERING)));
  renderPage();

  expect(await screen.findByRole('heading', { name: '첫 번째 소모임' })).toBeVisible();
  expect(
    screen.getByText(
      '12.02 – 02.20 · 주 1회 인증(월~일) · 참여 대상 전체 · 모임장 탈퇴 사용자 · 멤버 6명',
    ),
  ).toBeVisible();
  expect(screen.getByText('5 / 9')).toBeVisible();
  expect(screen.getByText('6명')).toBeVisible();

  const rows = within(screen.getByRole('table', { name: '주차별 인증' })).getAllByRole('row');
  expect(rows.slice(1).map((row) => [...row.children].map((cell) => cell.textContent))).toEqual([
    ['3주차 (이번 주)', '12.14 – 12.20', '진행 중', '–', '–'],
    ['2주차 인증 글 보기', '12.07 – 12.13', '완료', '탈퇴 사용자', '12.13 00:05'],
    ['1주차', '12.02 – 12.06', '미인증', '–', '–'],
  ]);
});

it('종료된 소모임은 종료로 표시하고 마지막 주를 이번 주로 부르지 않는다', async () => {
  server.use(
    http.get(ENDPOINT, () =>
      HttpResponse.json({ ...GATHERING, activityEndsAt: '2026-12-20T15:00:00Z' }),
    ),
  );
  renderPage();

  expect(await screen.findByText('종료')).toBeVisible();
  expect(screen.getByText('마지막 주')).toBeVisible();
  expect(screen.getByRole('rowheader', { name: '3주차' })).toBeVisible();
  expect(screen.queryByText(/이번 주|운영 중/)).not.toBeInTheDocument();
});

it('참여 대상의 기수와 회원 분류를 함께 표시한다', async () => {
  server.use(
    http.get(ENDPOINT, () =>
      HttpResponse.json({
        ...GATHERING,
        participationTarget: {
          generations: [
            { generationId: 1, generationNumber: 28 },
            { generationId: 2, generationNumber: 29 },
          ],
          memberCategories: ['PLAYER', 'OB'],
        },
      } satisfies AdminGatheringCertificationResponse),
    ),
  );
  renderPage();

  expect(await screen.findByText(/참여 대상 28기·29기 · 활동회원·정회원\(OB\)/)).toBeVisible();
});

it.each([
  [401, '로그인이 만료되었어요. 다시 로그인해 주세요.', '로그아웃하고 다시 로그인'],
  [404, '소모임을 찾을 수 없어요.', null],
  [409, '활동을 시작한 소모임만 인증 현황을 볼 수 있어요.', null],
  [503, '소모임 정보를 불러오지 못했어요.', '다시 시도'],
])('%i 오류를 구분하고 필요한 동작만 제공한다', async (status, message, action) => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  server.use(
    http.get(ENDPOINT, () => HttpResponse.json({ code: 'X', message: '서버 원문' }, { status })),
  );
  renderPage();

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent(message);
  expect(alert).not.toHaveTextContent('서버 원문');
  expect(
    within(alert)
      .queryAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(action === null ? [] : [action]);
});

it('일시적인 오류는 다시 시도해 복구한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const user = userEvent.setup();
  server.use(
    http.get(ENDPOINT, () => new HttpResponse(null, { status: 503 }), { once: true }),
    http.get(ENDPOINT, () => HttpResponse.json(GATHERING)),
  );
  renderPage();

  await user.click(await screen.findByRole('button', { name: '다시 시도' }));

  expect(await screen.findByRole('heading', { name: '첫 번째 소모임' })).toBeVisible();
});

it('다른 소모임을 여는 동안 이전 소모임을 표시하지 않는다', async () => {
  const next = Promise.withResolvers<void>();
  server.use(
    http.get(ENDPOINT, async ({ params }) => {
      if (params.gatheringId === '2') {
        await next.promise;

        return HttpResponse.json({ ...GATHERING, gatheringId: 2, title: '두 번째 소모임' });
      }

      return HttpResponse.json(GATHERING);
    }),
  );
  const { changeGathering } = renderPage();
  await screen.findByRole('heading', { name: '첫 번째 소모임' });

  changeGathering('2');

  try {
    expect(screen.queryByRole('heading', { name: '첫 번째 소모임' })).not.toBeInTheDocument();
  } finally {
    next.resolve();
  }
  expect(await screen.findByRole('heading', { name: '두 번째 소모임' })).toBeVisible();
});
