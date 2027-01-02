/** 게시물 삭제를 확정한 경우에만 대상 ID를 전달하는지 확인합니다. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { MoimPostDeleteDialog } from '..';

it('Escape로 취소하면 삭제하지 않고 다시 열어 확정하면 선택한 ID를 한 번 전달한다', async () => {
  const user = userEvent.setup();
  const props = {
    postId: 'memory-1',
    title: '기록을 삭제할까요?',
    onDeletePost: vi.fn<(id: string) => void>(),
    onCancel: vi.fn<() => void>(),
  };
  const view = render(<MoimPostDeleteDialog {...props} open />);
  expect(await screen.findByRole('alertdialog', { name: props.title })).toHaveAccessibleDescription(
    '삭제한 게시물은 되돌릴 수 없어요.',
  );
  await user.keyboard('{Escape}');
  expect(props.onCancel).toHaveBeenCalledOnce();
  expect(props.onDeletePost).not.toHaveBeenCalled();
  view.rerender(<MoimPostDeleteDialog {...props} open={false} />);
  view.rerender(<MoimPostDeleteDialog {...props} open />);
  await user.click(await screen.findByRole('button', { name: '삭제' }));
  expect(props.onDeletePost).toHaveBeenCalledExactlyOnceWith(props.postId);
  expect(props.onCancel).toHaveBeenCalledOnce();
});

it('삭제 요청 중에는 다시 확정하거나 취소할 수 없다', async () => {
  const user = userEvent.setup();
  const onCancel = vi.fn<() => void>();
  const onDeletePost = vi.fn<(id: string) => void>();
  render(
    <MoimPostDeleteDialog
      open
      isPending
      postId="3"
      title="활동 인증을 삭제할까요?"
      onCancel={onCancel}
      onDeletePost={onDeletePost}
    />,
  );
  expect(await screen.findByRole('alertdialog')).toHaveAccessibleDescription(
    '게시물을 삭제하고 있어요.',
  );

  for (const button of screen.getAllByRole('button')) {
    expect(button).toBeDisabled();
  }
  await user.keyboard('{Escape}');
  expect(onCancel).not.toHaveBeenCalled();
  expect(onDeletePost).not.toHaveBeenCalled();
});
