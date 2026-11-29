/** 사용자별 분류·회식 합산·독립 필터·빈 상태와 키보드 탭 선택을 검증합니다. */
import { type ReactNode, useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import {
  getSettlementListRows,
  parseSettlementListSelection,
  type SettlementListEntry,
} from '../model/settlement-list';
import { SettlementListPage } from './settlement-list-page';

vi.mock('@/app/navigation/back-button', () => ({ BackButton: () => <button>뒤로가기</button> }));
vi.mock('@/app/navigation/activity-link', () => ({
  ActivityLink: ({
    children,
    activityParams,
  }: {
    children: ReactNode;
    activityParams: { diningId: string };
  }) => <a href={`/my/settlements/${activityParams.diningId}`}>{children}</a>,
}));
const ENTRIES: readonly SettlementListEntry[] = [
  {
    settlementId: 1,
    diningId: 1,
    creatorUserId: 2,
    title: '함께한 회식',
    dateLabel: '03.21 (토)',
    myPayment: { amount: 1000, completed: false },
    recipientCount: 2,
    paidCount: 1,
  },
  {
    settlementId: 2,
    diningId: 1,
    creatorUserId: 3,
    title: '함께한 회식',
    dateLabel: '03.21 (토)',
    myPayment: { amount: 2000, completed: true },
    recipientCount: 2,
    paidCount: 1,
  },
  {
    settlementId: 3,
    diningId: 1,
    creatorUserId: 1,
    title: '내가 만든 정산',
    dateLabel: '03.21 (토)',
    myPayment: null,
    recipientCount: 2,
    paidCount: 1,
  },
  {
    settlementId: 4,
    diningId: 1,
    creatorUserId: 1,
    title: '내 두 번째 정산',
    dateLabel: '03.21 (토)',
    myPayment: null,
    recipientCount: 2,
    paidCount: 2,
  },
  {
    settlementId: 5,
    diningId: 2,
    creatorUserId: 2,
    title: '완료한 회식',
    dateLabel: '03.20 (금)',
    myPayment: { amount: 3000, completed: true },
    recipientCount: 2,
    paidCount: 2,
  },
];
function Draft() {
  const [selection, setSelection] = useState(parseSettlementListSelection({}));
  return (
    <SettlementListPage
      entries={ENTRIES}
      userId={1}
      selection={selection}
      onSelectionChange={setSelection}
    />
  );
}

it('ID로 역할을 분류하고 같은 회식의 미송금액만 합산한다', () => {
  expect(getSettlementListRows(ENTRIES, 1, 'send')).toEqual([
    {
      key: '1',
      diningId: 1,
      settlementId: null,
      title: '함께한 회식',
      dateLabel: '03.21 (토)',
      completed: false,
      detail: '남은 금액 1,000원',
    },
    {
      key: '2',
      diningId: 2,
      settlementId: null,
      title: '완료한 회식',
      dateLabel: '03.20 (금)',
      completed: true,
      detail: '남은 금액 0원',
    },
  ]);
  expect(getSettlementListRows(ENTRIES, 1, 'receive').map((row) => row.key)).toEqual([
    '1:3',
    '1:4',
  ]);
  expect(getSettlementListRows(ENTRIES, 2, 'receive').map((row) => row.key)).toEqual([
    '1:1',
    '2:5',
  ]);
  expect(parseSettlementListSelection({ tab: 'other', sendFilter: 'wrong' })).toEqual({
    tab: 'send',
    sendFilter: 'all',
    receiveFilter: 'all',
  });
});

it('탭마다 필터를 보존하고 키보드로 탭을 선택한다', async () => {
  render(<Draft />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '미송금' }));
  expect(screen.queryByRole('heading', { name: '완료한 회식' })).toBeNull();
  screen.getByRole('tab', { name: /보낼 돈/ }).focus();
  await user.keyboard('{ArrowRight}{Enter}');
  expect(screen.getByRole('tab', { name: '받을 돈' })).toHaveAttribute('aria-selected', 'true');
  await user.click(screen.getByRole('button', { name: '정산 완료' }));
  expect(
    within(screen.getByRole('list', { name: '받을 돈 목록' })).getAllByRole('listitem'),
  ).toHaveLength(1);
  expect(screen.getByText('2/2명 송금')).toBeVisible();
  await user.click(screen.getByRole('tab', { name: /보낼 돈/ }));
  expect(screen.getByRole('button', { name: '미송금' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('tab', { name: '받을 돈' }));
  expect(screen.getByRole('button', { name: '정산 완료' })).toHaveAttribute('aria-pressed', 'true');
});

it('빈 입력은 가짜 금액이나 카드를 만들지 않는다', () => {
  render(
    <SettlementListPage
      entries={[]}
      userId={1}
      selection={parseSettlementListSelection({})}
      onSelectionChange={vi.fn<(value: unknown) => void>()}
    />,
  );
  expect(screen.getByText('해당하는 정산이 없어요.')).toBeVisible();
  expect(screen.queryByRole('list')).toBeNull();
});
