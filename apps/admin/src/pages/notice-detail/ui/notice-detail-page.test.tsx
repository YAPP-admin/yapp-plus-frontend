import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import type { AdminPostRecipientResponse } from '@yapp-plus/api/generated';
import { NoticeReaders } from './notice-readers';

const recipients: AdminPostRecipientResponse[] = [
  {
    userId: 2,
    name: '김회원',
    generationNumber: 32,
    position: 'WEB',
    read: true,
    readAt: '2026-11-24T09:00:00Z',
  },
  {
    userId: 1,
    name: '이회원',
    generationNumber: 32,
    position: 'DESIGN',
    read: false,
    readAt: null,
  },
];

it('생성 SDK 수신자 응답을 읽음 현황 표에 표시한다', () => {
  render(<NoticeReaders readers={recipients} />);

  const table = within(screen.getByRole('region', { name: '읽음 현황 표' })).getByRole('table');
  expect(within(table).getByText('김회원')).toBeVisible();
  expect(within(table).getByText('32기 · WEB')).toBeVisible();
  expect(within(table).getByLabelText('읽음')).toBeVisible();
  expect(within(table).getByLabelText('안 읽음')).toBeVisible();
});

it('생성 응답의 기본 순서를 유지하고 헤더로 정렬한 뒤 복원한다', async () => {
  const user = userEvent.setup();
  render(<NoticeReaders readers={recipients.toReversed()} />);
  const table = within(screen.getByRole('table'));
  const names = () =>
    table
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.textContent);
  expect(names()[0]).toContain('이회원');
  const header = table.getByRole('button', { name: '이름' });
  await user.click(header);
  expect(names()[0]).toContain('김회원');
  await user.click(header);
  expect(names()[0]).toContain('이회원');
  await user.click(header);
  expect(names()[0]).toContain('이회원');
});
