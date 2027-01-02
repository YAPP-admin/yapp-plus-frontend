/** 개발 화면과 같은 가상 데이터로 반응·댓글의 조합을 검수합니다. */
import { useState } from 'react';
import { MoimPostCommentInput } from '@/features/moim-post';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { ReactionExample } from './moim-post-reactions-preview';

const meta = {
  title: '웹/모임/게시물 반응',
  component: ReactionExample,
} satisfies Meta<typeof ReactionExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Certification: Story = { args: { example: 'certification' } };
export const Liked: Story = { args: { example: 'liked' } };
export const EmptyComments: Story = { args: { example: 'empty' } };
export const ShortPost: Story = {
  name: '짧은 게시물과 상하 안전 영역',
  args: { example: 'empty' },
  render: (args) => {
    const frame = {
      '--seed-safe-area-top': '59px',
      '--safe-area-inset-bottom': '34px',
      paddingTop: 'var(--seed-safe-area-top)',
    };

    return (
      <div style={frame}>
        <ReactionExample {...args} />
      </div>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByRole('textbox', { name: '댓글 작성' });
    const height = window.innerHeight;
    await expect(height - input.getBoundingClientRect().bottom).toBe(42);

    // 본문이 한 화면에 들어갈 때 안전 영역만큼 더 스크롤되지 않아야 합니다.
    if (height >= 800) {
      await expect(canvasElement.scrollHeight).toBe(height);
    }
  },
};
export const Memory: Story = { args: { example: 'memory' } };
export const LikeOnly: Story = { args: { example: 'likeOnly' } };
export const CommentOnly: Story = { args: { example: 'commentOnly' } };
export const ReadOnly: Story = { args: { example: 'readOnly' } };
export const LongComment: Story = { args: { example: 'long' } };
export const SingleLineInput: Story = {
  name: '댓글 입력창 한 줄',
  args: { example: 'certification' },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: '댓글 작성' });
    const send = canvas.getByRole('button', { name: '댓글 등록' });
    await expect(input).toHaveStyle({ fontSize: '16px', lineHeight: '22px', height: '48px' });
    await expect(send).toHaveStyle({ width: '48px', height: '48px' });
    await expect(send).toBeDisabled();
    await userEvent.type(input, '함께 해요!');
    await expect(send).toBeEnabled();
    await expect(canvas.getByText('오늘 코드 리뷰 진짜 도움 됐어요!')).toHaveStyle({
      fontSize: '14px',
    });
  },
};
export const MultilineInput: Story = {
  name: '댓글 입력창 줄바꿈',
  args: { example: 'certification' },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: '댓글 작성' });
    await userEvent.type(input, '첫째 줄{Enter}둘째 줄');
    await waitFor(() =>
      expect(input.closest('[data-multiline]')).toHaveStyle({ borderRadius: '16px' }),
    );
    await expect(input).toHaveStyle({ height: '68px' });
  },
};
export const OwnComments: Story = { args: { example: 'own' } };
export const EditOnly: Story = { args: { example: 'editOnly' } };
export const DeleteOnly: Story = { args: { example: 'deleteOnly' } };
export const ManagementDisabled: Story = {
  name: '본인 댓글 · 수정과 삭제 비활성',
  args: { example: 'manageDisabled' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /댓글 수정$/ })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: /댓글 삭제$/ })).toBeDisabled();
  },
};
export const ManagementWithoutCreation: Story = { args: { example: 'manageWithoutCreate' } };

function PendingCommentExample() {
  const [draft, setDraft] = useState('다음 모임도 기대돼요!');

  return (
    <MoimPostCommentInput
      postId="example"
      canComment
      submitting
      maxGraphemeCount={200}
      draft={{ value: draft, onChange: setDraft }}
      onCreateComment={() => {}}
    />
  );
}

/** 요청 중에도 초안이 유지되고 입력과 중복 전송을 막는 모습을 확인합니다. */
export const PendingComment: Story = {
  name: '댓글 등록 중',
  args: { example: 'certification' },
  render: () => <PendingCommentExample />,
};

/** 수정 중에도 등록 초안은 유지하고, 저장을 기다리는 동안 취소와 재전송을 막습니다. */
export const PendingEdit: Story = {
  name: '댓글 수정 요청 중',
  args: { example: 'own' },
  render: () => (
    <MoimPostCommentInput
      postId="example"
      canComment
      submitting
      maxGraphemeCount={200}
      onCreateComment={() => {}}
      edit={{
        comment: {
          postId: 'example',
          id: 'own',
          isMine: true,
          canEdit: true,
          canDelete: true,
          author: { name: '김야뿌', profileImageSrc: '' },
          createdAtLabel: '방금',
          body: '다음 모임은 저도 함께할게요!',
        },
        onEditComment: () => {},
        onCancel: () => {},
      }}
    />
  ),
};
