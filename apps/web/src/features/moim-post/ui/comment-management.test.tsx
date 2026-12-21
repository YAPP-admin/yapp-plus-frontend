/** 댓글 관리 권한이 바뀌어도 허용되지 않은 동작을 차단합니다. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { MoimPostComments, type MoimPostComment } from '..';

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
  '처리기가 없으면 허용된 버튼만 비활성으로 표시한다 (수정 %s, 삭제 %s)',
  async (canEdit, canDelete) => {
    const user = userEvent.setup();
    render(<MoimPostComments comments={[{ ...comment, canEdit, canDelete, edited: true }]} />);
    expect(screen.getByText('(수정됨)').parentElement).toHaveTextContent('내용 (수정됨)');
    const buttons = screen.queryAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(
      [canEdit && '수정', canDelete && '삭제'].filter(Boolean),
    );
    for (const button of buttons) {
      expect(button).toBeDisabled();
      await user.click(button);
    }
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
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
