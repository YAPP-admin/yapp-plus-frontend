/** 짧은 본문의 당기기, 진행 표시와 비활성 상태를 검토합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ScreenPullToRefresh } from './screen-pull-to-refresh';

const meta = {
  title: '웹/당겨서 새로고침',
  component: ScreenPullToRefresh,
  args: {
    children: <p>본문을 아래로 당겨 보세요.</p>,
    onRefresh: () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 1500);
      }),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100dvh', overflowY: 'auto' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ScreenPullToRefresh>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ShortContent: Story = {};
export const FixedHeader: Story = { args: { header: <header>고정된 헤더</header> } };
export const Disabled: Story = { args: { disabled: true } };
