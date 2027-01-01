/** 커뮤니티와 소모임 상세, 활동 인증 조회 및 좋아요 흐름을 검증합니다. */
import { holdResponse } from '@/shared/testing/hold-response';
import { renderStack, waitForTopHeading } from './stack-test-utils';
import {
  gathering,
  participants,
  participantUrl,
  activityUrl,
  activityWeekLabels,
  certification,
  postPath,
  postUrl,
  commentsUrl,
  comment,
  postDetail,
  mockActivity,
  openPostWithComments,
} from './stack-study-test-utils';
import {
  participants1QueryKey,
  read2InfiniteQueryKey,
  readPostQueryKey,
} from '@yapp-plus/api/generated';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { defaultScheduler, notifyManager } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import { fakeGatheringActivityResponse } from '@yapp-plus/api/generated/faker';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { http, HttpResponse } from 'msw';

it('모임 URL을 복원하고 하단 메뉴를 오가며 선택을 유지한다', async () => {
  const user = userEvent.setup();
  const diningRequests = vi.fn<() => Response>(() =>
    HttpResponse.json({ items: [], nextCursor: null }),
  );
  server.use(http.get(`${apiBaseUrl}/api/afterparties`, diningRequests));
  window.history.replaceState({}, '', '/dining?tab=moim');
  renderStack();
  expect(await screen.findByRole('radio', { name: '전체' }, { timeout: 10000 })).toBeChecked();
  expect(diningRequests).not.toHaveBeenCalled();
  expect(screen.getByRole('tab', { name: '모임' })).toHaveAttribute('aria-selected', 'true');
  await user.click(screen.getByRole('tab', { name: '홈' }));
  await user.click(screen.getByRole('tab', { name: '커뮤니티' }));
  await waitFor(() => expect(window.location.search).toBe('?tab=moim'));
  expect(screen.getByRole('radio', { name: '전체' })).toBeChecked();
  await user.click(screen.getByRole('tab', { name: '뒤풀이' }));
  await waitFor(() => expect(window.location.search).toBe(''));
}, 15000);

it('모임 검수 직접 진입은 개발 목록을 부모로 복원하고 메뉴에서 다시 진입한다', async () => {
  const user = userEvent.setup();
  window.history.replaceState({}, '', '/dev/moim');
  renderStack();
  let preview = within(await waitForTopHeading('모임 개발 검수'));
  await user.click(preview.getByRole('radio', { name: '빈 데이터' }));
  act(() => window.history.back());
  const menu = within(await waitForTopHeading('개발용 화면 목록'));
  const entry = menu.getByRole('link', { name: '모임 개발 검수' });
  expect(entry.getAttribute('href')?.replace(/\/$/, '')).toBe('/dev/moim');
  await user.click(entry);
  preview = within(await waitForTopHeading('모임 개발 검수'));
  expect(preview.getByRole('radio', { name: '소모임 참여자' })).toBeChecked();
  await user.click(preview.getByRole('link', { name: '개발용 화면 목록으로' }));
  await waitForTopHeading('개발용 화면 목록');
  await waitFor(() => expect(window.location.pathname).toBe('/dev/routes'));
}, 15000);

it('알 수 없는 커뮤니티 탭은 뒤풀이를 기본으로 사용한다', async () => {
  window.history.replaceState({}, '', '/dining?tab=unknown');
  renderStack();
  expect(await screen.findByRole('tab', { name: '뒤풀이' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await waitFor(() => expect(window.location.search).toBe(''));
});

it('인증 상세 직접 진입 후 반응을 활동 목록에 반영하고 모임 목록까지 복귀한다', async () => {
  const user = userEvent.setup();
  const study = '/dev/moim/studies/preview-study';
  window.history.replaceState({}, '', `${study}/certifications/post-5`);
  renderStack();
  const like = await screen.findByRole('button', { name: '좋아요 5' }, { timeout: 10000 });
  await user.click(like);
  expect(screen.getByRole('button', { name: '좋아요 6', pressed: true })).toBeVisible();
  act(() => window.history.back());
  const activity = within(await waitForTopHeading('iOS 아키텍처 소모임'));
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe(`${study}?tab=activity`),
  );
  const post = activity.getByRole('article', { name: /정야뿌님의 활동 인증/ });
  expect(post).toHaveTextContent(/좋아요\s*6/);
  act(() => window.history.back());
  const list = within(await waitForTopHeading('모임 개발 검수'));
  await user.click(list.getByRole('button', { name: /PM 주간 회고/ }));
  await waitForTopHeading('PM 주간 회고');
}, 15000);

it('커뮤니티 출처의 인증 상세는 활동과 모임 탭으로 복귀하며 반응을 유지한다', async () => {
  const user = userEvent.setup();
  vi.stubEnv('DEV', true);
  const study = '/dev/moim/studies/preview-study';
  window.history.replaceState({}, '', `${study}/certifications/post-5?source=community`);
  renderStack();
  const like = await screen.findByRole('button', { name: '좋아요 5' }, { timeout: 10000 });
  await user.click(like);
  act(() => window.history.back());
  const activity = within(await waitForTopHeading('iOS 아키텍처 소모임'));
  expect(activity.getByRole('article', { name: /정야뿌님의 활동 인증/ })).toHaveTextContent(
    /좋아요\s*6/,
  );
  act(() => window.history.back());
  expect(await screen.findByRole('radio', { name: '전체' })).toBeChecked();
  expect(window.location.pathname + window.location.search).toBe('/dining?tab=moim');
  expect(screen.getByText('YAPP+ 앱에 로그인한 후 모임을 확인할 수 있어요.')).toBeVisible();
}, 30000);

it.each([
  'missing',
  'preview-study/certifications/missing',
  'weekly/certifications/post-5',
  'preview-study/certifications/post-6/edit',
])('유효하지 않은 소모임 경로 %s에서 목록 복귀를 제공한다', async (path) => {
  window.history.replaceState({}, '', `/dev/moim/studies/${path}`);
  renderStack();
  const link = await screen.findByRole('link', { name: '모임 목록으로' }, { timeout: 10000 });
  expect(link).toHaveAttribute('href', expect.stringMatching(/^\/dev\/moim\/?$/));
});

it('소모임 필터에서 참여자 명단을 열고 활동 탭을 거쳐 원래 목록으로 돌아온다', async () => {
  const roster = holdResponse();
  const loadParticipants = vi.fn<() => Promise<Response>>(async () => {
    await roster.ready;

    return HttpResponse.json({ ...gathering, participants });
  });
  const activity = holdResponse();
  const loadActivity = vi.fn<() => Promise<Response>>(async () => {
    await activity.ready;

    return HttpResponse.json({
      ...fakeGatheringActivityResponse(),
      weeks: [{ week: 1, completed: false }],
      items: [],
      canWrite: true,
      nextCursor: null,
    });
  });
  server.use(
    http.get(`${apiBaseUrl}/api/gatherings`, ({ request }) =>
      HttpResponse.json({
        items: [
          {
            ...gathering,
            title:
              new URL(request.url).searchParams.get('filter') === 'ALL'
                ? '전체 목록'
                : gathering.title,
            type: 'GATHERING',
            recruitmentStatus: 'CLOSED',
            recruitmentClosesAt: '2026-12-20T15:00:00Z',
            status: 'ACTIVE',
            startDate: '2026-12-21',
            endDate: '2027-02-28',
          },
        ],
        nextCursor: null,
      }),
    ),
    http.get(participantUrl, loadParticipants),
    http.get(activityUrl, loadActivity),
  );
  window.history.replaceState({}, '', '/dining?tab=moim');
  renderStack({ native: true, staleTime: 30000 });
  const user = userEvent.setup();
  await screen.findByRole('button', { name: /전체 목록/ }, { timeout: 10000 });
  await user.click(screen.getByRole('radio', { name: '소모임' }));
  await user.click(await screen.findByRole('button', { name: /웹 스터디/ }));

  try {
    expect(
      await screen.findByRole('region', { name: '소모임을 불러오고 있어요', busy: true }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
  } finally {
    roster.release();
  }
  const detail = within(await waitForTopHeading(gathering.title));
  expect(window.location.pathname).toBe('/gatherings/7');
  expect(loadParticipants).toHaveBeenCalledTimes(1);
  expect(detail.getByText('참여자 3 / 6명')).toBeVisible();
  expect(detail.queryByText(/모집|문의/)).not.toBeInTheDocument();
  const rows = detail.getAllByRole('listitem');
  expect(rows.map((row) => row.textContent)).toEqual(['김야뿌Web', '김야뿌29기모임장', '이야뿌']);
  expect(loadActivity).not.toHaveBeenCalled();
  await user.click(detail.getByRole('tab', { name: '활동 인증' }));

  try {
    const loading = await detail.findByRole('region', { name: '활동 기록을 불러오고 있어요' });
    expect(loading).toHaveAttribute('aria-busy', 'true');
  } finally {
    activity.release();
  }
  expect(await detail.findByText('아직 등록된 활동 인증이 없어요.')).toBeVisible();
  expect(detail.getByRole('button', { name: '인증하기' })).toBeEnabled();
  expect(detail.getByRole('listitem')).toHaveTextContent('이번 주 1주차 활동 인증 대기');
  await waitFor(() => expect(window.location.search).toBe('?tab=activity'));
  act(() => window.history.back());
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe('/dining?tab=moim'),
  );
  await waitFor(() => expect(screen.getByRole('radio', { name: '소모임' })).toBeChecked());
}, 20000);

it('활동 순서와 첫 페이지 요약을 보존하고 재조회 후 완료 상태를 갱신한다', async () => {
  const user = userEvent.setup();
  const first = certification(3, 2, null, null);
  const requests: (string | null)[] = [];
  let refreshed = false;
  let denied = false;
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      requests.push(cursor);

      if (denied) {
        return new HttpResponse(null, { status: 403 });
      }

      if (cursor && requests.length === 2) {
        return new HttpResponse(null, { status: 503 });
      }
      const last = certification(1, 1, '이야뿌', '이전 주 기록');
      let items = [first];

      if (refreshed) {
        items = [last];
      } else if (cursor) {
        items = [first, certification(2, 2, '김야뿌', '같은 주 기록'), last];
      }

      return HttpResponse.json({
        ...fakeGatheringActivityResponse(),

        // 추가 페이지의 요약과 권한으로 화면 전체를 덮어쓰지 않습니다.
        weeks: [
          { week: 1, completed: true },
          { week: 2, completed: !cursor && !refreshed },
        ],
        canWrite: cursor !== null,
        items,
        nextCursor: cursor || refreshed ? null : 'page-2',
      });
    }),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true });
  const post = await screen.findByRole(
    'article',
    { name: '탈퇴 사용자님의 활동 인증' },
    { timeout: 10000 },
  );
  expect(
    within(post)
      .getAllByAltText(/활동 인증 사진/)
      .map((image) => image.getAttribute('src')),
  ).toEqual(first.photoPreviewUrls.slice(0, 2));
  expect(within(post).getByText('+3')).toBeVisible();
  expect(within(post).getByText('12.21 (월) 00:30')).toBeVisible();
  expect(within(post).queryByRole('paragraph')).not.toBeInTheDocument();
  expect(post.querySelector('[src^="photo/"]')).toBeNull();
  expect(within(post).getByRole('button', { name: /상세 보기/ })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: '활동 인증 더 보기' }));
  expect(await screen.findByText('활동 인증을 더 불러오지 못했어요.')).toBeVisible();
  expect(post).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('이전 주 기록')).toBeVisible();
  expect(requests).toEqual([null, 'page-2', 'page-2']);
  expect(screen.getAllByRole('heading', { level: 3 }).map((item) => item.textContent)).toEqual([
    '2주차',
    '1주차',
  ]);
  expect(
    screen
      .getAllByRole('article', { name: /님의 활동 인증/ })
      .map((item) => item.getAttribute('aria-label')),
  ).toEqual(['탈퇴 사용자님의 활동 인증', '김야뿌님의 활동 인증', '이야뿌님의 활동 인증']);
  expect(activityWeekLabels()).toEqual(['1주 활동 인증 완료', '2주 활동 인증 완료']);
  expect(screen.queryByRole('button', { name: '인증하기' })).not.toBeInTheDocument();
  refreshed = true;
  pullToRefresh(screen.getByRole('heading', { name: gathering.title }));
  await waitFor(() =>
    expect(activityWeekLabels()).toEqual(['1주 활동 인증 완료', '2주 활동 인증 없음']),
  );
  expect(screen.queryByRole('heading', { name: '2주차' })).not.toBeInTheDocument();
  expect(requests).toEqual([null, 'page-2', 'page-2', null]);
  denied = true;
  await act(() =>
    queryClient.refetchQueries({ queryKey: read2InfiniteQueryKey({ path: { gatheringId: '7' } }) }),
  );
  expect(await screen.findByText('활동 기록을 볼 권한이 없어요')).toBeVisible();
  expect(screen.queryByText('이전 주 기록')).not.toBeInTheDocument();
}, 15000);

it('여러 글의 미리보기 실패를 한 번에 갱신하고 재실패한 글만 사진 수로 대체한다', async () => {
  const response = holdResponse();
  const readDetail = vi.fn<() => Response>(() => new HttpResponse(null, { status: 404 }));
  let count = 0;
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(`${apiBaseUrl}/api/gatherings/7/posts/:postId`, readDetail),
    http.get(activityUrl, async () => {
      count += 1;
      const version = count;

      if (version === 2) {
        await response.ready;
      }

      return HttpResponse.json({
        ...fakeGatheringActivityResponse(),
        weeks: [{ week: 1, completed: true }],
        canWrite: false,
        items: [1, 2].map((id) => ({
          ...certification(id, 1, `작성자${id}`, '인증 본문'),
          photoPreviewUrls: [1, 2, 3].map(
            (index) => `https://images.example.com/${version}/${id}/${index}.jpg`,
          ),
        })),
        nextCursor: null,
      });
    }),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true });
  const first = within(
    await screen.findByRole('article', { name: '작성자1님의 활동 인증' }, { timeout: 10000 }),
  );
  const second = within(screen.getByRole('article', { name: '작성자2님의 활동 인증' }));

  // JSDOM은 실제 이미지 요청을 실행하지 않으므로 브라우저 로드 오류를 직접 전달합니다.
  try {
    fireEvent.error(first.getByAltText('활동 인증 사진 1'));
    fireEvent.error(second.getByAltText('활동 인증 사진 2'));
    await waitFor(() => expect(count).toBe(2));
  } finally {
    response.release();
  }
  expect(await first.findByAltText('활동 인증 사진 1')).toHaveAttribute(
    'src',
    'https://images.example.com/2/1/1.jpg',
  );
  fireEvent.error(first.getByAltText('활동 인증 사진 1'));
  expect(first.getByText('사진 5장')).toBeVisible();
  expect(first.getByRole('button', { name: /상세 보기/ })).toBeEnabled();
  expect(second.getByText('+3')).toBeVisible();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(count).toBe(2);
  expect(readDetail).not.toHaveBeenCalled();
}, 15000);

it('활동 시작 전에는 안내를 표시하고 참여자 탭은 유지한다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, () =>
      HttpResponse.json({ code: 'GATHERING_ACTIVITY_NOT_STARTED', message: null }, { status: 409 }),
    ),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true });
  expect(
    await screen.findByText('아직 활동이 시작되지 않았어요.', {}, { timeout: 10000 }),
  ).toBeVisible();
  await user.click(screen.getByRole('tab', { name: '참여자' }));
  expect(screen.getByText('참여자 3 / 6명')).toBeVisible();
}, 15000);

it('실제 상세에 직접 진입하면 빈 명단도 표시하고 헤더로 모임 탭에 돌아간다', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(participantUrl, () =>
      HttpResponse.json({ ...gathering, participantCount: 0, participants: [] }),
    ),
    http.get(`${apiBaseUrl}/api/gatherings`, () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
  );
  window.history.replaceState({}, '', '/gatherings/7');
  renderStack({ native: true });
  const detail = within(await waitForTopHeading(gathering.title));
  expect(detail.getByText('참여자 0 / 6명')).toBeVisible();
  expect(detail.queryByRole('listitem')).not.toBeInTheDocument();
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  expect(await screen.findByText('아직 모임이 없어요.')).toBeVisible();
  expect(window.location.pathname + window.location.search).toBe('/dining?tab=moim');
}, 15000);

it.each(['0', '-1', 'preview-study', '9007199254740992'])(
  '소모임 ID %s를 서버에 전달하고 조회 실패를 처리한다',
  async (id) => {
    const request = vi.fn<() => Response>(() => new HttpResponse(null, { status: 404 }));
    server.use(http.get(`${apiBaseUrl}/api/gatherings/:id/participants`, request));
    window.history.replaceState({}, '', `/gatherings/${id}`);
    renderStack({ native: true });
    expect(
      await screen.findByRole('button', { name: '모임 목록으로' }, { timeout: 10000 }),
    ).toBeVisible();
    expect(request).toHaveBeenCalledOnce();
  },
);

it.each([400, 404])('상세 조회 %i는 모임 목록 복귀를 제공한다', async (status) => {
  server.use(http.get(participantUrl, () => new HttpResponse(null, { status })));
  window.history.replaceState({}, '', '/gatherings/7');
  renderStack({ native: true });
  expect(await screen.findByText('소모임을 찾을 수 없어요')).toBeVisible();
  expect(screen.getByRole('button', { name: '모임 목록으로' })).toBeVisible();
});

it.each([
  [403, '소모임을 볼 권한이 없어요'],
  [503, '소모임을 불러오지 못했어요'],
] as const)('상세 조회 %i 이후 수동으로 다시 확인한다', async (status, title) => {
  const user = userEvent.setup();
  server.use(
    http.get(participantUrl, () => new HttpResponse(null, { status }), { once: true }),
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
  );
  window.history.replaceState({}, '', '/gatherings/7');
  renderStack({ native: true });
  expect(await screen.findByText(title)).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('모임장')).toBeVisible();
});

it('기존 명단의 일시적인 조회 실패는 유지하고 삭제가 확인되면 숨긴다', async () => {
  let status = 200;
  server.use(
    http.get(participantUrl, () =>
      status === 200
        ? HttpResponse.json({ ...gathering, participants })
        : new HttpResponse(null, { status }),
    ),
  );
  window.history.replaceState({}, '', '/gatherings/7');
  const { queryClient } = renderStack({ native: true });
  await screen.findByText('모임장');
  const refresh = () =>
    queryClient.refetchQueries({ queryKey: participants1QueryKey({ path: { gatheringId: '7' } }) });
  status = 503;
  await act(refresh);
  expect(screen.getByText('모임장')).toBeVisible();
  status = 404;
  await act(refresh);
  expect(await screen.findByText('소모임을 찾을 수 없어요')).toBeVisible();
  expect(screen.queryByText('모임장')).not.toBeInTheDocument();
});

it('다른 회원의 인증 글을 당기면 본문과 댓글만 갱신하고 입력 초안을 유지한다', async () => {
  const user = userEvent.setup();
  const activity = mockActivity();
  openPostWithComments();
  const body = await screen.findByText('인증 본문', {}, { timeout: 10000 });
  await screen.findByText('인증 댓글');
  const input = screen.getByRole('textbox', { name: '댓글 작성' });
  await user.type(input, '초안');
  const before = activity.mock.calls.length;
  server.use(
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, body: '갱신한 본문' })),
    http.get(commentsUrl, () =>
      HttpResponse.json({ items: [{ ...comment, body: '갱신한 댓글' }], nextCursor: null }),
    ),
  );
  const header = screen.getByRole('banner', { name: '활동 인증' });
  expect(header.closest('[data-ptr-state]')).toBeNull();
  pullToRefresh(body);
  expect(await screen.findByText('갱신한 본문')).toBeVisible();
  expect(await screen.findByText('갱신한 댓글')).toBeVisible();
  expect(activity).toHaveBeenCalledTimes(before);
  expect(input).toHaveValue('초안');
}, 15000);

it.each([20, 21])(
  '댓글 %i건은 전체 수를 유지하고 마지막 커서에서 멈춘다',
  async (count) => {
    const user = userEvent.setup();
    mockActivity();
    const cursors: (string | null)[] = [];
    const items = Array.from({ length: 20 }, (_, index) => ({
      ...comment,
      id: 21 - index,
      body: `댓글 본문 ${21 - index}`,
    }));
    server.use(
      http.get(commentsUrl, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        cursors.push(cursor);

        return HttpResponse.json(
          cursor
            ? { items: [items[19], comment], nextCursor: null }
            : { items, nextCursor: count === 20 ? null : 'older' },
        );
      }),
    );
    openPostWithComments(count);
    const section = within(await screen.findByRole('region', { name: '댓글' }, { timeout: 10000 }));
    expect(section.getByRole('heading')).toHaveTextContent(`댓글 ${count}`);
    expect(section.getAllByRole('listitem')).toHaveLength(20);

    if (count === 21) {
      await user.click(screen.getByRole('button', { name: '이전 댓글 더 보기' }));
      await section.findByText('인증 댓글');
    }
    const rows = section.getAllByRole('listitem');
    expect(rows).toHaveLength(count);
    expect(rows[0]).toHaveTextContent('댓글 본문 21');
    expect(rows[19]).toHaveTextContent('댓글 본문 2');
    expect(screen.queryByRole('button', { name: '이전 댓글 더 보기' })).not.toBeInTheDocument();
    expect(cursors).toEqual(count === 20 ? [null] : [null, 'older']);
  },
  15000,
);

it('인증 글 조회 중 뒤로가기를 제공하고 댓글을 기다리는 동안 본문을 유지한다', async () => {
  mockActivity();
  const post = holdResponse();
  const comments = holdResponse();
  server.use(
    http.get(postUrl, async () => {
      await post.ready;

      return HttpResponse.json(postDetail);
    }),
    http.get(commentsUrl, async () => {
      await comments.ready;

      return HttpResponse.json({ items: [comment], nextCursor: null });
    }),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });

  try {
    const loading = await screen.findByRole(
      'region',
      { name: '활동 인증을 불러오고 있어요', busy: true },
      { timeout: 10000 },
    );
    const header = within(screen.getByLabelText('활동 인증', { selector: 'header' }));
    expect(header.getByRole('button', { name: '뒤로가기' })).toBeEnabled();
    post.release();
    expect(
      await screen.findByRole('region', { name: '댓글을 불러오고 있어요', busy: true }),
    ).toBeVisible();
    expect(loading).not.toBeInTheDocument();
    expect(screen.getByText('인증 본문')).toBeVisible();
    expect(screen.queryByText('아직 댓글이 없어요.')).not.toBeInTheDocument();
  } finally {
    post.release();
    comments.release();
  }
  expect(await screen.findByText('인증 댓글')).toBeVisible();
  expect(screen.queryByRole('region', { name: '댓글을 불러오고 있어요' })).not.toBeInTheDocument();
}, 15000);

it('댓글 최초 실패 시 본문과 사진을 유지하고 재시도 성공 후에만 빈 상태를 표시한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  server.use(
    http.get(commentsUrl, () => new HttpResponse(null, { status: 503 }), { once: true }),
    http.get(commentsUrl, () => HttpResponse.json({ items: [], nextCursor: null })),
  );
  openPostWithComments(0);
  await screen.findByText('댓글을 불러오지 못했어요');
  expect(screen.getByText('인증 본문')).toBeVisible();
  expect(screen.getByRole('button', { name: /1번째 사진 크게 보기/ })).toBeVisible();
  expect(screen.queryByText('아직 댓글이 없어요.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 댓글이 없어요.')).toBeVisible();
});

it.each([400, 503])(
  '이전 댓글 조회 실패(%i)는 목록을 보존하고 잘못된 커서만 초기화한다',
  async (status) => {
    const user = userEvent.setup();
    mockActivity();
    const cursors: (string | null)[] = [];
    server.use(
      http.get(commentsUrl, ({ request }) => {
        cursors.push(new URL(request.url).searchParams.get('cursor'));

        if (cursors.length === 2) {
          return new HttpResponse(null, { status });
        }

        return HttpResponse.json(
          cursors.length === 1
            ? { items: [comment], nextCursor: 'older' }
            : { items: [{ ...comment, id: 2, body: '다시 받은 댓글' }], nextCursor: null },
        );
      }),
    );
    openPostWithComments(2);
    await user.click(await screen.findByRole('button', { name: '이전 댓글 더 보기' }));
    await screen.findByText('이전 댓글을 불러오지 못했어요.');
    expect(screen.getByText('인증 댓글')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    await screen.findByText('다시 받은 댓글');
    expect(cursors).toEqual([null, 'older', status === 400 ? null : 'older']);
  },
);

it('글을 바꾸면 이전 댓글과 권한을 지우고 새 글의 댓글만 표시한다', async () => {
  mockActivity();
  const other = `${apiBaseUrl}/api/gatherings/7/posts/4`;
  server.use(
    http.get(other, () => HttpResponse.json({ ...postDetail, id: 4 })),
    http.get(`${other}/comments`, () =>
      HttpResponse.json({
        items: [{ ...comment, body: '다른 글의 댓글', canEdit: false, canDelete: false }],
        nextCursor: null,
      }),
    ),
  );
  const { actions } = openPostWithComments();
  await screen.findByText('인증 댓글');
  expect(screen.getByRole('button', { name: /댓글 수정/ })).toBeEnabled();
  expect(screen.getByRole('button', { name: /댓글 삭제/ })).toBeEnabled();
  await act(() =>
    actions.replace('StudyCertDetail', { gatheringId: '7', postId: '4' }, { animate: false }),
  );
  expect(await screen.findByText('다른 글의 댓글')).toBeVisible();
  expect(screen.queryByText('인증 댓글')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /댓글 수정/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /댓글 삭제/ })).toBeDisabled();
});

it.each([403, 404])(
  '댓글 추가 조회가 %i이면 이전 댓글을 숨기고 권한과 삭제를 구분한다',
  async (status) => {
    const user = userEvent.setup();
    mockActivity();
    server.use(
      http.get(commentsUrl, () => HttpResponse.json({ items: [comment], nextCursor: 'older' }), {
        once: true,
      }),
      http.get(commentsUrl, () => new HttpResponse(null, { status })),
    );
    openPostWithComments(2);
    await user.click(await screen.findByRole('button', { name: '이전 댓글 더 보기' }));
    await screen.findByText(
      status === 403 ? '댓글을 볼 권한이 없어요' : '인증 글을 찾을 수 없어요',
    );
    expect(screen.queryByText('인증 본문') !== null).toBe(status === 403);
    expect(screen.queryByText('인증 댓글')).not.toBeInTheDocument();
  },
);

it('작성할 수 없는 활동 목록에서도 인증 상세를 열고 돌아와 다시 조회한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, staleTime: 30000 });
  const open = await screen.findByRole(
    'button',
    { name: /김야뿌님의 활동 인증 상세 보기/ },
    { timeout: 10000 },
  );
  await user.click(open);
  expect(await screen.findByText('인증 본문')).toBeVisible();
  expect(await screen.findByText('인증 댓글')).toBeVisible();
  expect(window.location.pathname).toBe(postPath);
  expect(screen.getByRole('button', { name: '좋아요 4', pressed: true })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /내 활동 인증 관리/ })).not.toBeInTheDocument();
  act(() => window.history.back());
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe('/gatherings/7?tab=activity'),
  );
  await user.click(await screen.findByRole('button', { name: /김야뿌님의 활동 인증 상세 보기/ }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
}, 15000);

const likeUrl = `${postUrl}/likes/me`;

async function toggleLike(button: HTMLElement, beforeRequest?: () => void) {
  await waitFor(() => expect(button).toBeEnabled());
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

  // 조회 상태 알림은 디바운스 시계와 별도로 전달합니다.
  notifyManager.setScheduler(queueMicrotask);

  try {
    // 가짜 시계를 진행하는 동안 userEvent의 내부 대기 없이 버튼을 활성화합니다.
    act(() => button.click());

    if (beforeRequest) {
      await act(() => vi.advanceTimersByTimeAsync(249));
      beforeRequest();
    }

    await act(() => vi.advanceTimersByTimeAsync(beforeRequest ? 1 : 250));
  } finally {
    vi.useRealTimers();
    notifyManager.setScheduler(defaultScheduler);
  }
}

it('비멤버의 연속 탭을 막고 좋아요 추가·취소 결과를 목록과 재진입한 상세에 반영한다', async () => {
  let result = { likedByMe: false, likeCount: 2 };
  const pending = holdResponse();
  const add = vi.fn<() => Promise<Response>>(async () => {
    await pending.ready;
    result = { likedByMe: true, likeCount: 8 };

    return HttpResponse.json(result);
  });
  const remove = vi.fn<() => Response>(() => {
    // 다른 기기에서 먼저 취소한 경우도 응답의 현재 집계를 그대로 쓴다.
    result = { likedByMe: false, likeCount: 8 };

    return HttpResponse.json(result);
  });
  const activity = mockActivity(() => result);
  server.use(
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, ...result })),
    http.put(likeUrl, add),
    http.delete(likeUrl, remove),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, staleTime: 30000 });
  const user = userEvent.setup();
  const open = async () =>
    user.click(
      await screen.findByRole(
        'button',
        { name: /김야뿌님의 활동 인증 상세 보기/ },
        { timeout: 10000 },
      ),
    );
  await open();
  const button = await screen.findByRole('button', { name: '좋아요 2', pressed: false });
  await toggleLike(button, () => {
    expect(button).toBeDisabled();
    act(() => button.click());
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAccessibleName('좋아요 3');
    expect(add).not.toHaveBeenCalled();
  });
  pending.release();
  await waitFor(() => expect(button).toHaveAccessibleName('좋아요 8'));
  expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(add).toHaveBeenCalledTimes(1);
  act(() => window.history.back());
  const post = await screen.findByRole('article', { name: '김야뿌님의 활동 인증' });
  expect(within(post).getByText('목록 본문')).toBeInTheDocument();
  await waitFor(() => expect(post).toHaveTextContent(/좋아요\s*8/));
  expect(activity).toHaveBeenCalled();
  await open();
  await toggleLike(await screen.findByRole('button', { name: '좋아요 8', pressed: true }));
  expect(await screen.findByRole('button', { name: '좋아요 8', pressed: false })).toBeEnabled();
  expect(remove).toHaveBeenCalledTimes(1);
});

it('상세를 닫은 뒤 받은 좋아요 결과도 활동 목록의 해당 페이지와 글에만 반영한다', async () => {
  const user = userEvent.setup();
  let count = 2;
  const pending = holdResponse();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, ({ request }) => {
      const next = new URL(request.url).searchParams.has('cursor');

      return HttpResponse.json({
        weeks: [{ week: 2, completed: true }],
        items: [
          next
            ? { ...certification(3, 2, '김야뿌', '대상 글'), likeCount: count }
            : certification(4, 2, '이야뿌', '다른 글'),
        ],
        canWrite: false,
        nextCursor: next ? null : 'second',
      });
    }),
    http.get(postUrl, read),
    http.delete(likeUrl, async () => {
      await pending.ready;
      count = 9;

      return HttpResponse.json({ likedByMe: false, likeCount: 9 });
    }),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, staleTime: 30000 });
  await user.click(await screen.findByRole('button', { name: '활동 인증 더 보기' }));
  await user.click(await screen.findByRole('button', { name: /김야뿌님의 활동 인증 상세 보기/ }));
  await toggleLike(await screen.findByRole('button', { name: '좋아요 4' }));
  act(() => window.history.back());
  await waitFor(() => expect(screen.queryByText('인증 본문')).not.toBeInTheDocument());
  pending.release();
  const target = screen.getByRole('article', { name: '김야뿌님의 활동 인증' });
  const other = screen.getByRole('article', { name: '이야뿌님의 활동 인증' });
  expect(within(target).getByText('대상 글')).toBeInTheDocument();
  await waitFor(() => expect(target).toHaveTextContent(/좋아요\s*9/));
  expect(within(other).getByText('다른 글')).toBeInTheDocument();
  expect(other).toHaveTextContent(/좋아요\s*2/);
  expect(read).toHaveBeenCalledOnce();
});

it('좋아요 변경이 마감되면 상세와 선택을 유지하고 스낵바로 안내한다', async () => {
  mockActivity();
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail)),
    http.delete(likeUrl, () => new HttpResponse(null, { status: 409 })),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  await toggleLike(await screen.findByRole('button', { name: '좋아요 4', pressed: true }));
  expect(await screen.findByText('현재 좋아요를 변경할 수 없는 소모임이에요.')).toBeVisible();
  expect(screen.getByText('인증 본문')).toBeVisible();
  expect(screen.getByRole('button', { name: '좋아요 4', pressed: true })).toBeEnabled();
});

it.each([403, 404])('좋아요 %i이면 권한을 다시 확인하거나 삭제된 글을 숨긴다', async (status) => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => new HttpResponse(null, { status }));
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail), { once: true }),
    http.get(postUrl, read),
    http.delete(likeUrl, () => new HttpResponse(null, { status })),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  await toggleLike(await screen.findByRole('button', { name: '좋아요 4' }));
  expect(
    await screen.findByText(
      status === 403 ? '활동 인증을 볼 권한이 없어요' : '인증 글을 찾을 수 없어요',
    ),
  ).toBeVisible();
  expect(screen.queryByText('인증 본문')).not.toBeInTheDocument();
  expect(read).toHaveBeenCalledTimes(status === 403 ? 1 : 0);

  if (status === 404) {
    await user.click(screen.getByRole('button', { name: '활동 목록으로' }));
  } else {
    act(() => window.history.back());
  }
  expect(await screen.findByText('목록 본문')).toBeVisible();
});

it.each(['통신 오류', '503'])(
  '좋아요 %s 후 결과를 확인할 때까지 변경을 막고 조회만 재시도한다',
  async (failure) => {
    const user = userEvent.setup();
    mockActivity();
    const remove = vi.fn<() => Response>(() =>
      failure === '503' ? new HttpResponse(null, { status: 503 }) : HttpResponse.error(),
    );
    server.use(
      http.get(postUrl, () => HttpResponse.json(postDetail), { once: true }),
      http.get(postUrl, () => new HttpResponse(null, { status: 503 }), { once: true }),
      http.get(postUrl, () => HttpResponse.json({ ...postDetail, likedByMe: false, likeCount: 3 })),
      http.delete(likeUrl, remove),
    );
    window.history.replaceState({}, '', postPath);
    renderStack({ native: true });
    await toggleLike(await screen.findByRole('button', { name: '좋아요 4' }));
    const retry = await screen.findByRole('button', { name: '좋아요 상태 다시 확인' });
    expect(screen.getByRole('button', { name: '좋아요 4', pressed: true })).toBeDisabled();
    await user.click(retry);
    expect(await screen.findByRole('button', { name: '좋아요 3', pressed: false })).toBeEnabled();
    expect(remove).toHaveBeenCalledTimes(1);
  },
);

it('사진 실패 시 상세를 한 번 다시 조회하고 반복 실패를 안내한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const refresh = holdResponse();
  const read = vi.fn<() => Promise<Response>>(async () => {
    if (read.mock.calls.length === 2) {
      await refresh.ready;
    }

    return HttpResponse.json(postDetail);
  });
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  fireEvent.error(within(first).getByAltText(''));

  try {
    expect(
      await screen.findByRole('region', { name: '활동 인증을 불러오고 있어요', busy: true }),
    ).toBeVisible();
  } finally {
    refresh.release();
  }
  const refreshed = await screen.findByRole('button', { name: /1번째 사진 크게 보기/ });
  fireEvent.error(within(refreshed).getByAltText(''));
  expect(await screen.findByText('사진을 불러오지 못했어요')).toBeVisible();
  expect(read).toHaveBeenCalledTimes(2);
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
  expect(await screen.findByText('인증 본문')).toBeVisible();
});

it('사진 주소 재조회가 실패하면 오류를 표시하고 사용자가 다시 조회할 수 있다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  server.use(http.get(postUrl, () => new HttpResponse(null, { status: 503 }), { once: true }));
  fireEvent.error(within(first).getByAltText(''));
  expect(await screen.findByText('사진을 불러오지 못했어요')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('인증 본문')).toBeVisible();
  expect(read).toHaveBeenCalledTimes(2);
});

it('실패했던 사진이 로드된 뒤 새로운 오류는 다시 한 번 자동 조회한다', async () => {
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  fireEvent.error(within(first).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  const freshFirst = await screen.findByRole('button', { name: /1번째 사진 크게 보기/ });
  fireEvent.load(within(freshFirst).getByAltText(''));
  const second = screen.getByRole('button', { name: /2번째 사진 크게 보기/ });
  fireEvent.error(within(second).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
});

it('다른 사진의 성공으로 실패한 사진의 재조회 제한을 해제하지 않는다', async () => {
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  const first = await screen.findByRole(
    'button',
    { name: /1번째 사진 크게 보기/ },
    { timeout: 10000 },
  );
  fireEvent.error(within(first).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  const second = await screen.findByRole('button', { name: /2번째 사진 크게 보기/ });
  fireEvent.load(within(second).getByAltText(''));
  fireEvent.error(
    within(screen.getByRole('button', { name: /1번째 사진 크게 보기/ })).getByAltText(''),
  );
  expect(await screen.findByText('사진을 불러오지 못했어요')).toBeVisible();
  expect(read).toHaveBeenCalledTimes(2);
});

it('서버가 잘못된 글 ID를 거부하면 활동 목록 복귀를 제공한다', async () => {
  mockActivity();
  const request = vi.fn<() => Response>(() => new HttpResponse(null, { status: 400 }));
  server.use(http.get(`${apiBaseUrl}/api/gatherings/7/posts/:postId`, request));
  window.history.replaceState({}, '', '/gatherings/7/posts/invalid');
  renderStack({ native: true });
  expect(await screen.findByRole('button', { name: '활동 목록으로' })).toBeVisible();
  expect(request).toHaveBeenCalledOnce();
});

it.each([403, 404])('인증 글 재조회가 %i이면 이전 본문과 사진을 숨긴다', async (status) => {
  mockActivity();
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail), { once: true }),
    http.get(postUrl, () => new HttpResponse(null, { status })),
  );
  window.history.replaceState({}, '', postPath);
  const { queryClient } = renderStack({ native: true, staleTime: 30000 });
  await screen.findByText('인증 본문');
  await act(() =>
    queryClient.refetchQueries({
      queryKey: readPostQueryKey({ path: { gatheringId: '7', postId: '3' } }),
    }),
  );
  expect(
    await screen.findByText(
      status === 403 ? '활동 인증을 볼 권한이 없어요' : '인증 글을 찾을 수 없어요',
    ),
  ).toBeVisible();
  expect(screen.queryByText('인증 본문')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /사진 크게 보기/ })).not.toBeInTheDocument();
});

it('요청한 글 ID와 응답이 다르면 활동 목록으로 안내한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  server.use(http.get(postUrl, () => HttpResponse.json({ ...postDetail, id: 4 })));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  await user.click(await screen.findByRole('button', { name: '활동 목록으로' }));
  expect(await screen.findByText('목록 본문')).toBeVisible();
});

it('열린 글의 삭제를 확인하면 활동 목록을 무효화하고 직접 당길 때 갱신한다', async () => {
  const user = userEvent.setup();
  const activity = mockActivity();
  server.use(http.get(postUrl, () => new HttpResponse(null, { status: 404 })));
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  renderStack({ native: true, staleTime: 30000 });
  await user.click(
    await screen.findByRole(
      'button',
      { name: /김야뿌님의 활동 인증 상세 보기/ },
      { timeout: 10000 },
    ),
  );
  await user.click(await screen.findByRole('button', { name: '활동 목록으로' }));
  const restored = await screen.findByText('목록 본문');
  expect(activity).toHaveBeenCalledTimes(1);
  pullToRefresh(restored);
  await waitFor(() => expect(activity).toHaveBeenCalledTimes(2));
}, 15000);

it('좋아요 요청 중 상세를 닫으면 롤백하고 이전 화면에 오류 스낵바를 표시하지 않는다', async () => {
  const user = userEvent.setup();
  const pending = holdResponse();
  const remove = vi.fn<() => Promise<Response>>(async () => {
    await pending.ready;

    return new HttpResponse(null, { status: 503 });
  });
  mockActivity();
  server.use(
    http.get(postUrl, () => HttpResponse.json(postDetail)),
    http.delete(likeUrl, remove),
  );
  window.history.replaceState({}, '', '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true, staleTime: 30000 });
  await user.click(
    await screen.findByRole(
      'button',
      { name: /김야뿌님의 활동 인증 상세 보기/ },
      { timeout: 10000 },
    ),
  );
  await toggleLike(await screen.findByRole('button', { name: '좋아요 4' }));
  await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
  act(() => window.history.back());
  await waitFor(() => expect(window.location.search).toBe('?tab=activity'));
  pending.release();
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(screen.getByText('목록 본문')).toBeVisible();
  expect(
    screen.queryByText('좋아요 요청 중 문제가 발생했어요. 현재 상태를 확인해 주세요.'),
  ).not.toBeInTheDocument();
}, 15000);
