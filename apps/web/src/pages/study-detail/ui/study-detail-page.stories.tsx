/** 탐색이나 API 없이 소모임 검수 입력과 상위의 탭 조합을 확인합니다. */
import { Box, VStack } from '@seed-design/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@yapp-plus/ui';
import { useState } from 'react';
import type { StudyDetail, StudyDetailTab } from '../model/study-detail';
import { studyDetailFixture } from '../model/study-detail.fixture';
import { StudyDetailPage } from './study-detail-page';

function StudyExample({ study, initialTab }: { study: StudyDetail; initialTab: StudyDetailTab }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <StudyDetailPage
      study={study}
      onBack={() => {}}
      selectedTab={tab}
      onTabChange={setTab}
      activityContent={
        <VStack p="x5" gap="x3">
          <Text as="h2" textStyle="t5Bold">
            활동 기록
          </Text>
          <Text as="p" textStyle="t4Regular" color="fg.neutralMuted">
            아직 등록된 활동 인증이 없어요.
          </Text>
        </VStack>
      }
    />
  );
}

const meta = {
  title: '웹/소모임/소모임 상세',
  component: StudyExample,
  decorators: [
    (Story) => (
      <Box
        bg="bg.layerDefault"
        minHeight="100dvh"
        style={{ paddingBlock: 'var(--seed-safe-area-top) var(--seed-safe-area-bottom)' }}
      >
        <Story />
      </Box>
    ),
  ],
  args: { study: studyDetailFixture, initialTab: 'participants' },
} satisfies Meta<typeof StudyExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Recruiting: Story = { name: '모집 중' };
export const Closed: Story = {
  name: '모집 마감',
  args: { study: { ...studyDetailFixture, recruitment: 'closed', inquiry: null } },
};
export const Activity: Story = { name: '활동 인증', args: { initialTab: 'activity' } };
export const ManyParticipants: Story = {
  name: '참여자가 많은 경우',
  args: {
    study: {
      ...studyDetailFixture,
      participants: Array.from({ length: 8 }, (_, group) =>
        studyDetailFixture.participants.map((participant, index) => ({
          ...participant,
          id: `member-${group}-${index}`,
          name: `참여자 ${group * 4 + index + 1}`,
          isLeader: group === 0 && index === 0,
        })),
      ).flat(),
    },
  },
};
