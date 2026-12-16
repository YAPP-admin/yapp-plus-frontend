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
  const photo = activity().getByRole('button', { name: /활동 인증 사진 1/ });
  const src = photo.querySelector('img')?.src;
  expect(src).toMatch(/^blob:/);
  expect(revoke).not.toHaveBeenCalledWith(src);
  await user.click(photo);
  expect(screen.getByRole('dialog', { name: '이미지 전체보기' })).toBeVisible();
  await user.keyboard('{Escape}');
  await start();
  expect(activity().getByRole('textbox')).toHaveValue('');
  await user.click(activity().getByRole('button', { name: '뒤로가기' }));
  expect(activity().getByText('이번 주 새 글')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(revoke).toHaveBeenCalledWith(src);
  expect(activity().queryByText('이번 주 새 글')).toBeNull();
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
  expect(activity().queryByRole('button', { name: '인증하기' })).toBeNull();
  expect(activity().getAllByRole('article')).toHaveLength(2);
});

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
    expect(screen.queryByText('인증 게시물을 삭제했어요')).toBeNull();

    await user.click((await confirm()).getByRole('button', { name: '삭제' }));
    expect(await screen.findByText('인증 게시물을 삭제했어요')).toBeVisible();
    expect(activity().getByRole('region', { name: '소모임 활동 인증' })).toHaveFocus();
    expect(activity().queryByText(body)).toBeNull();
    expect(activity().queryByRole('heading', { name: '5주차' })).toBeNull();
    expect(activity().getAllByRole('listitem')[4]).toHaveTextContent('5주 활동 인증 완료');
    expect(activity().getByRole('article')).toHaveAccessibleName('최야뿌님의 활동 인증');
    await user.click(activity().getByRole('button', { name: /최야뿌님의 활동 인증 상세 보기/ }));
    expect(activity().queryByRole('button', { name: '내 활동 인증 관리' })).toBeNull();
    await user.click(activity().getByRole('button', { name: '뒤로가기' }));
    expect(activity().queryByText(body)).toBeNull();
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
    const article = activity().getByText(body).closest('article');
    if (!article) {
      throw new Error('등록한 게시물을 찾을 수 없습니다.');
    }
    return within(article);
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
    const article = findPost(body);
    const src = article.getByRole('button', { name: /활동 인증 사진 1/ }).querySelector('img')?.src;
    expect(src).toMatch(/^blob:/);
    return src;
  }
  const first = await register('먼저 쓴 글');
  const second = await register('나중에 쓴 글');
  await user.click(
    findPost('먼저 쓴 글').getByRole('button', { name: '김야뿌님의 활동 인증 상세 보기' }),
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
  expect(activity().queryByText('먼저 쓴 글')).toBeNull();
  expect(activity().getAllByRole('listitem')[5]).toHaveTextContent('6주차 활동 인증 대기');
  expect(revoke).toHaveBeenCalledWith(first);
  expect(revoke).not.toHaveBeenCalledWith(second);
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(revoke).toHaveBeenCalledWith(second);
  expect(revoke.mock.calls.filter(([url]) => url === first)).toHaveLength(1);
});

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
  expect(activity().queryByRole('heading', { level: 3 })).toBeNull();
  expect(activity().getByRole('button', { name: '인증하기' })).toBeEnabled();
});
