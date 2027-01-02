/** 검수 화면과 같은 입력으로 필터 전환과 선택 결과를 확인합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { VStack } from '@seed-design/react';
import { getPreviewItems, MoimListPreview } from './moim-list-preview';
import { DEFAULT_MOIM_SCENARIO } from './moim-preview-scenarios';
import { MoimListLoading, MoimListPage } from '@/pages/moim-list';

const meta = {
  title: '웹/모임 목록',
  component: MoimListPreview,
  decorators: [
    (Story) => (
      <VStack minHeight="100dvh" bg="bg.layerDefault">
        <Story />
      </VStack>
    ),
  ],
  args: { scenario: DEFAULT_MOIM_SCENARIO },
} satisfies Meta<typeof MoimListPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const All: Story = {};
export const Study: Story = { args: { initialFilter: 'study' } };
export const Flash: Story = { args: { initialFilter: 'flash' } };
export const Empty: Story = {
  args: { scenario: { ...DEFAULT_MOIM_SCENARIO, data: { kind: 'empty' } } },
};

export const CreateFlash: Story = {
  name: '빈 목록에서 번개 생성과 상세 확인',
  args: { ...Empty.args, initialFilter: 'flash' },
};

const ACTIONS = { onFilterChange: () => {}, onSelect: () => {}, onCreateFlash: () => {} };

export const InitialLoading: Story = {
  name: '전체 · 첫 조회',
  render: () => (
    <MoimListPage {...ACTIONS} items={[]} filter="all" content={<MoimListLoading filter="all" />} />
  ),
};

export const MoreLoading: Story = {
  name: '소모임 · 추가 조회',
  render: ({ scenario }) => (
    <MoimListPage
      {...ACTIONS}
      items={getPreviewItems(scenario.data)}
      filter="study"
      footer={<MoimListLoading filter="study" more />}
    />
  ),
};

export const FlashLoading: Story = {
  name: '번개 · 첫 조회',
  render: () => (
    <MoimListPage
      {...ACTIONS}
      items={[]}
      filter="flash"
      content={<MoimListLoading filter="flash" />}
    />
  ),
};

export const MissingImage: Story = {
  render: () => (
    <MoimListPage
      items={[
        {
          type: 'study',
          id: '1',
          title: '소모임',
          description: '대표 이미지가 없는 모임',
          dateLabel: '12.21 (월)',
          time: '00:00',
          recruitment: 'closed',
          participantCount: 2,
          capacity: 5,
        },
      ]}
      filter="all"
      {...ACTIONS}
    />
  ),
};
