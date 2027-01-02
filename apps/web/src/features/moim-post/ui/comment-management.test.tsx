/** 댓글 관리 권한이 바뀌어도 허용되지 않은 동작을 차단합니다. */
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { MoimPostCommentInput, MoimPostComments, type MoimPostComment } from '..';

const comment: MoimPostComment = {
  id: '1',
  postId: 'post',
  author: { name: '작성자', profileImageSrc: '/avatar.png' },
  createdAtLabel: '방금',
  body: '내용',
  isMine: true,
  canEdit: true,
  canDelete: true,
};

it.each([
  [true, false],
  [false, true],
  [true, true],
  [false, false],
])(
  '처리기가 없으면 본인 관리 버튼을 모두 비활성으로 표시한다 (수정 %s, 삭제 %s)',
  async (canEdit, canDelete) => {
    const user = userEvent.setup();
    render(<MoimPostComments comments={[{ ...comment, canEdit, canDelete, edited: true }]} />);
    expect(screen.getByText('내용')).toHaveTextContent('내용 (수정됨)');
    const buttons = screen.queryAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(['수정', '삭제']);

    for (const button of buttons) {
      expect(button).toBeDisabled();
      await user.click(button);
    }
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  },
);

it('타인의 댓글은 잘못된 허용값이 있어도 관리할 수 없다', () => {
  const onStartEdit = vi.fn<(id: string) => void>();
  const onDeleteComment = vi.fn<(id: string) => void>();
  render(
    <MoimPostComments
      comments={[{ ...comment, isMine: false }]}
      onStartEdit={onStartEdit}
      onDeleteComment={onDeleteComment}
    />,
  );
  expect(screen.queryByRole('button', { name: /댓글 수정/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /댓글 삭제/ })).not.toBeInTheDocument();
  expect(onStartEdit).not.toHaveBeenCalled();
  expect(onDeleteComment).not.toHaveBeenCalled();
});

it('삭제 확인 중 권한을 잃으면 창을 닫고 권한 복원 시 다시 열지 않는다', async () => {
  const user = userEvent.setup();
  const onDeleteComment = vi.fn<(id: string) => void>();
  const props = { onStartEdit: vi.fn<(id: string) => void>(), onDeleteComment };
  const view = render(<MoimPostComments comments={[comment]} {...props} />);
  await user.click(screen.getByRole('button', { name: /댓글 삭제/ }));
  await screen.findByRole('alertdialog', { name: '댓글을 삭제할까요?' });
  view.rerender(<MoimPostComments comments={[{ ...comment, canDelete: false }]} {...props} />);
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  view.rerender(<MoimPostComments comments={[comment]} {...props} />);
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(onDeleteComment).not.toHaveBeenCalled();
});

it('수정 입력의 공백과 200자 한도를 지키고 전송 중에는 초안을 유지한다', async () => {
  const user = userEvent.setup();
  const edit = {
    comment,
    onEditComment: vi.fn<(input: { commentId: string; body: string }) => void>(),
    onCancel: vi.fn<() => void>(),
  };
  const props = {
    postId: 'post',
    canComment: false,
    onCreateComment: vi.fn<() => void>(),
    edit,
    maxGraphemeCount: 200,
  };
  const view = render(<MoimPostCommentInput {...props} />);
  const form = screen.getByRole('form', { name: '댓글 수정' });
  const input = screen.getByRole('textbox');
  expect(input).toHaveFocus();
  await user.clear(input);
  await user.paste('   ');
  fireEvent.submit(form);
  expect(edit.onEditComment).not.toHaveBeenCalled();
  await user.clear(input);
  const body = `${'가'.repeat(199)}😀`;
  await user.paste(`${body}나`);
  expect(input).toHaveValue(body);
  await user.tab();
  expect(screen.getByRole('button', { name: '댓글 수정 완료' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(edit.onEditComment).toHaveBeenCalledExactlyOnceWith({ commentId: '1', body });
  view.rerender(<MoimPostCommentInput {...props} submitting />);
  expect(input).toBeDisabled();
  expect(input).toHaveValue(body);
  expect(screen.getByRole('button', { name: '취소' })).toBeDisabled();
  fireEvent.submit(form);
  expect(edit.onEditComment).toHaveBeenCalledTimes(1);
});
