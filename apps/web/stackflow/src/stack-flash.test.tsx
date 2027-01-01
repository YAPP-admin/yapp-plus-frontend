/** 개발 앱의 번개 목록 탐색과 상세 조회 복구를 검증합니다. */
import { participantsQueryKey } from '@yapp-plus/api/generated';
import { fakeImpromptuDetailResponse } from '@yapp-plus/api/generated/faker';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { holdResponse } from '@/shared/testing/hold-response';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { renderStack, waitForTopHeading } from './stack-test-utils';

const flashUrl = `${apiBaseUrl}/api/impromptus/7`;
const rosterUrl = `${flashUrl}/participants`;
const gatheringsUrl = `${apiBaseUrl}/api/gatherings`;
const flash = {
  ...fakeImpromptuDetailResponse(),
  id: 7,
  title: '주말 산책',
  body: '공원에서 만나요',
  startsDate: '2099-01-01',
  startsTime: null,
  thumbnailUrl: null,
  participantCount: 1,
  capacity: 2,
  recruitmentStatus: 'CLOSED',
  recruitmentDeadlineAt: '2098-12-30T15:00:00Z',
  manuallyClosedAt: '2098-12-29T16:10:00Z',
  openChatUrl: 'https://open.kakao.com/o/example',
};
const flashRoster = {
  participants: [
    { name: '방장님', isHost: true, isMe: true, position: 'WEB', teamName: '1팀' },
    { name: '참여자', isHost: false, isMe: false },
    { name: '참여자', isHost: false, isMe: false },
  ],
};

it('번개 필터에서 상세와 명단을 병렬 조회하고 당겨서 갱신한 뒤 같은 필터로 돌아온다', async () => {
  const user = userEvent.setup();
  const gate = holdResponse();
  const info = vi.fn<() => Promise<Response>>(() =>
    gate.ready.then(() => HttpResponse.json(flash)),
  );
  const roster = vi.fn<() => Response>(() => HttpResponse.json(flashRoster));
  server.use(
    http.get(gatheringsUrl, ({ request }) => {
      const all = new URL(request.url).searchParams.get('filter') === 'ALL';
      const card = { ...flash, type: 'IMPROMPTU', title: all ? '전체 산책' : flash.title };

      return HttpResponse.json({ items: [card], nextCursor: null });
    }),
    http.get(flashUrl, info),
    http.get(rosterUrl, roster),
  );
  window.history.replaceState({}, '', '/dining?tab=moim');
  renderStack({ native: true, staleTime: 30_000 });
  await screen.findByRole('button', { name: /전체 산책/ }, { timeout: 10000 });
  await user.click(screen.getByRole('radio', { name: '번개' }));
  await user.click(await screen.findByRole('button', { name: /주말 산책/ }));

  try {
    expect(
      await screen.findByRole('region', { name: '번개를 불러오고 있어요', busy: true }),
    ).toBeVisible();
    await waitFor(() => expect(roster).toHaveBeenCalledOnce());
    expect(info).toHaveBeenCalledOnce();
    expect(screen.queryByText('방장님')).not.toBeInTheDocument();
  } finally {
    gate.release();
  }
  const detail = within(await waitForTopHeading(flash.title));
  expect(location.pathname).toBe('/impromptus/7');
  expect(detail.getByText(/2099.01.01.*시간 추후 협의/)).toBeVisible();
  expect(detail.getByText(/12.30.*01:10/)).toBeVisible();
  expect(detail.getAllByText('3/2명')).toHaveLength(2);
  expect(detail.getByRole('list', { name: '참여 멤버' })).toHaveTextContent(
    /방장님.*1팀.*Web.*방장나/,
  );
  expect(detail.getByRole('link')).toHaveAttribute('href', flash.openChatUrl);
  server.use(
    http.get(flashUrl, () =>
      HttpResponse.json({ ...flash, title: '다시 산책', recruitmentStatus: 'RECRUITING' }),
    ),
    http.get(rosterUrl, () =>
      HttpResponse.json({
        participants: flashRoster.participants.map((member) => ({ ...member, isMe: false })),
      }),
    ),
  );
  pullToRefresh(detail.getByText('공원에서 만나요'));
  expect(await detail.findByText('다시 산책')).toBeVisible();
  expect(detail.getByText('모집 중')).toBeVisible();
  await waitFor(() => expect(detail.queryByRole('link')).not.toBeInTheDocument());
  expect(detail.queryByRole('button', { name: /참여|관리|기록/ })).not.toBeInTheDocument();
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  expect(await screen.findByRole('button', { name: /주말 산책/ })).toBeVisible();
  expect(screen.getByRole('radio', { name: '번개' })).toBeChecked();
  expect(location.pathname + location.search).toBe('/dining?tab=moim');
}, 15000);

it.each([400, 403, 404])(
  '번개 명단 재조회가 %i이면 마지막으로 조회한 상세를 표시한다',
  async (status) => {
    server.use(
      http.get(flashUrl, () => HttpResponse.json({ ...flash, startsDate: '2020-01-01' })),
      http.get(rosterUrl, () => HttpResponse.json(flashRoster)),
    );
    window.history.replaceState({}, '', '/impromptus/7');
    const { queryClient } = renderStack({ native: true, staleTime: 30_000 });
    const article = await screen.findByRole('article', { name: '지난 번개 상세' });
    server.use(http.get(rosterUrl, () => new HttpResponse(null, { status }), { once: true }));
    pullToRefresh(article);
    const key = participantsQueryKey({ path: { id: '7' } });
    await waitFor(() => expect(queryClient.getQueryState(key)?.error).toMatchObject({ status }));
    expect(article).toBeVisible();
    expect(screen.queryByText(/번개를 (볼 권한이 없어요|찾을 수 없어요)/)).not.toBeInTheDocument();
  },
);

it.each([
  [400, '번개를 찾을 수 없어요', '모임 목록으로', '아직 모임이 없어요.'],
  [404, '번개를 찾을 수 없어요', '모임 목록으로', '아직 모임이 없어요.'],
  [403, '번개를 볼 권한이 없어요', '다시 시도', '방장님'],
  [503, '번개를 불러오지 못했어요', '다시 시도', '방장님'],
  [200, '번개를 불러오지 못했어요', '다시 시도', '방장님'],
] as const)(
  '번개 첫 조회 %i 실패 시 복구 동작을 안내한다',
  async (status, title, action, result) => {
    const failureUrl = action === '모임 목록으로' ? rosterUrl : flashUrl;
    const failure =
      status === 200
        ? HttpResponse.json({ ...flash, title: 123 })
        : new HttpResponse(null, { status });
    server.use(
      http.get(failureUrl, () => failure, { once: true }),
      http.get(flashUrl, () => HttpResponse.json(flash)),
      http.get(rosterUrl, () => HttpResponse.json(flashRoster)),
      http.get(gatheringsUrl, () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    window.history.replaceState({}, '', '/impromptus/7');
    renderStack({ native: true, staleTime: 30_000 });
    expect(await screen.findByText(title)).toBeVisible();
    expect(screen.queryByText('방장님')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '오픈카톡방 입장' })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: action }));
    expect(await screen.findByText(result)).toBeVisible();
  },
);

it('번개 상세는 선택 필드가 빠진 응답에서 서버가 제공한 정보만 표시한다', async () => {
  server.use(
    http.get(flashUrl, () => HttpResponse.json({ title: flash.title })),
    http.get(rosterUrl, () => HttpResponse.json({})),
  );
  window.history.replaceState({}, '', '/impromptus/7');
  renderStack({ native: true });
  const article = within(await screen.findByRole('article', { name: '번개 상세' }));
  expect(article.getByRole('heading', { name: flash.title })).toBeVisible();
  expect(article.queryByText(/마감|모집 중|undefined/)).not.toBeInTheDocument();
  expect(article.queryByRole('heading', { name: '참여 멤버' })).not.toBeInTheDocument();
});
