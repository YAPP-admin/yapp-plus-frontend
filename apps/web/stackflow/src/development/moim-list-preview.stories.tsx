/** 검수 화면과 같은 입력으로 필터 전환과 선택 결과를 확인합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { MoimListPreview } from './moim-list-preview';
import { DEFAULT_MOIM_SCENARIO } from './moim-preview-scenarios';
import { MoimListPage } from '@/pages/moim-list';

const meta = {
  title: '웹/모임 목록',
  component: MoimListPreview,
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
      onFilterChange={() => {}}
      onSelect={() => {}}
      onCreateFlash={() => {}}
    />
  ),
};
