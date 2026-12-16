/** 개발 화면과 같은 가상 데이터로 반응·댓글의 조합을 검수합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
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
export const OwnComments: Story = { args: { example: 'own' } };
export const EditOnly: Story = { args: { example: 'editOnly' } };
export const DeleteOnly: Story = { args: { example: 'deleteOnly' } };
export const ManagementDisabled: Story = { args: { example: 'manageDisabled' } };
export const ManagementWithoutCreation: Story = { args: { example: 'manageWithoutCreate' } };
