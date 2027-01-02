/** 소모임 인증 글 등록, 수정, 삭제와 목록 복귀를 검증합니다. */
import { holdResponse } from '@/shared/testing/hold-response';
import { renderStack, signedIn } from './stack-test-utils';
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
  postDetail,
} from './stack-study-test-utils';
import {
  read2InfiniteQueryKey,
  readPostQueryKey,
  readInfiniteQueryKey,
} from '@yapp-plus/api/generated';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { nativeSessionQueryKey } from '@/features/auth';
import { apiBaseUrl, server } from '@/mocks/server';
import { fakeGatheringActivityResponse } from '@yapp-plus/api/generated/faker';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import { http, HttpResponse } from 'msw';

function setupCertificationDelete(
  detail: boolean,
  status = 204,
  otherPost = false,
  pending?: Promise<void>,
) {
  const mine = { ...certification(3, 2, '김야뿌', '내 인증'), authorId: 1 };
  const other = certification(4, 2, '이야뿌', '다른 인증');
  let deleted = false;
  const remove = vi.fn<(request: Request) => Promise<Response>>(async () => {
    if (pending) {
      await pending;
    }
    deleted = status === 204 || status === 404;

    return new HttpResponse(null, { status });
  });
  const read = vi.fn<() => Response>(() => HttpResponse.json({ ...postDetail, authorId: 1 }));
  const activity = vi.fn<() => Response>(() =>
    HttpResponse.json({
      ...fakeGatheringActivityResponse(),
      weeks: [{ week: 2, completed: !deleted || otherPost }],
      items: [...(deleted ? [] : [mine]), ...(otherPost ? [other] : [])],
      canWrite: !remove.mock.calls.length || ![403, 409].includes(status),
      nextCursor: null,
    }),
  );
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, activity),
    http.get(postUrl, read),
    http.delete(postUrl, ({ request }) => remove(request)),
  );
  window.history.replaceState({}, '', detail ? postPath : '/gatherings/7?tab=activity');
  const { queryClient } = renderStack({ native: true, staleTime: 30000 });

  return { queryClient, remove, read, activity };
}

async function openDeleteDialog() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: '내 활동 인증 관리' }, { timeout: 10000 }),
  );
  await user.click(await screen.findByRole('menuitem', { name: '삭제' }));

  return screen.findByRole('alertdialog');
}

it('목록에서 인증 삭제를 취소하면 요청하지 않고 마지막 글 삭제 후 서버 도장을 표시한다', async () => {
  const user = userEvent.setup();
  const response = holdResponse();
  const { remove } = setupCertificationDelete(false, 204, false, response.ready);
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '취소' }));
  expect(remove).not.toHaveBeenCalled();
  expect(screen.getByText('내 인증')).toBeVisible();
  const confirm = within(await openDeleteDialog()).getByRole('button', { name: '삭제' });

  try {
    await user.dblClick(confirm);
    await waitFor(() => expect(remove).toHaveBeenCalledOnce());
  } finally {
    response.release();
  }
  expect(await screen.findByText('인증 게시물을 삭제했어요')).toBeVisible();
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 대기']));
  expect(screen.queryByText('내 인증')).not.toBeInTheDocument();
  expect(remove).toHaveBeenCalledOnce();
  expect(remove.mock.calls[0]?.[0].body).toBeNull();
  expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity');
}, 15000);

it('인증 상세에서 삭제하면 상세와 댓글을 비우고 다른 글이 남은 활동 탭으로 복귀한다', async () => {
  const user = userEvent.setup();
  const { queryClient, read } = setupCertificationDelete(true, 204, true);
  const path = { gatheringId: '7', postId: '3' };
  const comments = readInfiniteQueryKey({ path });
  const other = readInfiniteQueryKey({ path: { ...path, postId: '4' } });
  queryClient.setQueryData(comments, { pages: [] });
  queryClient.setQueryData(other, { pages: [] });
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  await waitFor(() =>
    expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
  );
  await waitFor(() => expect(screen.queryByText('인증 본문')).not.toBeInTheDocument());
  expect(await screen.findByText('다른 인증')).toBeVisible();
  expect(screen.queryByText('내 인증')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument();
  expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 완료']);
  expect(queryClient.getQueryData(readPostQueryKey({ path }))).toBeUndefined();
  expect(read).toHaveBeenCalledOnce();
  expect(queryClient.getQueryData(comments)).toBeUndefined();
  expect(queryClient.getQueryData(other)).toBeDefined();
  act(() => window.history.back());
  await waitFor(() => expect(location.pathname).toBe('/dining'));
  expect(screen.queryByText('인증 본문')).not.toBeInTheDocument();
}, 15000);

it.each([403, 409])('인증 삭제가 %i이면 권한을 갱신하고 글은 유지한다', async (status) => {
  const user = userEvent.setup();
  const { remove, activity } = setupCertificationDelete(false, status);
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  await waitFor(() => expect(activity).toHaveBeenCalledTimes(2));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument(),
  );
  expect(screen.getByText('내 인증')).toBeVisible();
  expect(remove).toHaveBeenCalledOnce();
});

it('인증 삭제가 404이면 성공으로 안내하지 않고 목록으로 돌아간다', async () => {
  const user = userEvent.setup();
  setupCertificationDelete(true, 404);
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  expect(await screen.findByText('이미 삭제된 인증 게시물이에요.')).toBeVisible();
  await waitFor(() => expect(location.pathname).toBe('/gatherings/7'));
  expect(await screen.findByText('아직 등록된 활동 인증이 없어요.')).toBeVisible();
});

it('인증 삭제 응답이 유실되면 재전송 전 조회만 재시도한다', async () => {
  const user = userEvent.setup();

  // 결과 확인 실패는 오류 경계에서 처리하며 재시도할 수 있다.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { remove, read, queryClient } = setupCertificationDelete(false, 503);
  server.use(http.get(postUrl, () => HttpResponse.error(), { once: true }));
  await user.click(within(await openDeleteDialog()).getByRole('button', { name: '삭제' }));
  await user.click(await screen.findByRole('button', { name: '삭제 결과 다시 확인' }));
  expect(await screen.findByText('인증 게시물이 남아 있어요. 삭제하지 못했어요.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '확인' }));
  expect(await screen.findByText('삭제하지 못했어요. 다시 시도해 주세요.')).toBeVisible();
  expect(read).toHaveBeenCalledOnce();
  expect(remove).toHaveBeenCalledOnce();
  expect(screen.getByText('내 인증')).toBeVisible();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
});

it('인증 삭제 후 활동 재조회만 실패해도 삭제된 글을 숨기고 조회만 다시 시도한다', async () => {
  const user = userEvent.setup();
  const { remove } = setupCertificationDelete(false);
  const dialog = within(await openDeleteDialog());
  server.use(http.get(activityUrl, () => new HttpResponse(null, { status: 503 }), { once: true }));
  await user.click(dialog.getByRole('button', { name: '삭제' }));
  expect(await screen.findByText('활동 기록을 불러오지 못했어요')).toBeVisible();
  const retry = screen.getByRole('button', { name: '다시 시도' });
  expect(screen.queryByText('내 인증')).not.toBeInTheDocument();
  await user.click(retry);
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 대기']));
  expect(remove).toHaveBeenCalledOnce();
});

it('인증 삭제 뒤 연결이 끊겨 상세가 404이면 목록으로 복귀하고 직접 갱신한다', async () => {
  const user = userEvent.setup();
  setupCertificationDelete(true);
  const dialog = within(await openDeleteDialog());
  const lost = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(
    http.delete(postUrl, lost),
    http.get(postUrl, () => new HttpResponse(null, { status: 404 })),
    http.get(activityUrl, () =>
      HttpResponse.json({
        ...fakeGatheringActivityResponse(),
        weeks: [{ week: 2, completed: false }],
        canWrite: true,
        items: [],
        nextCursor: null,
      }),
    ),
  );
  await user.click(dialog.getByRole('button', { name: '삭제' }));
  await user.click(await screen.findByRole('button', { name: /활동 목록으로|삭제된 글 확인/ }));
  await waitFor(() => expect(location.pathname).toBe('/gatherings/7'));
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 완료']));
  pullToRefresh(await screen.findByText('내 인증'));
  await waitFor(() => expect(activityWeekLabels()).toEqual(['이번 주 2주차 활동 인증 대기']));
  expect(lost).toHaveBeenCalledOnce();
});

it('본인 글의 활동 권한 조회가 실패해도 본문은 보여주고 삭제 메뉴는 숨긴다', async () => {
  server.use(
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, authorId: 1 })),
    http.get(activityUrl, () => new HttpResponse(null, { status: 503 })),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  expect(await screen.findByText('인증 본문', {}, { timeout: 10000 })).toBeVisible();
  expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument();
});

it('본인 글의 활동 권한 재조회에 실패하면 캐시된 쓰기 권한으로 삭제 메뉴를 열지 않는다', async () => {
  const { queryClient } = setupCertificationDelete(true);
  expect(
    await screen.findByRole('button', { name: '내 활동 인증 관리' }, { timeout: 10000 }),
  ).toBeVisible();
  server.use(http.get(activityUrl, () => new HttpResponse(null, { status: 503 })));
  await act(() =>
    queryClient.refetchQueries({ queryKey: read2InfiniteQueryKey({ path: { gatheringId: '7' } }) }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument(),
  );
  expect(screen.getByText('인증 본문')).toBeVisible();
});

function setupCertificationEdit(
  path: string,
  {
    authorId = 1,
    canWrite = true,
    body = '인증 본문',
  }: {
    authorId?: number | null;
    canWrite?: boolean;
    body?: string | null;
  } = {},
) {
  const post = { ...postDetail, authorId, body };
  const activity = {
    weeks: [
      { week: 1, completed: true },
      { week: 2, completed: true },
    ],
    items: authorId === null ? [] : [{ ...certification(3, 2, '김야뿌', '목록 본문'), authorId }],
    canWrite,
    nextCursor: null,
  };
  const save = vi.fn<() => Response>(() => new HttpResponse(null, { status: 204 }));
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, () => HttpResponse.json(activity)),
    http.get(postUrl, () => HttpResponse.json(post)),
    http.get(commentsUrl, () => HttpResponse.json({ items: [], nextCursor: null })),
    http.put(postUrl, save),
  );
  window.history.replaceState({}, '', path);
  const { queryClient } = renderStack({ native: true, staleTime: 30000 });

  return { queryClient, save, post, activity };
}

async function openEditFromMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: '내 활동 인증 관리' }, { timeout: 10000 }),
  );
  await user.click(await screen.findByRole('menuitem', { name: '수정' }));

  return screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 });
}

it('인증 수정 · 활동 목록에서 원본을 복원하고 재조회 중 초안을 유지한 뒤 목록으로 돌아간다', async () => {
  const path = '/gatherings/7?tab=activity';
  const user = userEvent.setup();
  const { save, queryClient, post } = setupCertificationEdit(path);
  const form = within(await openEditFromMenu(user));
  expect(location.pathname).toBe(`${postPath}/edit`);
  const body = form.getByRole('textbox');
  expect(body).toHaveValue('인증 본문');
  expect(form.getAllByRole('img').map((img) => img.getAttribute('src'))).toEqual(post.photoUrls);
  const week = form.getByRole('combobox', { name: '주차' });
  expect(week).toHaveTextContent('2주차');
  await user.click(week);
  await user.click(await screen.findByRole('option', { name: '1주차' }));
  await user.clear(body);
  await user.type(body, '새 초안');
  await user.click(form.getByRole('button', { name: '사진 1 삭제' }));
  post.body = '재조회한 본문';
  await act(() =>
    queryClient.refetchQueries({
      queryKey: readPostQueryKey({ path: { gatheringId: '7', postId: '3' } }),
    }),
  );
  expect(body).toHaveValue('새 초안');
  expect(week).toHaveTextContent('1주차');
  expect(form.getByRole('img')).toHaveAttribute('src', post.photoUrls[1]);
  await user.click(form.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(location.pathname + location.search).toBe(path));
  expect(save).not.toHaveBeenCalled();
  expect(screen.queryByDisplayValue('새 초안')).not.toBeInTheDocument();
}, 15000);

it('인증 수정 · 글 상세에서 수정 화면을 열고 저장 없이 상세로 돌아간다', async () => {
  const user = userEvent.setup();
  const { save } = setupCertificationEdit(postPath);
  const form = within(await openEditFromMenu(user));
  expect(location.pathname).toBe(`${postPath}/edit`);
  await user.click(form.getByRole('button', { name: '뒤로가기' }));
  await waitFor(() => expect(location.pathname + location.search).toBe(postPath));
  expect(save).not.toHaveBeenCalled();
}, 15000);

it('인증 수정 · 직접 진입하면 빈 본문을 복원하고 뒤로가기로 글 상세와 활동 탭에 돌아간다', async () => {
  setupCertificationEdit(`${postPath}/edit`, { body: null });
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  expect(form.getByRole('textbox')).toHaveValue('');
  expect(form.getByRole('button', { name: '수정 완료' })).toBeEnabled();
  window.history.back();
  await waitFor(() => expect(location.pathname).toBe(postPath));
  window.history.back();
  await waitFor(() =>
    expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
  );
}, 15000);

it('인증 수정 · 활동 재조회 실패가 반복되어도 작성하던 초안을 유지한다', async () => {
  const { queryClient } = setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 });
  const input = within(form).getByRole('textbox');
  await user.clear(input);
  await user.type(input, '작성 중');

  const readActivity = vi.fn<() => Response>();
  server.use(http.get(activityUrl, readActivity));
  const queryKey = read2InfiniteQueryKey({ path: { gatheringId: '7' } });

  for (const status of [400, 404, 409, 503]) {
    readActivity.mockClear().mockReturnValue(new HttpResponse(null, { status }));
    await act(() => queryClient.refetchQueries({ queryKey }));
    expect(readActivity).toHaveBeenCalledOnce();
    expect(queryClient.getQueryState(queryKey)?.error).toMatchObject({ status });
    const editor = screen.getByRole('form', { name: '인증 수정' });
    expect(within(editor).getByRole('textbox')).toHaveValue('작성 중');
    expect(screen.queryByText('수정할 인증 글을 불러오지 못했어요')).not.toBeInTheDocument();
  }
}, 15000);

it('인증 수정 · 기존 사진을 삭제하고 본문과 주차를 저장한다', async () => {
  const { save } = setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.click(form.getByRole('button', { name: '사진 1 삭제' }));
  await user.clear(form.getByRole('textbox'));
  await user.click(form.getByRole('combobox', { name: '주차' }));
  await user.click(await screen.findByRole('option', { name: '1주차' }));
  const requests: unknown[] = [];
  server.use(
    http.put(postUrl, async ({ request }) => {
      requests.push(await request.json());

      return new HttpResponse(null, { status: 204 });
    }),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  await waitFor(() =>
    expect(requests).toEqual([{ weekNumber: 1, body: null, photoReferences: ['storage/a'] }]),
  );
  await waitFor(() => expect(location.pathname).toBe(postPath));
  expect(save).not.toHaveBeenCalled();
}, 15000);

it('인증 수정 · 저장이 거부되면 본문과 사진 초안을 보존한다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.clear(form.getByRole('textbox'));
  await user.type(form.getByRole('textbox'), '유지할 본문');
  server.use(
    http.put(postUrl, () =>
      HttpResponse.json({ code: 'INVALID_GATHERING_REQUEST', message: '오류' }, { status: 400 }),
    ),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  expect(await form.findByRole('alert')).toHaveTextContent('수정 내용을 확인');
  expect(form.getByRole('textbox')).toHaveValue('유지할 본문');
  expect(form.getAllByRole('img')).toHaveLength(2);
}, 15000);

it('인증 수정 · 새 사진을 예약하고 전송한 참조를 기존 사진 뒤에 저장한다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  const requests: unknown[] = [];
  let authorization: string | null = null;
  server.use(
    http.post(`${postUrl}/photo-uploads`, () =>
      HttpResponse.json(
        {
          reference: 'gathering-post-uploads/new',
          uploadUrl: 'https://storage.test/gathering-post-uploads/new',
          uploadHeaders: { 'Content-Type': 'image/png' },
          uploadExpiresAt: new Date(Date.now() + 300000).toISOString(),
          reservationExpiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
        { status: 201 },
      ),
    ),
    http.put('https://storage.test/gathering-post-uploads/new', ({ request }) => {
      authorization = request.headers.get('authorization');

      return new HttpResponse(null, { status: 200 });
    }),
    http.put(postUrl, async ({ request }) => {
      requests.push(await request.json());

      return new HttpResponse(null, { status: 204 });
    }),
  );
  await user.upload(
    form.getByLabelText('사진 선택'),
    new File(['abc'], 'test.png', { type: 'image/png' }),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  await waitFor(() =>
    expect(requests).toEqual([
      {
        weekNumber: 2,
        body: '인증 본문',
        photoReferences: ['storage/b', 'storage/a', 'gathering-post-uploads/new'],
      },
    ]),
  );
  expect(authorization).toBeNull();
}, 15000);

it('인증 수정 · 서버 내용이 다르면 초안을 보존하고 재시도를 허용한다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.clear(form.getByRole('textbox'));
  await user.type(form.getByRole('textbox'), '저장 결과 확인');
  let calls = 0;
  server.use(
    http.put(postUrl, () => {
      calls += 1;

      return HttpResponse.error();
    }),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  expect(await form.findByRole('alert')).toHaveTextContent('저장된 내용이 달라요');
  expect(form.getByRole('textbox')).toHaveValue('저장 결과 확인');
  expect(form.getByRole('button', { name: '수정 완료' })).toBeEnabled();
  expect(calls).toBe(1);
  server.use(http.put(postUrl, () => new HttpResponse(null, { status: 204 })));
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  await waitFor(() => expect(location.pathname).toBe(postPath));
}, 15000);

it('인증 수정 · 서버 결과를 읽지 못하면 초안을 유지하고 재전송을 막는다', async () => {
  setupCertificationEdit(`${postPath}/edit`);
  const user = userEvent.setup();
  const form = within(await screen.findByRole('form', { name: '인증 수정' }, { timeout: 10000 }));
  await user.clear(form.getByRole('textbox'));
  await user.type(form.getByRole('textbox'), '확인할 초안');
  server.use(
    http.put(postUrl, () => HttpResponse.error()),
    http.get(postUrl, () => new HttpResponse(null, { status: 503 })),
  );
  await user.click(form.getByRole('button', { name: '수정 완료' }));
  expect(await form.findByRole('alert')).toHaveTextContent('수정 결과를 확인하지 못했어요');
  expect(form.getByRole('textbox')).toHaveValue('확인할 초안');
  expect(form.getByRole('button', { name: '수정 완료' })).toBeDisabled();
}, 15000);

const composePath = '/gatherings/7/posts/new';
const createUrl = `${apiBaseUrl}/api/gatherings/7/posts`;

function setupCertificationCreate(path = composePath, canWrite = true) {
  const existing = certification(3, 1, '김야뿌', '기존 인증');
  const activity = {
    weeks: [
      { week: 2, completed: false },
      { week: 1, completed: true },
    ],
    items: [existing],
    canWrite,
    nextCursor: null,
  };
  const read = vi.fn<() => Response>(() => HttpResponse.json(activity));
  const reserve = vi.fn<() => Response>(() =>
    HttpResponse.json(
      {
        reference: 'new-photo',
        uploadUrl: 'https://storage.test/new-photo',
        uploadHeaders: { 'Content-Type': 'image/png' },
        uploadExpiresAt: new Date(Date.now() + 300000).toISOString(),
        reservationExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      },
      { status: 201 },
    ),
  );
  server.use(
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, read),
    http.post(`${apiBaseUrl}/api/gatherings/7/post-photo-uploads`, reserve),
    http.put('https://storage.test/new-photo', () => new HttpResponse(null, { status: 200 })),
  );
  window.history.replaceState({}, '', path);
  const { queryClient } = renderStack({ native: true, staleTime: 30000 });

  return { activity, read, reserve, queryClient };
}

async function fillCertification(user: ReturnType<typeof userEvent.setup>) {
  const form = within(
    await screen.findByRole('region', { name: '소모임 인증 작성' }, { timeout: 10000 }),
  );
  await user.type(form.getByRole('textbox'), '이번 활동');
  expect(form.getByRole('button', { name: '올리기' })).toBeDisabled();
  await user.upload(
    form.getByLabelText('사진 선택'),
    new File(['png'], 'photo.png', { type: 'image/png' }),
  );

  return form;
}

async function confirmCertification(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '올리기' }));
  const dialog = within(
    await screen.findByRole('alertdialog', { name: '인증 게시물을 올릴까요?' }),
  );
  await user.click(dialog.getByRole('button', { name: '올리기' }));
}

it('인증 등록 · 활동 탭에서 완료된 지난 주차에 추가하고 갱신된 두 글을 함께 표시한다', async () => {
  const { activity, reserve } = setupCertificationCreate('/gatherings/7?tab=activity');
  const requests: unknown[] = [];
  const saved = holdResponse();
  server.use(
    http.post(createUrl, async ({ request }) => {
      requests.push(await request.json());
      await saved.ready;
      activity.items.unshift(certification(4, 1, '이야뿌', '새 인증'));

      return HttpResponse.json({ ...postDetail, id: 4, week: 1 }, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '인증하기' }, { timeout: 10000 }));
  const form = await fillCertification(user);
  expect(location.pathname).toBe(composePath);
  const week = form.getByRole('combobox', { name: '주차' });
  expect(week).toHaveTextContent('2주차');
  await user.click(week);
  await user.click(await screen.findByRole('option', { name: '1주차' }));
  await user.click(form.getByRole('button', { name: '올리기' }));
  await user.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: '취소' }),
  );
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(reserve).not.toHaveBeenCalled();
  await confirmCertification(user);

  try {
    await waitFor(() =>
      expect(requests).toEqual([
        { weekNumber: 1, body: '이번 활동', photoReferences: ['new-photo'] },
      ]),
    );
    expect(week).toBeDisabled();
    expect(form.getByRole('button', { name: '올리는 중' })).toBeDisabled();
    expect(reserve).toHaveBeenCalledOnce();
  } finally {
    saved.release();
  }
  expect(await screen.findByText('새 인증')).toBeVisible();
  expect(screen.getByText('기존 인증')).toBeVisible();
  expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity');
}, 15000);

it.each([
  [403, 'GATHERING_POST_CREATE_FORBIDDEN', '지금은 활동 인증을 등록할 수 없어요.'],
  [409, 'GATHERING_POST_CREATE_CLOSED', '지금은 활동 인증을 등록할 수 없어요.'],
  [503, 'GATHERING_UNAVAILABLE', '등록 결과를 확인하지 못했어요. 활동 탭에서 확인해 주세요.'],
] as const)(
  '인증 등록 · 직접 진입 후 %i 응답은 초안을 보존하고 재전송을 막는다',
  async (status, code, message) => {
    const { read } = setupCertificationCreate();
    const save = vi.fn<() => Response>(() => HttpResponse.json({ code }, { status }));
    server.use(http.post(createUrl, save));
    const user = userEvent.setup();
    const form = await fillCertification(user);
    const count = read.mock.calls.length;
    await confirmCertification(user);
    expect(await form.findByText(message)).toBeVisible();
    await waitFor(() => expect(read.mock.calls.length).toBeGreaterThan(count));
    expect(form.getByRole('textbox')).toHaveValue('이번 활동');
    expect(form.getByRole('img')).toBeVisible();
    expect(form.getByRole('button', { name: '올리기' })).toBeDisabled();
    expect(save).toHaveBeenCalledOnce();
    await user.click(form.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() =>
      expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
    );
  },
  15000,
);

it('인증 등록 · 작성 권한이 없으면 직접 진입해도 입력과 사진 예약을 차단한다', async () => {
  const { reserve } = setupCertificationCreate(composePath, false);
  expect(
    await screen.findByText('지금은 활동 인증을 등록할 수 없어요', {}, { timeout: 10000 }),
  ).toBeVisible();
  expect(screen.queryByLabelText('사진 선택')).not.toBeInTheDocument();
  expect(reserve).not.toHaveBeenCalled();
});

it('인증 등록 · 미래 주차 거절 후 허용된 주차를 다시 선택하고 성공한 사진을 재사용한다', async () => {
  const { activity, reserve } = setupCertificationCreate();
  const requests: unknown[] = [];
  server.use(
    http.post(createUrl, async ({ request }) => {
      requests.push(await request.json());

      if (requests.length === 1) {
        activity.weeks = activity.weeks.filter(({ week }) => week === 1);

        return HttpResponse.json({ code: 'GATHERING_POST_FUTURE_WEEK' }, { status: 409 });
      }

      return HttpResponse.json({ ...postDetail, week: 1 }, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  const form = await fillCertification(user);
  await user.clear(form.getByRole('textbox'));
  await confirmCertification(user);
  expect(await form.findByText('선택한 주차를 다시 확인해 주세요.')).toBeVisible();
  await waitFor(() => expect(form.getByRole('button', { name: '올리기' })).toBeDisabled());
  await user.click(form.getByRole('combobox'));
  expect(await screen.findAllByRole('option')).toHaveLength(1);
  await user.click(screen.getByRole('option', { name: '1주차' }));
  await confirmCertification(user);
  await waitFor(() =>
    expect(requests).toEqual(
      [2, 1].map((weekNumber) => ({ weekNumber, body: null, photoReferences: ['new-photo'] })),
    ),
  );
  expect(reserve).toHaveBeenCalledOnce();
}, 15000);

it('인증 등록 · 서버가 사진 참조를 거절하면 해당 초안에서 재예약한다', async () => {
  const { reserve } = setupCertificationCreate();
  const save = vi.fn<() => Response>(() =>
    HttpResponse.json({ code: 'INVALID_GATHERING_PHOTO_UPLOAD' }, { status: 400 }),
  );
  server.use(http.post(createUrl, save));
  const user = userEvent.setup();
  const form = await fillCertification(user);
  await confirmCertification(user);
  await form.findByText('사진을 다시 업로드해 주세요.');
  expect(form.getByRole('textbox')).toHaveValue('이번 활동');
  await confirmCertification(user);
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(reserve).toHaveBeenCalledTimes(2);
}, 15000);

it('인증 등록 · 전송 중 뒤로 가도 완료 응답이 이전 화면의 탐색을 바꾸지 않는다', async () => {
  setupCertificationCreate();
  const response = holdResponse();
  let requestSignal: AbortSignal | undefined;
  server.use(
    http.post(createUrl, async ({ request }) => {
      requestSignal = request.signal;
      await response.ready;

      return HttpResponse.json(postDetail, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  const form = await fillCertification(user);
  await confirmCertification(user);

  try {
    await waitFor(() => expect(requestSignal).toBeDefined());
    await user.click(form.getByRole('button', { name: '뒤로가기' }));
    await waitFor(() =>
      expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity'),
    );
    expect(requestSignal?.aborted).toBe(false);
  } finally {
    response.release();
  }
  await waitFor(() => expect(screen.getByText('기존 인증')).toBeVisible());
  expect(location.pathname + location.search).toBe('/gatherings/7?tab=activity');
}, 15000);

it('인증 등록 · 전송 중 계정이 바뀌면 이전 요청의 완료 결과를 반영하지 않는다', async () => {
  const { queryClient } = setupCertificationCreate();
  const response = holdResponse();
  const post = vi.fn<() => Promise<Response>>(async () => {
    await response.ready;

    return HttpResponse.json(postDetail, { status: 201 });
  });
  server.use(http.post(createUrl, post));
  const user = userEvent.setup();
  await fillCertification(user);
  await confirmCertification(user);
  await waitFor(() => expect(post).toHaveBeenCalledOnce());
  act(() => {
    queryClient.setQueryData(nativeSessionQueryKey, {
      ...signedIn,
      session: { ...signedIn.session, userId: 2, sessionId: 'new-account' },
    });
  });
  await waitFor(() =>
    expect(
      within(screen.getByRole('region', { name: '소모임 인증 작성' })).getByRole('textbox'),
    ).toHaveValue(''),
  );
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  await act(async () => {
    response.release();
    await vi.waitFor(() => expect(post.mock.results[0]?.value).resolves.toBeInstanceOf(Response));
  });
  expect(location.pathname).toBe(composePath);
  expect(invalidate).not.toHaveBeenCalled();
}, 15000);
