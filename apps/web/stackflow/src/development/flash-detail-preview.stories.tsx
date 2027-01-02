/** 개발 검수와 같은 가상 멤버로 역할별 진입 동작을 확인합니다. */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FlashDetailLoading } from '@/pages/flash-detail';
import { FlashDetailPreview } from './flash-detail-preview';
import { FLASH_EXAMPLES, type FlashData } from './moim-preview-scenarios';

function InteractivePreview({ data }: { data: FlashData }) {
  const [current, setCurrent] = useState(data);

  return <FlashDetailPreview data={current} onChange={setCurrent} />;
}

const meta = {
  title: '웹/번개 상세',
  component: InteractivePreview,
  args: { data: FLASH_EXAMPLES.visitor },
} satisfies Meta<typeof InteractivePreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Visitor: Story = {};
export const Participant: Story = { args: { data: FLASH_EXAMPLES.participant } };
export const Full: Story = { args: { data: FLASH_EXAMPLES.full } };
export const Restricted: Story = { args: { data: FLASH_EXAMPLES.restricted } };
export const OverCapacity: Story = { args: { data: FLASH_EXAMPLES.overCapacity } };
export const Host: Story = { args: { data: FLASH_EXAMPLES.host } };
export const Closed: Story = { args: { data: FLASH_EXAMPLES.closed } };

export const Loading: Story = {
  name: '상세와 명단 조회 중',
  render: () => <FlashDetailLoading onBack={() => {}} />,
};
