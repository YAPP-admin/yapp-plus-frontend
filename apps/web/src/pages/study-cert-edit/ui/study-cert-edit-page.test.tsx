/** 기존 사진과 새 파일을 합친 편집 한도와 수정 제출 계약을 검증합니다. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { StudyCertEditPage, type StudyCertEditSubmission } from './study-cert-edit-page';

it('기존 사진과 새 사진을 합쳐 10장까지만 원본 ID에 전달한다', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn<(value: StudyCertEditSubmission) => void>();
  const savedPhotos = Array.from({ length: 8 }, (_, i) => ({
    src: `/photo-${i}.png`,
    alt: `사진 ${i + 1}`,
  }));
  const post = {
    id: 'original',
    weekId: 'week',
    body: '기존 본문',
    photos: savedPhotos,
    isMine: true,
    canEdit: true,
  } as const;
  const props = {
    post,
    weeks: [{ id: post.weekId, weekLabel: '1주차' }],
    requirements: { minPhotos: 1, bodyRequired: true },
    onSubmit,
    onCancel: vi.fn<() => void>(),
  };
  const view = render(<StudyCertEditPage {...props} />);
  const files = [1, 2, 3].map((i) => new File(['a'], `${i}.png`, { type: 'image/png' }));
  await user.upload(screen.getByLabelText('사진 선택'), files);
  expect(screen.getAllByRole('img')).toHaveLength(10);
  expect(screen.getByRole('alert')).toHaveTextContent('최대 10장');
  expect(screen.getByText('대표 사진')).toBeVisible();
  const submit = screen.getByRole('button', { name: '수정 완료' });
  await user.click(submit);
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    postId: post.id,
    weekId: post.weekId,
    draft: {
      body: post.body,
      savedPhotos,
      photos: files.slice(0, 2).map((file): unknown => expect.objectContaining({ file })),
    },
  });
  view.rerender(<StudyCertEditPage {...props} post={{ ...post, canEdit: false }} />);
  expect(submit).toBeDisabled();
});
