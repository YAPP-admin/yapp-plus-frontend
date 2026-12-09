/** Storybook 미리보기에서 실제 모달을 열고 닫을 수 있는지 검증합니다. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import meta from './attendance-report-summary.stories';

it('보고 내용 모달을 닫은 뒤 다시 열 수 있다', async () => {
  const Preview = meta.component;
  render(<Preview values={{ types: ['LATE'], reason: '교통 지연' }} submittedAt={null} />);
  const dialog = await screen.findByRole('dialog', { name: '보고한 출결 사유예요' });
  dialog.style.transform = 'none';
  expect(screen.getByText('교통 지연')).toBeVisible();
  const user = userEvent.setup();
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: '출결 보고 확인하기' }));
  expect(await screen.findByRole('dialog', { name: '보고한 출결 사유예요' })).toBeVisible();
});
