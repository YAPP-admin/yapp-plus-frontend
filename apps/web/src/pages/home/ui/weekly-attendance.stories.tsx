/** 주간 조회 없이 실제 달력과 결과 버튼을 같은 세션 날짜로 비교한다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { WeeklyAttendance } from './weekly-attendance';
import { container, sessionCard } from './home-page.css';

const meta = {
  title: '웹/홈 주간 출결',
  id: 'home-weekly-attendance',
  component: WeeklyAttendance,
  decorators: [
    (Story) => (
      <div className={container} style={{ padding: 16 }}>
        <section className={sessionCard} aria-label="이번 주 세션">
          <Story />
        </section>
      </div>
    ),
  ],
  args: { weekStartDate: '2026-11-01', today: '2026-11-07' },
} satisfies Meta<typeof WeeklyAttendance>;
export default meta;
type Story = StoryObj<typeof meta>;
const session = { date: '2026-11-07', type: 'REGULAR' } as const;

export const Present: Story = { args: { session: { ...session, result: 'present' } } };
export const Late: Story = { args: { session: { ...session, result: 'late' } } };
export const Absent: Story = { args: { session: { ...session, result: 'absent' } } };
