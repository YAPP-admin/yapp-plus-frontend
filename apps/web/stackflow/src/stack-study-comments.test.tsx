/** 소모임 인증 댓글 작성, 수정, 삭제와 화면 이탈 및 경합을 검증합니다. */
import { holdResponse } from '@/shared/testing/hold-response';
import { renderStack, signedIn } from './stack-test-utils';
import {
  postPath,
  postUrl,
  commentsUrl,
  comment,
  postDetail,
  mockActivity,
  openPostWithComments,
} from './stack-study-test-utils';
import { readInfiniteQueryKey } from '@yapp-plus/api/generated';
import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { nativeSessionQueryKey } from '@/features/auth';
import { server } from '@/mocks/server';
import { http, HttpResponse } from 'msw';

it('비멤버도 댓글을 등록하고 응답 전에는 중복 제출을 막으며 성공 후 초안을 비운다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const bodies: unknown[] = [];
  let saved = false;
  server.use(
    http.get(commentsUrl, () =>
      HttpResponse.json({
        items: saved ? [{ ...comment, id: 2, body: '함께해요' }, comment] : [comment],
        nextCursor: null,
      }),
    ),
    http.get(postUrl, () => HttpResponse.json({ ...postDetail, commentCount: saved ? 2 : 1 })),
    http.post(commentsUrl, async ({ request }) => {
      bodies.push(await request.json());
      await gate;
      saved = true;

      return HttpResponse.json(
        { comment: { ...comment, id: 2, body: '함께해요' }, commentCount: 2 },
        { status: 201 },
      );
    }),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, staleTime: 30000 });
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '함께해요');
  const submit = screen.getByRole('button', { name: '댓글 등록' });
  await user.click(submit);
  await waitFor(() => expect(bodies).toHaveLength(1));
  fireEvent.submit(screen.getByRole('form', { name: '댓글 등록' }));
  expect(bodies).toEqual([{ body: '함께해요' }]);
  expect(input).toHaveValue('함께해요');
  release?.();
  await waitFor(() => expect(input).toHaveValue(''));
  expect(await screen.findByText('함께해요')).toBeVisible();
  expect(screen.getByRole('heading', { name: '댓글 2' })).toBeVisible();
  await user.type(input, '함께해요');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  await waitFor(() => expect(bodies).toEqual([{ body: '함께해요' }, { body: '함께해요' }]));
}, 15000);

it('댓글 등록 종료 응답은 초안을 보존하고 재전송을 차단한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const post = vi.fn<() => Response>(() =>
    HttpResponse.json(
      { code: 'GATHERING_COMMENT_CREATE_CLOSED', message: '종료' },
      { status: 409 },
    ),
  );
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '댓글 초안');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(await screen.findByText('종료된 소모임에는 댓글을 작성할 수 없어요')).toBeVisible();
  expect(input).toHaveValue('댓글 초안');
  expect(input).toBeDisabled();
  expect(post).toHaveBeenCalledTimes(1);
});

it('댓글 등록 통신 실패는 초안과 집계를 유지하고 자동 재전송하지 않는다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const post = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '보존할 초안');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(
    await screen.findByText('댓글 등록을 확인하지 못했어요. 댓글 목록을 확인해 주세요.'),
  ).toBeVisible();
  expect(input).toHaveValue('보존할 초안');
  expect(screen.getByRole('heading', { name: '댓글 1' })).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
});

it('댓글 등록 결과가 불명이면 조회 성공 전까지 전송을 막고 조회만 다시 시도한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let reads = 0;
  const post = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(
    http.get(commentsUrl, () => {
      reads += 1;

      return reads === 2
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json({ items: [comment], nextCursor: null });
    }),
    http.post(commentsUrl, post),
  );
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await screen.findByText('인증 댓글');
  await user.type(input, '결과 불명 초안');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  const retry = await screen.findByRole('button', { name: '다시 확인' });
  expect(input).toBeDisabled();
  expect(input).toHaveValue('결과 불명 초안');
  await user.click(retry);
  await waitFor(() => expect(input).toBeEnabled());
  expect(post).toHaveBeenCalledTimes(1);
  expect(reads).toBe(3);
}, 15000);

it('사진 주소 재조회 중 입력한 댓글 초안을 유지한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const read = vi.fn<() => Response>(() => HttpResponse.json(postDetail));
  server.use(http.get(postUrl, read));
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '사진 확인 중 초안');
  const photo = screen.getByRole('button', { name: /1번째 사진 크게 보기/ });
  fireEvent.error(within(photo).getByAltText(''));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('textbox', { name: '댓글 작성' })).toHaveValue(
    '사진 확인 중 초안',
  );
}, 15000);

it('댓글 등록 도중 계정이 바뀌면 이전 요청 성공을 새 계정 캐시에 반영하지 않는다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const post = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return HttpResponse.json(
      { comment: { ...comment, id: 9, body: '이전 계정의 댓글' }, commentCount: 2 },
      { status: 201 },
    );
  });
  server.use(http.post(commentsUrl, post));
  const { queryClient } = openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '이전 계정의 댓글');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  act(() => {
    void queryClient.setQueryData(nativeSessionQueryKey, {
      ...signedIn,
      session: { ...signedIn.session, userId: 2, sessionId: 'new-account' },
    });
  });
  release?.();
  await waitFor(() => expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue(''));
  expect(screen.queryByText('이전 계정의 댓글')).not.toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: '댓글 1' })).toBeVisible();
}, 15000);

it('같은 렌더에서 두 번 제출해도 댓글 요청을 한 번만 보낸다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const post = vi.fn<() => Promise<Response>>(async () => {
    await gate;

    return HttpResponse.json({ comment: { ...comment, id: 2 }, commentCount: 2 }, { status: 201 });
  });
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '댓글');
  const form = screen.getByRole<HTMLFormElement>('form', { name: '댓글 등록' });
  act(() => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  release?.();
}, 15000);

it('오프라인 상태의 댓글 요청은 재연결 때까지 보류하지 않는다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const post = vi.fn<() => Response>(() => HttpResponse.error());
  server.use(http.post(commentsUrl, post));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await screen.findByText('인증 댓글');
  await user.type(input, '오프라인 초안');

  try {
    act(() => onlineManager.setOnline(false));
    await user.click(screen.getByRole('button', { name: '댓글 등록' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(input).toHaveValue('오프라인 초안');
  } finally {
    act(() => onlineManager.setOnline(true));
  }
}, 15000);

it('댓글 전송 중 사진 재조회가 끝나도 초안과 전송 상태를 유지하고 성공 시 비운다', async () => {
  const user = userEvent.setup();
  mockActivity();
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let saved = false;
  const post = vi.fn<() => Promise<Response>>(async () => {
    await gate;
    saved = true;

    return HttpResponse.json(
      { comment: { ...comment, id: 2, body: '사진과 댓글' }, commentCount: 2 },
      { status: 201 },
    );
  });
  const readPost = vi.fn<() => Response>(() =>
    HttpResponse.json({ ...postDetail, commentCount: saved ? 2 : 1 }),
  );
  server.use(
    http.get(postUrl, readPost),
    http.get(commentsUrl, () =>
      HttpResponse.json({
        items: saved ? [{ ...comment, id: 2, body: '사진과 댓글' }, comment] : [comment],
        nextCursor: null,
      }),
    ),
    http.post(commentsUrl, post),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true });
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '사진과 댓글');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  fireEvent.error(
    within(screen.getByRole('button', { name: /1번째 사진 크게 보기/ })).getByAltText(''),
  );
  await waitFor(() => expect(readPost).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('textbox', { name: '댓글 작성' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue('사진과 댓글');
  release?.();
  await waitFor(() => expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue(''));
  expect(await screen.findByText('사진과 댓글')).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
}, 15000);

it('댓글 등록 중 글을 찾을 수 없으면 안내를 표시하고 화면과 초안을 유지한다', async () => {
  const user = userEvent.setup();
  mockActivity();
  const request = vi.fn<() => Response>(() => new HttpResponse(null, { status: 404 }));
  server.use(http.post(commentsUrl, request));
  openPostWithComments();
  const input = await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 });
  await user.type(input, '남겨둔 댓글');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(await screen.findByText('인증 글을 찾을 수 없어 댓글을 등록하지 못했어요')).toBeVisible();
  expect(screen.getByText('인증 본문')).toBeVisible();
  expect(input).toHaveValue('남겨둔 댓글');
  expect(screen.getByRole('heading', { name: '댓글 1' })).toBeVisible();
  expect(screen.queryByRole('button', { name: '활동 목록으로' })).not.toBeInTheDocument();
  expect(request).toHaveBeenCalledOnce();
}, 15000);

const ownCommentUrl = `${commentsUrl}/1`;

async function startCommentEdit() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: /인증 댓글 댓글 수정$/ }, { timeout: 10000 }),
  );
  const input = screen.getByRole('textbox', { name: '댓글 수정' });
  await user.clear(input);
  await user.type(input, '  수정한 내용  ');

  return input;
}

async function confirmCommentDelete() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: /인증 댓글 댓글 삭제$/ }, { timeout: 10000 }),
  );
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: '삭제' }));
}

it('비멤버의 본인 댓글 수정은 초안을 분리하고 최초 시각과 순서, 집계를 유지한다', async () => {
  const activity = mockActivity();
  const gate = holdResponse();
  const saved = {
    ...comment,
    body: '수정한 내용',
    edited: true,
    editedAt: new Date().toISOString(),
  };
  const bodies: unknown[] = [];
  const patch = async ({ request }: { request: Request }) => {
    bodies.push(await request.json());
    await gate.ready;

    return HttpResponse.json(saved);
  };
  let reads = 0;
  server.use(
    http.patch(ownCommentUrl, patch),
    http.get(commentsUrl, () =>
      HttpResponse.json({
        items: [{ ...comment, id: 2, authorId: 2, body: '다른 댓글' }, reads++ ? saved : comment],
        nextCursor: null,
      }),
    ),
  );
  const { queryClient } = openPostWithComments(2);
  const user = userEvent.setup();
  await user.type(
    await screen.findByRole('textbox', { name: '댓글 작성' }, { timeout: 10000 }),
    '등록 초안',
  );
  const section = within(await screen.findByRole('region', { name: '댓글' }));
  expect(section.getAllByRole('listitem')).toHaveLength(2);
  const before = section.getAllByRole('listitem')[1]?.textContent;
  const calls = activity.mock.calls.length;
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const input = await startCommentEdit();
  const form = screen.getByRole<HTMLFormElement>('form', { name: '댓글 수정' });
  act(() => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await waitFor(() => expect(bodies).toEqual([{ body: '수정한 내용' }]));
  expect(input).toBeDisabled();
  gate.release();
  await screen.findByText('(수정됨)');
  expect(section.getAllByRole('listitem')[1]?.textContent).toBe(
    before?.replace('인증 댓글', '수정한 내용 (수정됨)'),
  );
  expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue('등록 초안');
  expect(section.getByRole('heading')).toHaveTextContent('댓글 2');
  expect(invalidate).toHaveBeenCalledExactlyOnceWith({
    queryKey: readInfiniteQueryKey({ path: { gatheringId: '7', postId: '3' } }),
  });
  expect(activity).toHaveBeenCalledTimes(calls);
  await waitFor(() => expect(reads).toBe(2));
});

it.each([1, 0])('댓글 수가 %i일 때 삭제 204 이후 서버 집계를 그대로 반영한다', async (count) => {
  let deleted = false;
  mockActivity();
  server.use(
    http.delete(ownCommentUrl, () => {
      deleted = true;

      return new HttpResponse(null, { status: 204 });
    }),
    http.get(commentsUrl, () =>
      HttpResponse.json({ items: deleted ? [] : [comment], nextCursor: null }),
    ),
    http.get(postUrl, () =>
      HttpResponse.json({ ...postDetail, commentCount: deleted ? 0 : count }),
    ),
  );
  window.history.replaceState({}, '', postPath);
  renderStack({ native: true, staleTime: 30000 });
  await confirmCommentDelete();
  expect(await screen.findByText('아직 댓글이 없어요.')).toBeVisible();
  expect(await screen.findByRole('heading', { name: '댓글 0' })).toBeVisible();
});

it.each([403, 404, 409])('댓글 수정 %i 오류를 안내하고 수정 초안을 유지한다', async (status) => {
  const user = userEvent.setup();
  mockActivity();
  server.use(http.patch(ownCommentUrl, () => new HttpResponse(null, { status })));
  openPostWithComments();
  const input = await startCommentEdit();
  await user.click(screen.getByRole('button', { name: '댓글 수정 완료' }));
  expect(await screen.findByText('댓글을 수정하지 못했어요')).toBeVisible();
  expect(input).toHaveValue('  수정한 내용  ');
  expect(input).toBeEnabled();
  expect(screen.getByText('인증 댓글')).toBeVisible();
});

it.each([404, 409, '통신'])('댓글 삭제 %s 오류를 안내하고 댓글을 유지한다', async (status) => {
  mockActivity();
  server.use(
    http.delete(ownCommentUrl, () =>
      typeof status === 'number' ? new HttpResponse(null, { status }) : HttpResponse.error(),
    ),
  );
  openPostWithComments();
  await confirmCommentDelete();
  expect(await screen.findByText('댓글을 삭제하지 못했어요')).toBeVisible();
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(screen.getByText('인증 댓글')).toBeVisible();
  expect(screen.getByRole('button', { name: /인증 댓글 댓글 삭제$/ })).toBeEnabled();
});
