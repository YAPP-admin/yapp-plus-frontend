/** 목록에 공급한 표시 순서와 유형별 사용자 의도를 검증합니다. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { expect, it, vi } from 'vitest';
import type { MoimListItem } from '../model/moim-list';
import { MoimListPage } from './moim-list-page';

const FLASH: MoimListItem = {
  type: 'flash',
  id: '1',
  title: '저녁 러닝',
  description: '반포에서 모여요',
  imageUrl: '/run.png',
  generation: 28,
  dateLabel: '12.20 (일)',
  time: null,
  recruitment: 'open',
  participantCount: 3,
  capacity: 3,
};
const STUDY: MoimListItem = {
  ...FLASH,
  type: 'study',
  title: '논문 읽기',
  generation: 26,
  time: '20:00',
  recruitment: 'closed',
};
const ITEMS = [
  FLASH,
  STUDY,
  { ...FLASH, id: '2', title: '지난 번개', dateLabel: '01.03 (토)', recruitment: 'closed' },
] as const;

function setup(items: readonly MoimListItem[] = ITEMS) {
  type Props = ComponentProps<typeof MoimListPage>;
  const actions = {
    onSelect: vi.fn<Props['onSelect']>(),
    onCreateFlash: vi.fn<NonNullable<Props['onCreateFlash']>>(),
    onFilterChange: vi.fn<Props['onFilterChange']>(),
  };
  const view = render(<MoimListPage items={items} filter="all" {...actions} />);

  return { ...view, actions, user: userEvent.setup() };
}

it('전체 기수와 지난 모임을 입력 순서로 표시하고 필터는 상위 선택값을 따른다', async () => {
  const { actions, user, rerender } = setup();
  const list = within(screen.getByRole('list', { name: '모임 목록' }));
  const cards = list.getAllByRole('button');
  expect(cards).toHaveLength(3);
  expect(cards[0]).toHaveAccessibleName(
    /번개 모집 중 28기 저녁 러닝 .*12\.20 \(일\) 시간 추후 협의 3 \/ 3명/,
  );
  expect(cards[1]).toHaveAccessibleName(/소모임 마감 26기 논문 읽기 .*20:00/);
  expect(cards[2]).toHaveAccessibleName(/지난 번개/);
  expect(screen.queryByRole('button', { name: '번개 만들기' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('radio', { name: '소모임' }));
  expect(actions.onFilterChange).toHaveBeenCalledExactlyOnceWith('study');
  expect(screen.getByRole('radio', { name: '전체' })).toBeChecked();
  rerender(<MoimListPage items={ITEMS} filter="study" {...actions} />);
  expect(list.getAllByRole('button')).toHaveLength(1);
  expect(list.getByRole('button')).toHaveAccessibleName(/^마감 26기 논문 읽기/);
  expect(screen.queryByRole('button', { name: '번개 만들기' })).not.toBeInTheDocument();

  rerender(<MoimListPage items={ITEMS} filter="flash" {...actions} />);
  expect(list.getAllByRole('button')).toHaveLength(2);
  expect(list.getAllByRole('button')[0]).toHaveAccessibleName(/^모집 중 28기 저녁 러닝/);
  expect(list.getAllByRole('button')[1]).toHaveAccessibleName(/지난 번개/);
  await user.click(screen.getByRole('button', { name: '번개 만들기' }));
  expect(actions.onCreateFlash).toHaveBeenCalledExactlyOnceWith();
  expect(actions.onSelect).not.toHaveBeenCalled();
});

it('ID가 겹쳐도 클릭과 키보드 선택이 각각 정확한 유형과 ID를 한 번 전달한다', async () => {
  const { actions, user } = setup();
  await user.click(screen.getByRole('button', { name: /저녁 러닝/ }));
  await user.tab();
  await user.keyboard('{Enter}');
  expect(actions.onSelect.mock.calls).toEqual([
    [{ type: 'flash', id: '1' }],
    [{ type: 'study', id: '1' }],
  ]);
});

it('필터에 맞는 항목이 없어도 유형을 변경하거나 번개를 만들 수 있다', async () => {
  const { actions, user, rerender } = setup([STUDY]);
  rerender(<MoimListPage items={[STUDY]} filter="flash" {...actions} />);
  expect(screen.getByText('아직 모임이 없어요.')).toBeVisible();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '번개 만들기' })).toBeEnabled();
  await user.click(screen.getByRole('radio', { name: '전체' }));
  expect(actions.onFilterChange).toHaveBeenCalledExactlyOnceWith('all');
});

it('이미지가 실패하면 자리 크기를 유지하고 이미지가 바뀌면 다시 표시한다', () => {
  const { rerender } = setup([STUDY]);
  const button = screen.getByRole('button', { name: /논문 읽기/ });
  const image = within(button).getByAltText('');

  // 이미지 다운로드 실패는 userEvent로 재현할 수 없습니다.
  fireEvent.error(image);
  expect(button).toBeVisible();
  expect(within(button).queryByAltText('')).not.toBeInTheDocument();
  expect(within(button).queryByRole('img')).not.toBeInTheDocument();
  rerender(
    <MoimListPage
      items={[{ ...STUDY, imageUrl: '/new.png' }]}
      filter="all"
      onFilterChange={() => {}}
      onSelect={() => {}}
      onCreateFlash={() => {}}
    />,
  );
  const updated = screen.getByRole('button', { name: /논문 읽기/ });
  expect(within(updated).getByAltText('')).toHaveAttribute('src', '/new.png');
});

it('정원이 없는 모임은 현재 인원만 표시한다', () => {
  setup([{ ...STUDY, capacity: null }]);
  expect(screen.getByText('3명')).toBeVisible();
});
