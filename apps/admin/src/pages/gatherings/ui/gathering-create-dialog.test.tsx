/** 소모임 만들기의 입력 오류 안내와 저장 전 안내를 검증합니다. */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OverlayProvider } from 'overlay-kit';
import { expect, it, vi } from 'vitest';
import {
  gatheringFormDefaults,
  gatheringFormSchema,
  type GatheringFormValues,
} from '../model/gathering-form';
import { GatheringCreateDialog } from './gathering-create-dialog';

function renderDialog() {
  const onClose = vi.fn<() => void>();
  render(
    <OverlayProvider>
      <GatheringCreateDialog onClose={onClose} />
    </OverlayProvider>,
  );

  return onClose;
}

function getErrors(change: Partial<GatheringFormValues>) {
  const result = gatheringFormSchema.safeParse({
    ...gatheringFormDefaults,
    title: '소모임',
    startDate: '2026-12-21',
    endDate: '2027-02-20',
    ...change,
  });

  return result.success ? [] : result.error.issues.map(({ message }) => message);
}

it('빈 채로 저장하면 필수 입력마다 안내하고 첫 오류로 이동한다', async () => {
  const user = userEvent.setup();
  renderDialog();

  await user.click(screen.getByRole('button', { name: '저장' }));

  for (const message of [
    '소모임 이름을 입력해 주세요.',
    '활동 시작일을 선택해 주세요.',
    '활동 종료일을 선택해 주세요.',
  ]) {
    expect(screen.getByText(message)).toBeVisible();
  }

  const title = screen.getByRole('textbox', { name: /소모임 이름/ });
  await waitFor(() => expect(title).toHaveFocus());
  await user.type(title, '스터디');
  expect(screen.queryByText('소모임 이름을 입력해 주세요.')).not.toBeInTheDocument();
});

it('입력을 모두 채워도 저장하지 않았다고 알리고 모달과 입력을 유지한다', async () => {
  const user = userEvent.setup();
  const onClose = renderDialog();

  await user.type(screen.getByRole('textbox', { name: /소모임 이름/ }), '스터디');

  for (const label of ['활동 시작', '활동 종료']) {
    await user.click(screen.getByRole('button', { name: `${label}, 선택` }));
    await user.click(await screen.findByRole('button', { name: '확인' }));
  }

  await user.click(screen.getByRole('button', { name: '저장' }));

  expect(await screen.findByText(/아직 저장할 수 없어요/)).toBeVisible();
  expect(screen.getByRole('textbox', { name: /소모임 이름/ })).toHaveValue('스터디');
  expect(onClose).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: '취소' }));
  expect(onClose).toHaveBeenCalledOnce();
});

it.each<[Partial<GatheringFormValues>, string[]]>([
  [{}, []],
  [{ title: '가'.repeat(30) }, []],
  [{ title: '가'.repeat(31) }, ['소모임 이름은 30자까지 입력할 수 있어요.']],
  [{ title: '  ' }, ['소모임 이름을 입력해 주세요.']],
  [{ endDate: '2026-12-21' }, []],
  [{ endDate: '2026-12-20' }, ['활동 종료일은 시작일보다 빠를 수 없어요.']],
  [{ openChatUrl: 'https://open.kakao.com/o/example' }, []],
  [{ openChatUrl: 'open.kakao.com/o/example' }, ['https://로 시작하는 주소를 입력해 주세요.']],
  [
    { title: '', endDate: '2026-12-20' },
    ['소모임 이름을 입력해 주세요.', '활동 종료일은 시작일보다 빠를 수 없어요.'],
  ],
])('%j 입력을 검사한다', (change, messages) => {
  expect(getErrors(change)).toEqual(messages);
});
