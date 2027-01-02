/** 인증 확인 전후의 초안 보존과 제출 경계를 검증합니다. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { StudyCertComposePage, type StudyCertComposePageProps } from './study-cert-compose-page';

function setup(overrides: Partial<StudyCertComposePageProps> = {}) {
  const props = {
    studyId: 'study',
    weeks: [
      { id: 'now', weekLabel: '6주차' },
      { id: 'past', weekLabel: '2주차' },
    ],
    initialWeekId: 'now',
    requirements: { minPhotos: 1, bodyRequired: true },
    canCreateCertification: true,
    onSubmit: vi.fn<StudyCertComposePageProps['onSubmit']>(),
    onCancel: vi.fn<StudyCertComposePageProps['onCancel']>(),
    ...overrides,
  };
  const view = render(<StudyCertComposePage {...props} />);

  return {
    ...view,
    props,
    user: userEvent.setup(),
    week: screen.getByRole('combobox', { name: '주차' }),
    body: screen.getByRole('textbox', { name: /내용/ }),
    submit: screen.getByRole('button', { name: '올리기' }),
  };
}

it('주차 변경과 공개 확인 취소는 초안을 유지하고 최종 확인만 한 번 전달한다', async () => {
  const { props, user, week, body, submit } = setup();
  expect(week).toHaveTextContent('6주차');
  await user.type(body, '함께 읽었어요');
  expect(submit).toBeDisabled();
  const file = new File(['photo'], 'photo.png', { type: 'image/png' });
  await user.upload(screen.getByLabelText('사진 선택'), file);
  await user.click(week);
  const options = await screen.findAllByRole('option');
  expect(options.map((option) => option.textContent)).toEqual(['6주차', '2주차']);
  await user.click(screen.getByRole('option', { name: '2주차' }));
  await user.click(submit);
  const dialog = await screen.findByRole('alertdialog', { name: '인증 게시물을 올릴까요?' });
  expect(dialog).toHaveAccessibleDescription('YAPP 멤버 모두에게 공개돼요.');
  await user.click(within(dialog).getByRole('button', { name: '취소' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  await waitFor(() => expect(submit).toHaveFocus());
  expect(props.onSubmit).not.toHaveBeenCalled();
  expect(props.onCancel).not.toHaveBeenCalled();
  expect(week).toHaveTextContent('2주차');
  expect(body).toHaveValue('함께 읽었어요');
  expect(screen.getByRole('img', { name: '선택한 사진 1' })).toBeVisible();
  await user.click(submit);
  const confirm = within(await screen.findByRole('alertdialog'));
  await user.dblClick(confirm.getByRole('button', { name: '올리기' }));
  expect(props.onSubmit).toHaveBeenCalledExactlyOnceWith({
    studyId: 'study',
    weekId: 'past',
    draft: { body: '함께 읽었어요', photos: [expect.objectContaining({ file })] },
  });
});

it('사진 선택 예시에서는 공백 본문을 차단하며 뒤로가기는 등록하지 않는다', async () => {
  const { props, user, body, submit } = setup({
    requirements: { minPhotos: 0, bodyRequired: true },
  });
  await user.type(body, '   ');
  expect(submit).toBeDisabled();
  await user.type(body, '완료');
  expect(submit).toBeEnabled();
  await user.click(screen.getByRole('button', { name: '뒤로가기' }));
  expect(props.onCancel).toHaveBeenCalledOnce();
  expect(props.onSubmit).not.toHaveBeenCalled();
});

it('내용 선택 예시로 확인창을 연 뒤 작성 권한이 사라지면 등록할 수 없다', async () => {
  const { user, props, submit, rerender } = setup({
    requirements: { minPhotos: 1, bodyRequired: false },
  });
  await user.upload(
    screen.getByLabelText('사진 선택'),
    new File(['photo'], 'photo.png', { type: 'image/png' }),
  );
  await user.click(submit);
  const dialog = within(await screen.findByRole('alertdialog'));
  rerender(<StudyCertComposePage {...props} canCreateCertification={false} />);
  const confirm = dialog.getByRole('button', { name: '올리기' });
  expect(confirm).toBeDisabled();
  await user.click(confirm);
  expect(props.onSubmit).not.toHaveBeenCalled();
});

it.each([{ canCreateCertification: false }, { weeks: [] }, { initialWeekId: 'unknown' }])(
  '허용되지 않은 작성 조건은 등록을 차단한다 %o',
  async (overrides) => {
    const { user, props, submit } = setup({
      ...overrides,
      requirements: { minPhotos: 0, bodyRequired: false },
    });
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  },
);
