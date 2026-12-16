/** 개발 화면과 같은 가상 데이터로 반응·댓글의 조합을 검수합니다. */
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
export const Memory: Story = { args: { example: 'memory' } };
export const LikeOnly: Story = { args: { example: 'likeOnly' } };
export const CommentOnly: Story = { args: { example: 'commentOnly' } };
export const ReadOnly: Story = { args: { example: 'readOnly' } };
export const LongComment: Story = { args: { example: 'long' } };
export const MultilineInput: Story = {
  name: '댓글 입력창 줄바꿈',
  args: { example: 'certification' },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: '댓글 작성' });
    await userEvent.type(input, '오늘 코드 리뷰 정말 좋았어요!{Enter}다음 주에도 같이 공부해요.');
    await waitFor(() =>
      expect(input.closest('[data-multiline]')).toHaveStyle({ borderRadius: '12px' }),
    );
  },
};
export const OwnComments: Story = { args: { example: 'own' } };
export const EditOnly: Story = { args: { example: 'editOnly' } };
export const DeleteOnly: Story = { args: { example: 'deleteOnly' } };
export const ManagementDisabled: Story = { args: { example: 'manageDisabled' } };
export const ManagementWithoutCreation: Story = { args: { example: 'manageWithoutCreate' } };
