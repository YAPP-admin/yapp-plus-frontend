/** 개발 검수와 같은 가상 멤버로 역할별 진입 동작을 확인합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FlashDetailPreview } from './flash-detail-preview';
import { FLASH_EXAMPLES } from './moim-preview-scenarios';

const meta = {
  title: '웹/번개 상세',
  component: FlashDetailPreview,
  args: { data: FLASH_EXAMPLES.visitor },
} satisfies Meta<typeof FlashDetailPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Visitor: Story = {};
export const Participant: Story = { args: { data: FLASH_EXAMPLES.participant } };
export const OverCapacity: Story = { args: { data: FLASH_EXAMPLES.overCapacity } };
export const Host: Story = { args: { data: FLASH_EXAMPLES.host } };
export const Closed: Story = { args: { data: FLASH_EXAMPLES.closed } };
