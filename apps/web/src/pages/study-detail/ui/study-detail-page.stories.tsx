/** 탐색이나 API 없이 소모임 검수 입력과 상위의 탭 조합을 확인합니다. */
import { Box } from '@seed-design/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { StudyActivityWeek } from '../model/study-activity';
import { studyActivityWeeksFixture } from '../model/study-activity.fixture';
import type { StudyDetail, StudyDetailTab } from '../model/study-detail';
import { studyDetailFixture } from '../model/study-detail.fixture';
import { StudyDetailPage } from './study-detail-page';
import { StudyActivity } from './study-activity';

function StudyExample({
  study,
  initialTab,
  weeks,
}: {
  study: StudyDetail;
  initialTab: StudyDetailTab;
  weeks: readonly StudyActivityWeek[];
}) {
  const [tab, setTab] = useState(initialTab);
  return (
    <StudyDetailPage
      study={study}
      onBack={() => {}}
      selectedTab={tab}
      onTabChange={setTab}
      activityContent={<StudyActivity weeks={weeks} />}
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
  args: { study: studyDetailFixture, initialTab: 'participants', weeks: studyActivityWeeksFixture },
} satisfies Meta<typeof StudyExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Recruiting: Story = { name: '모집 중' };
export const Closed: Story = {
  name: '모집 마감',
  args: { study: { ...studyDetailFixture, recruitment: 'closed', inquiry: null } },
};
export const Activity: Story = { name: '활동 인증', args: { initialTab: 'activity' } };
export const ActivityCompleted: Story = {
  name: '이번 주 인증 완료',
  args: {
    initialTab: 'activity',
    weeks: studyActivityWeeksFixture.map((week) =>
      week.isCurrent ? { ...week, stamp: 'done' } : week,
    ),
  },
};
export const ActivityManyWeeks: Story = {
  name: '주차가 많은 경우',
  args: {
    initialTab: 'activity',
    weeks: Array.from({ length: 12 }, (_, index) => ({
      id: `week-${index + 1}`,
      label: `${index + 1}주`,
      weekLabel: `${index + 1}주차`,
      isCurrent: index === 11,
      stamp: index === 11 ? 'pending' : 'done',
    })),
  },
};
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
