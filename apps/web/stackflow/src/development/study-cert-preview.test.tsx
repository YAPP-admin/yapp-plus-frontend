/** 실제 활동 목록에서 등록 결과와 사진이 유지되는 범위를 검증합니다. */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { MoimPreviewContent } from './moim-preview';

afterEach(() => vi.restoreAllMocks());

const activity = () => within(screen.getByRole('region', { name: '소모임 인증 등록 검수' }));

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
