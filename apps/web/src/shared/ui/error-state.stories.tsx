/** 페이지·영역 오류의 배치와 좁은 화면의 줄바꿈을 같은 공통 UI로 검토합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text, VStack } from '@seed-design/react';
import { ErrorState } from './error-state';

const meta = {
  title: '웹/오류 안내',
  component: ErrorState,
  args: { variant: 'page', onRetry: () => {} },
  decorators: [
    (Story, { args }) => (
      <VStack minHeight="100dvh" bg="bg.layerDefault">
        <VStack as="header" minHeight="54px" justify="center" align="center" flexShrink={0}>
          <Text as="h1" textStyle="t6Bold">
            정산할 사람
          </Text>
        </VStack>
        <VStack as="main" flexGrow={args.variant === 'page' ? 1 : 0}>
          <Story />
        </VStack>
      </VStack>
    ),
  ],
} satisfies Meta<typeof ErrorState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Page: Story = { args: { title: '정산 후보를 불러오지 못했어요.' } };
export const Section: Story = {
  args: { variant: 'section', title: '명단을 불러오지 못했어요.', retryLabel: '명단 다시 시도' },
};
export const LongDescription: Story = {
  args: {
    title: '정산을 불러오지 못했어요.',
    description: '삭제되었거나 접근할 수 없는 정산일 수 있어요.',
  },
};
