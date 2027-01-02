/** 반응 공개 계약에서 권한과 대상 ID, 제출할 본문을 검증합니다. */
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { MoimPostCommentInput, MoimPostReactions } from '..';

it('좋아요는 허용된 게시물 ID만 전달하고 비허용 상태에서도 집계를 표시한다', async () => {
  const user = userEvent.setup();
  const onToggleLike = vi.fn<(id: string) => void>();
  const props = { postId: 'p', liked: false, likeCount: 4, commentCount: 3, onToggleLike };
  const view = render(<MoimPostReactions {...props} canLike />);
  const button = screen.getByRole('button', { name: '좋아요 4', pressed: false });
  await user.tab();
  await user.keyboard(' ');
  expect(onToggleLike).toHaveBeenCalledExactlyOnceWith('p');
  view.rerender(<MoimPostReactions {...props} canLike={false} />);
  expect(button).toBeDisabled();
  await user.click(button);
  expect(onToggleLike).toHaveBeenCalledTimes(1);
  expect(view.container).toHaveTextContent('댓글 3');
});

it('댓글 입력창은 한 줄에서 시작하고 줄바꿈 후에도 입력 위치를 유지한다', async () => {
  const user = userEvent.setup();
  render(<MoimPostCommentInput postId="p" canComment onCreateComment={vi.fn<() => void>()} />);
  const input = screen.getByRole('textbox', { name: '댓글 작성' });
  expect(input).toHaveAttribute('rows', '1');
  await user.type(input, '첫째 줄둘째 줄{Home}{ArrowRight>4}{Enter}');
  expect(input).toHaveValue('첫째 줄\n둘째 줄');
  expect(input).toHaveFocus();
  expect(input).toHaveProperty('selectionStart', 5);
});

it('공백만 있거나 작성 권한이 사라진 경우 직접 제출해도 등록하지 않는다', async () => {
  const user = userEvent.setup();
  const onCreateComment = vi.fn<() => void>();
  const props = { postId: 'p', onCreateComment };
  const view = render(<MoimPostCommentInput {...props} canComment />);
  const input = screen.getByRole('textbox', { name: '댓글 작성' });
  const send = screen.getByRole('button', { name: '댓글 등록' });
  expect(send).toBeDisabled();
  await user.type(input, '   ');
  expect(send).toBeDisabled();
  await user.type(input, '초안');
  expect(send).toBeEnabled();
  view.rerender(<MoimPostCommentInput {...props} canComment={false} />);
  expect(input).toBeDisabled();
  expect(send).toBeDisabled();
  fireEvent.submit(screen.getByRole('form', { name: '댓글 등록' }));
  expect(onCreateComment).not.toHaveBeenCalled();
  expect(input).toHaveValue('   초안');
});

it('게시물 본문의 500자 제한을 적용하지 않고 앞뒤 공백만 제거해 한 번 전송한다', async () => {
  const user = userEvent.setup();
  const onCreateComment = vi.fn<() => void>();
  render(<MoimPostCommentInput postId="flash" canComment onCreateComment={onCreateComment} />);
  const input = screen.getByRole('textbox');
  const body = '한글  댓글'.repeat(101);
  await user.click(input);
  await user.paste(`  ${body}  `);
  await user.keyboard('{Enter}둘째 줄');
  expect(onCreateComment).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(onCreateComment).toHaveBeenCalledExactlyOnceWith({
    postId: 'flash',
    body: `${body}  \n둘째 줄`,
  });
  expect(input).toHaveValue('');
});

function ControlledCommentExample() {
  const [value, setValue] = useState('');

  return (
    <MoimPostCommentInput
      postId="p"
      canComment
      maxGraphemeCount={200}
      draft={{ value, onChange: setValue }}
      onCreateComment={vi.fn<() => void>()}
    />
  );
}

it('실연동 댓글은 이모지를 포함해 200자까지 입력하고 초안을 상위가 관리한다', async () => {
  const user = userEvent.setup();
  render(<ControlledCommentExample />);
  const input = screen.getByRole('textbox');
  await user.click(input);
  await user.paste(`${'가'.repeat(199)}😀나`);
  expect(input).toHaveValue(`${'가'.repeat(199)}😀`);
  await user.click(screen.getByRole('button', { name: '댓글 등록' }));
  expect(input).toHaveValue(`${'가'.repeat(199)}😀`);
});
