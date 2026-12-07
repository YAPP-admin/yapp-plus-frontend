/** 뷰어의 사진 이동과 명시적인 뒤로가기·Escape 닫기를 검증합니다. */
import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { ImageViewer, type ImageViewerItem } from './image-viewer';

const ITEMS: ImageViewerItem[] = [
  { id: 'first', src: 'https://images.example.com/first.png', alt: '첫 사진' },
  { id: 'second', src: 'https://images.example.com/second.png', alt: '두 번째 사진' },
];

function Gallery({ items = ITEMS }: { items?: ImageViewerItem[] }) {
  const [imageId, setImageId] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setImageId(items[0]?.id ?? null)}>
        사진 열기
      </button>
      <ImageViewer
        items={items}
        navigation={{ imageId, onSelect: setImageId, onClose: () => setImageId(null) }}
      />
    </>
  );
}

it('선택 사진을 열고 버튼·방향키로 이동하며 순환하지 않고 뒤로가기 버튼으로 닫는다', async () => {
  const user = userEvent.setup();
  render(<Gallery />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  const dialog = screen.getByRole('dialog', { name: '이미지 전체보기' });
  expect(within(dialog).getByAltText('첫 사진')).toHaveAttribute('src', ITEMS[0]?.src);
  expect(within(dialog).getByRole('button', { name: '이전 사진' })).toBeDisabled();
  await user.click(within(dialog).getByRole('button', { name: '다음 사진' }));
  expect(within(dialog).getByText('2 / 2')).toBeVisible();
  await waitFor(() => expect(within(dialog).getAllByRole('img')).toHaveLength(1));
  expect(within(dialog).getByRole('button', { name: '다음 사진' })).toBeDisabled();
  await user.keyboard('{ArrowLeft}');
  expect(within(dialog).getByText('1 / 2')).toBeVisible();
  await user.click(within(dialog).getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('사진과 배경을 눌러도 뷰어를 닫지 않는다', async () => {
  const user = userEvent.setup();
  render(<Gallery />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  const dialog = screen.getByRole('dialog', { name: '이미지 전체보기' });
  await user.click(within(dialog).getByAltText('첫 사진'));
  expect(dialog).toBeVisible();
  await user.click(dialog);
  expect(dialog).toBeVisible();
});

it('사진 실패 후에도 이동하고 조회 결과에서 사진이 사라지면 뷰어를 닫는다', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Gallery />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  fireEvent.error(screen.getByAltText('첫 사진'));
  expect(screen.getByText('이미지를 표시하지 못했어요.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '다음 사진' }));
  fireEvent.load(screen.getByAltText('두 번째 사진'));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  rerender(<Gallery items={[]} />);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('한 장의 만료 사진도 닫을 수 있고 Escape 닫기 요청을 화면에 전달한다', async () => {
  render(<Gallery items={[{ id: 'expired', src: null, alt: '만료 사진' }]} />);
  await userEvent.click(screen.getByRole('button', { name: '사진 열기' }));
  const dialog = screen.getByRole('dialog');
  expect(screen.queryByRole('button', { name: '다음 사진' })).not.toBeInTheDocument();
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
