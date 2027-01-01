/** 생성 폼에서 두 입력 영역의 오류, 포커스와 취소 동작을 함께 검증합니다. */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { FlashCreatePage, type FlashCreateDraft } from './flash-create-page';

it('제출 후에만 오류를 표시하고 입력을 고칠 때 다음 오류로 포커스를 옮길 수 있다', async () => {
  const user = userEvent.setup();
  const submit = vi.fn<(draft: FlashCreateDraft) => void>();
  const cancel = vi.fn<() => void>();
  render(
    <FlashCreatePage
      referenceTime={Date.parse('2026-12-14T12:00:00+09:00')}
      onSubmit={submit}
      onCancel={cancel}
    />,
  );
  const title = screen.getByRole('textbox', { name: '번개 이름' });
  const create = screen.getByRole('button', { name: '번개 만들기' });
  expect(screen.queryByText('번개 이름을 입력해 주세요.')).not.toBeInTheDocument();
  await user.click(create);
  await waitFor(() => expect(title).toHaveFocus());
  expect(title).toHaveAccessibleDescription(/번개 이름을 입력해 주세요/);
  const date = screen.getByRole('button', { name: /번개 날짜 선택/ });
  expect(date).toHaveAccessibleDescription('번개 날짜를 선택해 주세요.');
  await user.keyboard('저녁 산책');
  expect(title).not.toBeInvalid();
  await user.type(screen.getByRole('textbox', { name: '내용' }), '함께 걸어요');
  await user.click(create);
  await waitFor(() => expect(screen.getByRole('button', { name: '대표 사진 추가' })).toHaveFocus());
  await user.upload(
    screen.getByLabelText('대표 사진 선택'),
    new File(['photo'], 'photo.png', { type: 'image/png' }),
  );
  await user.click(create);
  await waitFor(() => expect(date).toHaveFocus());
  await user.click(screen.getByRole('button', { name: '뒤로가기' }));
  expect(cancel).toHaveBeenCalledOnce();
  expect(submit).not.toHaveBeenCalled();
});
