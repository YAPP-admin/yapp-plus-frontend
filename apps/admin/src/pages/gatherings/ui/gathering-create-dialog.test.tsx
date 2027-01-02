/** 소모임 만들기의 입력 오류 안내, 회원 고르기와 저장 전 안내를 검증합니다. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OverlayProvider } from 'overlay-kit';
import { expect, it, vi } from 'vitest';
import { gatheringFormDefaults, gatheringFormSchema } from '../model/gathering-form';
import { GatheringCreateDialog } from './gathering-create-dialog';

const GENERATIONS = [
  { generationId: 1, generationNumber: 29, generationName: '29기' },
  { generationId: 2, generationNumber: 28, generationName: '28기' },
];

function renderDialog() {
  const onClose = vi.fn<() => void>();
  render(
    <OverlayProvider>
      <GatheringCreateDialog generations={GENERATIONS} currentGenerationId={1} onClose={onClose} />
    </OverlayProvider>,
  );

  return onClose;
}

function getErrors(change: Partial<ReturnType<typeof gatheringFormDefaults>>) {
  const result = gatheringFormSchema.safeParse({
    ...gatheringFormDefaults(1),
    title: '소모임',
    startDate: '2026-12-21',
    endDate: '2027-02-20',
    leaderIds: [1],
    memberIds: [2],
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
    '모임장을 골라 주세요.',
    '멤버를 1명 이상 추가해 주세요.',
  ]) {
    expect(screen.getByText(message)).toBeVisible();
  }

  const title = screen.getByRole('textbox', { name: /소모임 이름/ });
  await waitFor(() => expect(title).toHaveFocus());
  await user.type(title, '스터디');
  expect(screen.queryByText('소모임 이름을 입력해 주세요.')).not.toBeInTheDocument();
});

it('모임장으로 고른 회원을 멤버에서 빼고 검색 결과에도 보여 주지 않는다', async () => {
  const user = userEvent.setup();
  renderDialog();
  const leader = screen.getByRole('searchbox', { name: /모임장 \*?$|^모임장/ });
  const member = screen.getByRole('searchbox', { name: /^멤버/ });

  await user.type(member, '회원 1');
  await user.click(screen.getByRole('button', { name: /예시 회원 1/ }));
  expect(within(screen.getByRole('list', { name: '고른 멤버' })).getByText(/회원 1/)).toBeVisible();

  await user.type(leader, '회원 1');
  await user.click(
    within(screen.getByRole('list', { name: '모임장 검색 결과' })).getByRole('button'),
  );
  expect(screen.getByRole('list', { name: '고른 모임장' })).toHaveTextContent('예시 회원 1');
  expect(screen.queryByRole('list', { name: '고른 멤버' })).not.toBeInTheDocument();

  await user.type(member, '회원 1');
  expect(screen.getByText('검색 결과가 없어요.')).toBeVisible();
});

it('입력을 모두 채워도 저장하지 않았다고 알리고 모달과 입력을 유지한다', async () => {
  const user = userEvent.setup();
  const onClose = renderDialog();

  await user.type(screen.getByRole('textbox', { name: /소모임 이름/ }), '스터디');

  for (const label of ['활동 시작', '활동 종료']) {
    await user.click(screen.getByRole('button', { name: `${label}, 선택` }));
    await user.click(await screen.findByRole('button', { name: '확인' }));
  }

  await user.type(screen.getByRole('searchbox', { name: /^모임장/ }), '회원 1');
  await user.click(screen.getByRole('button', { name: /예시 회원 1/ }));
  await user.type(screen.getByRole('searchbox', { name: /^멤버/ }), '회원 2');
  await user.click(screen.getByRole('button', { name: /예시 회원 2/ }));
  await user.click(screen.getByRole('button', { name: '저장' }));

  expect(await screen.findByText(/아직 저장할 수 없어요/)).toBeVisible();
  expect(screen.getByRole('textbox', { name: /소모임 이름/ })).toHaveValue('스터디');
  expect(onClose).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: '취소' }));
  expect(onClose).toHaveBeenCalledOnce();
});

it.each<[Parameters<typeof getErrors>[0], string[]]>([
  [{}, []],
  [{ title: '가'.repeat(30) }, []],
  [{ title: '가'.repeat(31) }, ['소모임 이름은 30자까지 입력할 수 있어요.']],
  [{ title: '  ' }, ['소모임 이름을 입력해 주세요.']],
  [{ endDate: '2026-12-21' }, []],
  [{ endDate: '2026-12-20' }, ['활동 종료일은 시작일보다 빠를 수 없어요.']],
  [{ openChatUrl: 'https://open.kakao.com/o/example' }, []],
  [{ openChatUrl: 'open.kakao.com/o/example' }, ['https://로 시작하는 주소를 입력해 주세요.']],
  [{ generationIds: [] }, ['기수를 하나 이상 골라 주세요.']],
  [{ memberCategories: [] }, ['회원 분류를 하나 이상 골라 주세요.']],
  [
    { title: '', endDate: '2026-12-20' },
    ['소모임 이름을 입력해 주세요.', '활동 종료일은 시작일보다 빠를 수 없어요.'],
  ],
])('%j 입력을 검사한다', (change, messages) => {
  expect(getErrors(change)).toEqual(messages);
});
