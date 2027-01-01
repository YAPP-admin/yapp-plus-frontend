import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { expect, it, vi } from 'vitest';
import { DatePicker, TimePicker } from './index';

const TODAY = { year: 2020, month: 1, day: 1 };

function DateHarness({ onChange }: { onChange: (value: typeof TODAY) => void }) {
  const [value, setValue] = useState(TODAY);

  return (
    <DatePicker
      value={value}
      today={TODAY}
      locale="ko-KR"
      onValueChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

function TimeHarness({
  onChange,
}: {
  onChange: (value: { hour: number; minute: number }) => void;
}) {
  const [value, setValue] = useState({ hour: 23, minute: 58 });

  return (
    <TimePicker
      value={value}
      minuteStep={1}
      locale="ko-KR"
      onValueChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

it('날짜 선택기 래퍼를 통과한 ref가 실제 루트에 연결된다', () => {
  const ref = createRef<HTMLDivElement>();
  const today = { year: 2026, month: 10, day: 31 };
  const { container, unmount } = render(
    <DatePicker ref={ref} defaultValue={today} today={today} locale="ko-KR" />,
  );

  expect(ref.current).toBeInstanceOf(HTMLDivElement);
  expect(container).toContainElement(ref.current);
  unmount();
  expect(ref.current).toBeNull();
});

it('시간 선택기와 휠 선택기를 통과한 ref가 실제 루트에 연결된다', () => {
  const ref = createRef<HTMLDivElement>();
  const { container, unmount } = render(
    <TimePicker ref={ref} defaultValue={{ hour: 14, minute: 30 }} minuteStep={5} locale="ko-KR" />,
  );

  expect(ref.current).toBeInstanceOf(HTMLDivElement);
  expect(container).toContainElement(ref.current);
  unmount();
  expect(ref.current).toBeNull();
});

it('제어되는 날짜 선택기가 선택값을 콜백으로 전달하고 다시 표시한다', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn<(value: { year: number; month: number; day: number }) => void>();
  render(<DateHarness onChange={onChange} />);

  await user.click(screen.getByRole('button', { name: '2020년 1월 2일 목요일' }));
  expect(onChange).toHaveBeenCalledWith({ year: 2020, month: 1, day: 2 });
  expect(screen.getByRole('gridcell', { selected: true })).toHaveTextContent(/^2$/);
});

it('제어되는 시간 선택기가 키보드 변경을 콜백으로 전달하고 다시 표시한다', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn<(value: { hour: number; minute: number }) => void>();
  render(<TimeHarness onChange={onChange} />);
  const minute = screen.getByRole('spinbutton', { name: '분' });
  expect(minute).toHaveAttribute('aria-valuenow', '58');

  minute.focus();
  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(minute).toHaveAttribute('aria-valuenow', '59'));
  expect(onChange).toHaveBeenCalledWith({ hour: 23, minute: 59 });
});
