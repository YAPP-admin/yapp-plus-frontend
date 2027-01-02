/** 서버 조회와 독립적으로 같은 판정이 날짜와 결과 버튼에 함께 반영되는지 확인한다. */
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { WeeklyAttendance } from './weekly-attendance';

const week = { weekStartDate: '2026-11-01', today: '2026-11-07' };
const regular = { date: week.today, type: 'REGULAR' } as const;

it('지각을 결석으로 정정하면 날짜와 비활성 버튼이 함께 바뀐다', () => {
  const { rerender } = render(
    <WeeklyAttendance {...week} session={{ ...regular, result: 'late' }}>
      <button type="button">출석하기</button>
    </WeeklyAttendance>,
  );
  const calendar = within(screen.getByLabelText('주간 일정'));
  expect(calendar.getByLabelText('2026-11-07 지각')).toHaveAttribute('aria-current', 'date');
  expect(calendar.getByText('지각')).toBeVisible();
  expect(screen.getByRole('button', { name: '지각했어요' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: '출석하기' })).not.toBeInTheDocument();

  rerender(<WeeklyAttendance {...week} session={{ ...regular, result: 'absent' }} />);
  expect(calendar.getByLabelText('2026-11-07 결석')).toHaveTextContent('7');
  expect(calendar.getByText('결석')).toBeVisible();
  expect(screen.getByRole('button', { name: '결석했어요' })).toBeDisabled();
  expect(screen.queryByText(/지각/)).not.toBeInTheDocument();
});

it('표시 주간 밖의 판정은 다른 주의 같은 요일에 붙이지 않는다', () => {
  render(
    <WeeklyAttendance {...week} session={{ ...regular, date: '2026-11-14', result: 'late' }} />,
  );
  const calendar = within(screen.getByLabelText('주간 일정'));
  expect(calendar.getByLabelText(week.today)).toHaveAttribute('aria-current', 'date');
  expect(calendar.queryByText('지각')).not.toBeInTheDocument();
});
