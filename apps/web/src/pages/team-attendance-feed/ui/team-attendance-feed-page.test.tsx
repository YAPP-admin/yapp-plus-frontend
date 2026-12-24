import type * as TeamAttendanceFeature from '@/features/team-attendance';

/** 승인 피드의 서버 순서·선택 위치·권한 상실과 뷰어 연결을 검증합니다. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { TeamAttendanceFeedPage } from './team-attendance-feed-page';

vi.mock('@/features/team-attendance', async (importOriginal) => ({
  ...(await importOriginal<typeof TeamAttendanceFeature>()),
  useTeamAttendanceGalleryAccess: () => ({ canQuery: true, apiOptions: {} }),
}));
vi.mock('@/shared/ui/image-viewer', () => ({
  ImageViewerGroup: ({ children }: { children: React.ReactNode }) => children,
  ImageViewer: ({
    items,
    navigation,
    privateContent,
  }: {
    items: { id: string }[];
    navigation: { imageId: string | null };
    privateContent: boolean;
  }) =>
    navigation.imageId && items.some((item) => item.id === navigation.imageId) ? (
      <dialog open data-private={privateContent}>
        사진 뷰어
      </dialog>
    ) : null,
}));
const photo = (photoId: number, imageUrl: string | null = `https://images.test/${photoId}`) => ({
  photoId,
  teamId: photoId,
  teamName: `${photoId}팀`,
  uploader: { userId: photoId, name: '야뿌', position: 'WEB' },
  uploadedAt: '2026-11-07T05:00:00Z',
  uploadedTime: '11.07 14:00',
  attendedCount: 3,
  teamMemberCount: 5,
  imageUrl,
  imageUrlExpiresAt: new Date(Date.now() + 300_000).toISOString(),
});
const scroll = vi.fn<() => void>();
const onSelect = vi.fn<(id: string) => void>();
const onClose = vi.fn<() => void>();
const navigation = { imageId: null as string | null, onSelect, onClose };
const url = `${apiBaseUrl}/api/sessions/42/team-attendance-photos/feed`;
function setup(photoId?: number) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const renderTree = (nav = navigation) => (
    <QueryClientProvider client={client}>
      <TeamAttendanceFeedPage
        sessionId={42}
        photoId={photoId}
        navigation={nav}
        backButton={<button type="button">뒤로가기</button>}
      />
    </QueryClientProvider>
  );

  return { ...render(renderTree()), client, renderTree, user: userEvent.setup() };
}
beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = scroll;
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        sessionId: 42,
        sessionTitle: '서버 세션 제목',
        items: [photo(2), photo(1), photo(3, null)],
      }),
    ),
  );
});

it('피드 조회 중에는 스켈레톤과 로딩 안내를 표시한다', async () => {
  let resolve: () => void = vi.fn<() => void>();
  const promise = new Promise<void>((finish) => {
    resolve = finish;
  });
  server.use(
    http.get(url, async () => {
      await promise;

      return HttpResponse.json({ sessionId: 42, sessionTitle: '서버 세션 제목', items: [] });
    }),
  );
  setup();
  expect(await screen.findByText('사진을 불러오는 중이에요.')).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
  resolve();
  expect(await screen.findByText('표시할 수 있는 사진이 없어요.')).toBeVisible();
});

it('서버 순서와 선택 사진을 유지하고 뷰어에 연결한다', async () => {
  const { user, rerender, renderTree } = setup(1);
  expect(await screen.findByRole('heading', { name: '서버 세션 제목' })).toBeVisible();
  const cards = screen.getAllByRole('article');
  expect(cards).toHaveLength(2);
  const [first, second] = cards;

  if (!first || !second) {
    throw new Error('사진 카드가 부족합니다');
  }
  expect(within(first).getByRole('heading', { name: '2팀' })).toBeVisible();
  expect(within(second).getByText('참석 3 / 5명')).toBeVisible();
  expect(scroll).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' });
  expect(scroll.mock.contexts[0]).toBe(second);
  expect(cards[1]).toHaveAttribute('data-sentry-block');
  await user.click(screen.getByRole('button', { name: '1팀 인증 사진 전체보기' }));
  expect(onSelect).toHaveBeenCalledWith('1');
  rerender(renderTree({ ...navigation, imageId: '1' }));
  expect(screen.getByRole('dialog')).toHaveAttribute('data-private', 'true');
  expect(scroll).toHaveBeenCalledTimes(1);
});

it('당기면 피드를 갱신하고 선택 위치로 다시 이동하지 않는다', async () => {
  const { client } = setup(1);
  const title = await screen.findByRole('heading', { name: '서버 세션 제목' });
  const request = vi.fn<() => Response>(() =>
    HttpResponse.json({ sessionId: 42, sessionTitle: '갱신된 세션 제목', items: [photo(1)] }),
  );
  server.use(http.get(url, request));
  pullToRefresh(title);
  expect(client.isFetching()).toBe(0);
  pullToRefresh(screen.getByRole('main'));
  expect(await screen.findByRole('heading', { name: '갱신된 세션 제목' })).toBeVisible();
  expect(request).toHaveBeenCalledOnce();
  expect(scroll).toHaveBeenCalledTimes(1);
});

it('권한 오류 후 이전 사진을 숨긴다', async () => {
  let denied = false;
  server.use(
    http.get(url, () =>
      denied
        ? HttpResponse.json({ code: 'TEAM_PHOTO_NOT_ELIGIBLE' }, { status: 403 })
        : HttpResponse.json({ sessionId: 42, sessionTitle: '서버 세션 제목', items: [photo(2)] }),
    ),
  );
  const { client } = setup();
  await screen.findByRole('button', { name: '2팀 인증 사진 전체보기' });
  denied = true;
  await client.invalidateQueries();
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: '2팀 인증 사진 전체보기' }),
    ).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요');
});

it('없는 세션은 빈 피드와 구분하고 재시도로 복구한다', async () => {
  server.use(
    http.get(url, () => HttpResponse.json({ code: 'TEAM_PHOTO_NOT_FOUND' }, { status: 404 })),
  );
  const { user } = setup();
  expect(await screen.findByRole('alert')).toHaveTextContent('팀 세션을 찾을 수 없어요');
  server.use(
    http.get(url, () =>
      HttpResponse.json({ sessionId: 42, sessionTitle: '서버 세션 제목', items: [photo(1)] }),
    ),
  );
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('button', { name: '1팀 인증 사진 전체보기' })).toBeVisible();
});

it('승인 사진이 없으면 빈 상태를 표시하고 없는 앵커로 이동하지 않는다', async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({ sessionId: 42, sessionTitle: '서버 세션 제목', items: [] }),
    ),
  );
  setup(99);
  expect(await screen.findByText('표시할 수 있는 사진이 없어요.')).toBeVisible();
  const graphic = within(screen.getByRole('main')).getByAltText('');
  expect(graphic).toHaveAttribute('src', '/images/notices/graphic-none.svg');
  expect(graphic).toHaveAttribute('width', '90');
  expect(graphic).toHaveAttribute('height', '74');
  expect(scroll).not.toHaveBeenCalled();
});

it('이미지 로드에 실패하면 조회를 갱신하고 선택 위치를 유지한다', async () => {
  let calls = 0;
  server.use(
    http.get(url, () => {
      calls += 1;

      return HttpResponse.json({
        sessionId: 42,
        sessionTitle: '서버 세션 제목',
        items: [photo(1, `https://images.test/${calls}`)],
      });
    }),
  );
  setup(1);
  const button = await screen.findByRole('button', { name: '1팀 인증 사진 전체보기' });
  const image = button.querySelector('img');
  expect(image).not.toBeNull();

  if (!image) {
    throw new Error('사진 이미지가 없습니다');
  }
  fireEvent.error(image);
  await waitFor(() => expect(calls).toBeGreaterThanOrEqual(2));
  expect(await screen.findByRole('button', { name: '1팀 인증 사진 전체보기' })).toBeVisible();
  expect(scroll).toHaveBeenCalledTimes(1);
});

it('이미지 주소가 모두 없으면 빈 상태를 표시한다', async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({ sessionId: 42, sessionTitle: '서버 세션 제목', items: [photo(1, null)] }),
    ),
  );
  setup();
  expect(await screen.findByText('표시할 수 있는 사진이 없어요.')).toBeVisible();
  expect(within(screen.getByRole('main')).getByAltText('')).toBeVisible();
});

it('이름이 없는 업로더와 탈퇴 업로더를 구분한다', async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        sessionId: 42,
        sessionTitle: '서버 세션 제목',
        items: [
          { ...photo(1), uploader: { userId: 1, name: null, position: null } },
          { ...photo(2), uploader: null },
        ],
      }),
    ),
  );
  setup();
  expect(await screen.findByText(/이름 없음/)).toBeVisible();
  expect(screen.getByText(/탈퇴한 회원/)).toBeVisible();
});
