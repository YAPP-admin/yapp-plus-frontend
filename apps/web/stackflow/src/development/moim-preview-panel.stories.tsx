/** 개발 검수 컨트롤의 역할 선택과 초기화를 서버·라우터 없이 확인합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { VStack } from '@seed-design/react';
import { MoimPreviewPanel } from './moim-preview-panel';
import { DEFAULT_MOIM_SCENARIO, MOIM_PREVIEW_SCENARIOS } from './moim-preview-scenarios';

function PanelExample({ initialId }: { initialId: string }) {
  const [selectedId, setSelectedId] = useState(initialId);
  const [resetCount, setResetCount] = useState(0);

  return (
    <VStack p="x5" gap="x4">
      <MoimPreviewPanel
        scenarios={MOIM_PREVIEW_SCENARIOS}
        selectedId={selectedId}
        onSelectScenario={setSelectedId}
        onReset={() => setResetCount((count) => count + 1)}
      />
      <output>현재 예시 초기화: {resetCount}회</output>
    </VStack>
  );
}
const meta = {
  title: '웹/모임 개발 검수',
  component: PanelExample,
  args: { initialId: DEFAULT_MOIM_SCENARIO.id },
} satisfies Meta<typeof PanelExample>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Participant: Story = {};
export const Host: Story = { args: { initialId: 'flash-host' } };
export const Empty: Story = { args: { initialId: 'empty' } };
