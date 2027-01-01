/** 실제 활동 목록에서 등록·삭제 결과와 사진의 수명를 검증합니다. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { studyActivityPostsFixture } from '@/pages/study-detail';
import { DEFAULT_MOIM_SCENARIO } from './moim-preview-scenarios';
import { StudyCertPreview } from './study-cert-preview';
import { MoimPreviewContent } from './moim-preview';

afterEach(() => vi.restoreAllMocks());

const activity = () => within(screen.getByRole('region', { name: '소모임 활동 인증 검수' }));

function setup() {
  const user = userEvent.setup();
  render(<MoimPreviewContent />);
  const start = () => user.click(activity().getByRole('button', { name: '인증하기' }));
  async function submit() {
    await user.click(activity().getByRole('button', { name: '올리기' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: '올리기' }));
  }

  return { user, start, submit };
}

it('이번 주 등록 사진은 작성 종료 후에도 열리며 초기화하면 해제된다', async () => {
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const { user, start, submit } = setup();
  await start();
  expect(activity().getByRole('combobox')).toHaveTextContent('6주차');
  await user.upload(
    activity().getByLabelText('사진 선택'),
    new File(['a'], 'a.png', { type: 'image/png' }),
  );
  await user.type(activity().getByRole('textbox'), '이번 주 새 글');
  await submit();
  expect(await screen.findByText('이번 주 인증을 업로드했어요')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '확인' }));
  expect(activity().getAllByRole('listitem')[5]).toHaveTextContent('6주차 활동 인증 완료');
  const articles = activity().getAllByRole('article');
  expect(articles).toHaveLength(3);
  expect(articles[0]).toHaveTextContent('이번 주 새 글');
  await user.click(activity().getByRole('button', { name: /김야뿌님의 활동 인증 상세 보기/ }));
  const photo = activity().getByRole('button', { name: /활동 인증 사진 1/ });
  const src = within(photo).getByAltText<HTMLImageElement>('').src;
  expect(src).toMatch(/^blob:/);
  expect(revoke).not.toHaveBeenCalledWith(src);
  await user.click(photo);
  expect(screen.getByRole('dialog', { name: '이미지 전체보기' })).toBeVisible();
  await user.keyboard('{Escape}');
  await user.click(activity().getByRole('button', { name: '뒤로가기' }));
  await start();
  expect(activity().getByRole('textbox')).toHaveValue('');
  await user.click(activity().getByRole('button', { name: '뒤로가기' }));
  expect(activity().getByText('이번 주 새 글')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(revoke).toHaveBeenCalledWith(src);
  expect(activity().queryByText('이번 주 새 글')).not.toBeInTheDocument();
});

it('지난 주와 빈 주차에 등록해도 주차 순서를 유지하고 예시를 바꾸면 초기화한다', async () => {
  const { user, start, submit } = setup();
  await user.click(screen.getByRole('radio', { name: '소모임 인증 · 사진 선택' }));

  for (const label of ['5주차', '4주차']) {
    await start();
    await user.click(activity().getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: label }));
    await user.type(activity().getByRole('textbox'), `${label} 새 글`);
    await submit();
    expect(await screen.findByText(`${label} 인증을 업로드했어요`)).toBeVisible();
  }
  const headings = activity().getAllByRole('heading', { level: 3 });
  expect(headings.map((item) => item.textContent)).toEqual(['6주차', '5주차', '4주차']);
  const articles = activity().getAllByRole('article');
  expect(articles).toHaveLength(4);
  expect(articles[1]).toHaveTextContent('5주차 새 글');
  expect(articles[3]).toHaveTextContent('4주차 새 글');
  await user.click(screen.getByRole('radio', { name: '소모임 인증 · 작성 불가' }));
  expect(activity().queryByRole('button', { name: '인증하기' })).not.toBeInTheDocument();
  expect(activity().getAllByRole('article')).toHaveLength(2);
}, 15_000);

it.each(['목록', '상세'])(
  '%s에서 취소하면 원문을 유지하고 삭제하면 같은 인증만 제거한다',
  async (entry) => {
    const { user } = setup();
    const detail = entry === '상세';
    const body = '의존성 주입 방식을 비교해 봤어요.';

    if (detail) {
      await user.click(activity().getByRole('button', { name: '정야뿌님의 활동 인증 상세 보기' }));
    }
    const trigger = activity().getByRole('button', { name: '내 활동 인증 관리' });
    async function confirm() {
      await user.click(trigger);
      await user.click(await screen.findByRole('menuitem', { name: '삭제' }));

      return within(
        await screen.findByRole('alertdialog', {
          name: detail ? '활동 인증을 삭제할까요?' : '인증 게시물을 삭제할까요?',
        }),
      );
    }
    const cancel = (await confirm()).getByRole('button', { name: '취소' });
    expect(screen.getByRole('alertdialog')).toHaveFocus();
    await user.click(cancel);
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(activity().getByText(body)).toBeVisible();
    expect(activity().getAllByRole('article')).toHaveLength(detail ? 1 : 2);
    expect(screen.queryByText('인증 게시물을 삭제했어요')).not.toBeInTheDocument();

    await user.click((await confirm()).getByRole('button', { name: '삭제' }));
    expect(await screen.findByText('인증 게시물을 삭제했어요')).toBeVisible();
    expect(activity().getByRole('region', { name: '소모임 활동 인증' })).toHaveFocus();
    expect(activity().queryByText(body)).not.toBeInTheDocument();
    expect(activity().queryByRole('heading', { name: '5주차' })).not.toBeInTheDocument();
    expect(activity().getAllByRole('listitem')[4]).toHaveTextContent('5주 활동 인증 완료');
    expect(activity().getByRole('article')).toHaveAccessibleName('최야뿌님의 활동 인증');
    await user.click(activity().getByRole('button', { name: /최야뿌님의 활동 인증 상세 보기/ }));
    expect(activity().queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument();
    await user.click(activity().getByRole('button', { name: '뒤로가기' }));
    expect(activity().queryByText(body)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
    expect(activity().getByText(body)).toBeVisible();
  },
);

it('같은 주차의 등록 글 중 선택한 글의 사진만 해제하고 검수 예시의 도장을 적용한다', async () => {
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const { user, start, submit } = setup();
  function findPost(body: string) {
    const article = activity()
      .getAllByRole('article')
      .find((post) => within(post).queryByText(body));

    if (!article) {
      throw new Error('등록한 게시물을 찾을 수 없습니다.');
    }

    return article;
  }
  async function register(body: string) {
    await start();
    await user.upload(
      activity().getByLabelText('사진 선택'),
      new File(['a'], 'a.png', { type: 'image/png' }),
    );
    await user.type(activity().getByRole('textbox'), body);
    await submit();
    await user.click(await screen.findByRole('button', { name: '확인' }));
    const article = within(findPost(body));
    const src = article.getByAltText('활동 인증 사진 1').getAttribute('src');
    expect(src).toMatch(/^blob:/);

    return src;
  }
  const first = await register('먼저 쓴 글');
  const second = await register('나중에 쓴 글');
  await user.click(
    within(findPost('먼저 쓴 글')).getByRole('button', { name: '김야뿌님의 활동 인증 상세 보기' }),
  );
  expect(activity().getByText('먼저 쓴 글')).toBeVisible();
  const manage = activity().getByRole('button', { name: '내 활동 인증 관리' });
  async function openDialog() {
    await user.click(manage);
    await user.click(await screen.findByRole('menuitem', { name: '삭제' }));

    return within(await screen.findByRole('alertdialog'));
  }
  await user.click((await openDialog()).getByRole('button', { name: '취소' }));
  expect(revoke).not.toHaveBeenCalledWith(first);
  await user.click((await openDialog()).getByRole('button', { name: '삭제' }));
  expect(activity().getByText('나중에 쓴 글')).toBeVisible();
  expect(activity().queryByText('먼저 쓴 글')).not.toBeInTheDocument();
  expect(activity().getAllByRole('listitem')[5]).toHaveTextContent('6주차 활동 인증 대기');
  expect(revoke).toHaveBeenCalledWith(first);
  expect(revoke).not.toHaveBeenCalledWith(second);
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(revoke).toHaveBeenCalledWith(second);
  expect(revoke.mock.calls.filter(([url]) => url === first)).toHaveLength(1);
}, 15_000);

it('마지막 게시물을 삭제하면 주차 목록 대신 빈 상태를 한 번 표시한다', async () => {
  const user = userEvent.setup();
  render(
    <StudyCertPreview
      study={DEFAULT_MOIM_SCENARIO.data}
      initialPosts={[studyActivityPostsFixture[1]]}
    />,
  );
  await user.click(activity().getByRole('button', { name: '내 활동 인증 관리' }));
  await user.click(await screen.findByRole('menuitem', { name: '삭제' }));
  const dialog = within(await screen.findByRole('alertdialog'));
  await user.click(dialog.getByRole('button', { name: '삭제' }));
  expect(activity().getByText('아직 등록된 활동 인증이 없어요.')).toBeVisible();
  expect(activity().queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  expect(activity().getByRole('button', { name: '인증하기' })).toBeEnabled();
});

it('목록에서 수정 취소 후 상세에서 주차를 옮기면 원본 대신 변경한 인증만 남는다', async () => {
  const { user } = setup();
  const original = studyActivityPostsFixture[1];
  async function edit() {
    await user.click(activity().getByRole('button', { name: '내 활동 인증 관리' }));
    await user.click(await screen.findByRole('menuitem', { name: '수정' }));
    expect(activity().getByRole('textbox')).toHaveValue(original.body);
    expect(activity().getByRole('combobox')).toHaveTextContent('5주차');
    expect(activity().getByRole('img')).toHaveAttribute('src', original.photos[0]?.src);
  }
  await edit();
  await user.clear(activity().getByRole('textbox'));
  await user.click(activity().getByRole('button', { name: '사진 1 삭제' }));
  expect(activity().getByRole('button', { name: '수정 완료' })).toBeDisabled();
  await user.click(activity().getByRole('button', { name: '뒤로가기' }));
  await user.click(activity().getByRole('button', { name: '정야뿌님의 활동 인증 상세 보기' }));
  await edit();
  await user.click(activity().getByRole('combobox'));
  await user.click(await screen.findByRole('option', { name: '4주차' }));
  await user.clear(activity().getByRole('textbox'));
  await user.type(activity().getByRole('textbox'), '수정한 인증');
  await user.click(activity().getByRole('button', { name: '수정 완료' }));
  expect(await screen.findByText('인증 게시물을 수정했어요')).toBeVisible();
  const article = activity().getByRole('article');
  expect(article).toHaveTextContent('4주차');
  expect(article).toHaveTextContent('수정한 인증');
  expect(article).toHaveTextContent('좋아요 5');
  expect(article).toHaveTextContent('댓글 2');
  await user.click(activity().getByRole('button', { name: '뒤로가기' }));
  expect(activity().getAllByRole('article')).toHaveLength(2);
  expect(activity().queryByText(original.body)).not.toBeInTheDocument();
  expect(activity().queryByText('5주차')).not.toBeInTheDocument();
  expect(activity().getByText('수정한 인증')).toBeVisible();
});

it.each([
  { canEdit: true, canDelete: false, action: '수정' },
  { canEdit: false, canDelete: true, action: '삭제' },
])('내 인증에서 허용된 관리 동작만 표시한다 $action', async ({ canEdit, canDelete, action }) => {
  const user = userEvent.setup();
  const post = { ...studyActivityPostsFixture[1], canEdit, canDelete };
  render(<StudyCertPreview study={DEFAULT_MOIM_SCENARIO.data} initialPosts={[post]} />);
  const name = '내 활동 인증 관리';
  await user.click(activity().getByRole('button', { name }));
  expect(await screen.findByRole('menuitem')).toHaveAccessibleName(action);
});

it('수정과 삭제가 모두 불가능한 내 인증에서는 메뉴를 숨긴다', () => {
  const post = { ...studyActivityPostsFixture[1], canEdit: false, canDelete: false };
  render(<StudyCertPreview study={DEFAULT_MOIM_SCENARIO.data} initialPosts={[post]} />);
  expect(activity().queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument();
});

const image = (n: number) => new File(['a'], `${n}.png`, { type: 'image/png' });

it('수정을 취소하면 원본 사진을 보존하고 완료하면 제거한 사진만 해제한다', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const { user, start, submit } = setup();
  await start();
  await user.upload(activity().getByLabelText('사진 선택'), [image(1), image(2)]);
  await user.type(activity().getByRole('textbox'), '등록한 글');
  await submit();
  await user.click(await screen.findByRole('button', { name: '확인' }));
  await user.click(activity().getByRole('button', { name: /김야뿌님의 활동 인증 상세 보기/ }));
  const sources = () =>
    activity()
      .getAllByRole('button', { name: /사진 크게 보기/ })
      .map((button) => within(button).getByAltText<HTMLImageElement>('').src);
  const [first, second] = sources();
  expect(first).toMatch(/^blob:/);
  expect(second).toMatch(/^blob:/);

  for (const finish of ['뒤로가기', '수정 완료']) {
    await user.click(activity().getByRole('button', { name: '내 활동 인증 관리' }));
    await user.click(await screen.findByRole('menuitem', { name: '수정' }));
    await user.click(activity().getByRole('button', { name: '사진 1 삭제' }));
    await user.upload(activity().getByLabelText('사진 선택'), image(3));
    expect(revoke).not.toHaveBeenCalledWith(first);
    await user.click(activity().getByRole('button', { name: finish }));
  }
  expect(revoke).toHaveBeenCalledWith(first);
  expect(revoke).not.toHaveBeenCalledWith(second);
  expect(fetch).not.toHaveBeenCalled();
  expect(sources()).toEqual([second, expect.stringMatching(/^blob:/)]);
  expect(activity().getByRole('button', { name: /활동 인증 사진 1,/ })).toBeVisible();
});
