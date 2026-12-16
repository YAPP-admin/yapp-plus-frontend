/** 댓글 관리 검수 화면의 권한과 목록 변경을 검증합니다. */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { ReactionExample } from './moim-post-reactions-preview';

it('수정 초안과 등록 초안을 분리하고 다른 댓글의 수정을 차단한다', async () => {
  const user = userEvent.setup();
  render(<ReactionExample example="own" />);
  await user.type(screen.getByRole('textbox', { name: '댓글 작성' }), '등록 초안');
  const first = screen.getByRole('button', { name: /노션 정리 공유 부탁드려요 댓글 수정/ });
  const second = screen.getByRole('button', { name: /다음엔 제가 이길게요! 댓글 수정/ });
  await user.click(first);
  const input = screen.getByRole('textbox', { name: '댓글 수정' });
  expect(input).toHaveValue('노션 정리 공유 부탁드려요');
  await user.clear(input);
  await user.type(input, '수정 초안');
  expect(second).toBeDisabled();
  await user.click(second);
  expect(input).toHaveValue('수정 초안');
  await user.click(screen.getByRole('button', { name: '취소' }));
  expect(screen.getByText('노션 정리 공유 부탁드려요')).toBeVisible();
  expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue('등록 초안');
  expect(second).toBeEnabled();
  await user.click(first);
  await user.clear(screen.getByRole('textbox', { name: '댓글 수정' }));
  await user.type(screen.getByRole('textbox', { name: '댓글 수정' }), '수정 완료');
  await user.click(screen.getByRole('button', { name: '댓글 수정 완료' }));
  expect(screen.getByText('수정 완료')).toBeVisible();
  expect(screen.getByRole('heading', { name: '댓글 4' })).toBeVisible();
  expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveValue('등록 초안');
});

it('삭제 취소는 보존하고 확인하면 댓글과 개수를 함께 갱신한다', async () => {
  const user = userEvent.setup();
  render(<ReactionExample example="empty" />);
  await user.type(screen.getByRole('textbox', { name: '댓글 작성' }), '첫 댓글');
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  await user.click(screen.getByRole('button', { name: /첫 댓글 댓글 삭제/ }));
  let dialog = await screen.findByRole('alertdialog', { name: '댓글을 삭제할까요?' });
  await user.click(within(dialog).getByRole('button', { name: '취소' }));
  expect(screen.getByText('첫 댓글')).toBeVisible();
  await user.click(screen.getByRole('button', { name: /첫 댓글 댓글 삭제/ }));
  dialog = await screen.findByRole('alertdialog', { name: '댓글을 삭제할까요?' });
  await user.click(within(dialog).getByRole('button', { name: '삭제' }));
  expect(screen.getByRole('heading', { name: '댓글 0' })).toBeVisible();
  expect(screen.getByRole('article')).toHaveTextContent('댓글 0');
  expect(screen.getByText('아직 댓글이 없어요.')).toBeVisible();
});

it.each([
  ['editOnly', true, false],
  ['deleteOnly', false, true],
  ['manageDisabled', false, false],
  ['manageWithoutCreate', true, true],
] as const)('%s 예시는 관리 권한을 독립적으로 적용한다', (example, edit, remove) => {
  render(<ReactionExample example={example} />);
  expect(screen.queryAllByRole('button', { name: /댓글 수정$/ })).toHaveLength(edit ? 1 : 0);
  expect(screen.queryAllByRole('button', { name: /댓글 삭제$/ })).toHaveLength(remove ? 1 : 0);
  expect(screen.getByRole('textbox', { name: '댓글 작성' })).toHaveProperty(
    'disabled',
    example === 'manageWithoutCreate',
  );
});
