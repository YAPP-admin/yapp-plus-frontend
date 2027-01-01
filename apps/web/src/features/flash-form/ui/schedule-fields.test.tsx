/** 입력 조합, 미정 전환, 시트 확정·취소와 오류의 접근성 연결을 확인합니다. */
import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { FlashScheduleFields, FlashRecruitmentFields } from './schedule-fields';
import type { FlashScheduleDraft } from '../model/schedule';

const draft = {
  startsDate: '2026-03-21',
  startsTime: '15:00',
  timeUndecided: false,
  recruitmentDeadlineDate: '2026-03-19',
  recruitmentDeadlineTime: '23:59',
  capacity: '',
  openChatUrl: '',
};

function setup() {
  const user = userEvent.setup();
  const change = vi.fn<(next: FlashScheduleDraft) => void>();

  function Form() {
    const [value, setValue] = useState(draft);

    return (
      <FlashScheduleFields
        value={value}
        onChange={(next) => {
          setValue(next);
          change(next);
        }}
      />
    );
  }

  render(<Form />);

  return { user, change };
}

it('미정 전환은 날짜와 모집 조건을 그대로 두고 해제 시 시작 시각을 복원한다', async () => {
  const { user, change } = setup();
  const check = screen.getByRole('checkbox', { name: '나중에 정할게요' });
  await user.click(check);
  expect(change).toHaveBeenCalledWith({ ...draft, timeUndecided: true });
  expect(screen.getByRole('button', { name: /시작 시간 선택, 미정/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /번개 날짜 선택, 2026.03.21/ })).toBeEnabled();
  await user.click(check);
  expect(screen.getByRole('button', { name: /시작 시간 선택, 15:00/ })).toBeEnabled();
});

it('마감 날짜를 임시로 바꿔도 닫으면 취소되고 확인할 때 한 번만 전달한다', async () => {
  const { user, change } = setup();
  const trigger = screen.getByRole('button', { name: /모집 마감 날짜 선택/ });
  async function choose() {
    await user.click(trigger);
    await user.click(await screen.findByRole('button', { name: '2026년 3월 20일 금요일' }));
  }
  await choose();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(change).not.toHaveBeenCalled();
  await choose();
  await user.click(screen.getByRole('button', { name: '확인' }));
  expect(change).toHaveBeenCalledExactlyOnceWith({
    ...draft,
    recruitmentDeadlineDate: '2026-03-20',
  });
});

it('마감 시각과 정원, 선택 링크를 누락이나 자동 보정 없이 함께 전달한다', async () => {
  const { user, change } = setup();
  await user.click(screen.getByRole('button', { name: /모집 마감 시간 선택/ }));
  const minute = await screen.findByRole('spinbutton', { name: '분' });
  minute.focus();
  await user.keyboard('{ArrowUp}');
  await waitFor(() => expect(minute).toHaveValue(58));
  await user.click(screen.getByRole('button', { name: '확인' }));
  await user.type(screen.getByRole('textbox', { name: '최대 인원' }), '10');
  const link = screen.getByRole('textbox', { name: /오픈카톡 링크.*선택/ });
  expect(link).toHaveAccessibleDescription('참여한 사람에게만 보여요');
  await user.type(link, 'example.com');
  expect(change).toHaveBeenLastCalledWith({
    ...draft,
    recruitmentDeadlineTime: '23:58',
    capacity: '10',
    openChatUrl: 'example.com',
  });
});

it('추가 모집에 전달한 업무 오류를 해당 입력에 연결한다', () => {
  render(
    <FlashRecruitmentFields
      value={draft}
      onChange={vi.fn<() => void>()}
      errors={{
        capacity: '정원을 확인해 주세요.',
        recruitmentDeadlineTime: '마감 시각을 확인해 주세요.',
      }}
    />,
  );
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveAccessibleDescription('정원을 확인해 주세요.');
  expect(screen.getByRole('button', { name: /모집 마감 시간/ })).toHaveAccessibleDescription(
    '마감 시각을 확인해 주세요.',
  );
});
