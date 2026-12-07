/** 뷰어의 사진 이동·닫기와 스크롤·핀치 이후 클릭의 구분을 검증합니다. */
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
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

it('선택 사진을 열고 버튼·방향키로 이동하며 순환하지 않고 탭으로 닫는다', async () => {
  const user = userEvent.setup();
  render(<Gallery />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  const dialog = screen.getByRole('dialog', { name: '이미지 전체보기' });
  expect(within(dialog).getByAltText('첫 사진')).toHaveAttribute('src', ITEMS[0]?.src);
  expect(within(dialog).getByRole('button', { name: '이전 사진' })).toBeDisabled();
  await user.click(within(dialog).getByRole('button', { name: '다음 사진' }));
  expect(within(dialog).getByText('2 / 2')).toBeVisible();
  expect(within(dialog).getByRole('button', { name: '다음 사진' })).toBeDisabled();
  await user.keyboard('{ArrowLeft}');
  expect(within(dialog).getByText('1 / 2')).toBeVisible();
  await user.click(within(dialog).getByAltText('첫 사진'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('드래그·스크롤·핀치 직후 클릭은 무시하고 다음 정상 탭은 닫는다', async () => {
  const user = userEvent.setup();
  render(<Gallery />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  const viewport = screen.getByRole('button', { name: '사진 또는 배경을 눌러 전체보기 닫기' });
  // 네이티브 스크롤·다중 포인터 취소는 userEvent가 재현하지 않아 실제 이벤트 순서를 전달합니다.
  fireEvent.pointerDown(viewport, { pointerId: 1, clientX: 10, clientY: 10 });
  fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 10, clientY: 50 });
  fireEvent.pointerUp(viewport, { pointerId: 1 });
  fireEvent.click(viewport);
  expect(screen.getByRole('dialog')).toBeVisible();
  fireEvent.scroll(viewport);
  fireEvent.click(viewport);
  expect(screen.getByRole('dialog')).toBeVisible();
  fireEvent.pointerDown(viewport, { pointerId: 1 });
  fireEvent.pointerDown(viewport, { pointerId: 2 });
  fireEvent.pointerCancel(viewport, { pointerId: 1 });
  fireEvent.pointerCancel(viewport, { pointerId: 2 });
  fireEvent.click(viewport);
  expect(screen.getByRole('dialog')).toBeVisible();
  await user.click(viewport);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('한 장의 만료 사진도 닫을 수 있고 Escape 닫기 요청을 화면에 전달한다', async () => {
  render(<Gallery items={[{ id: 'expired', src: null, alt: '만료 사진' }]} />);
  await userEvent.click(screen.getByRole('button', { name: '사진 열기' }));
  const dialog = screen.getByRole('dialog');
  expect(screen.queryByRole('button', { name: '다음 사진' })).not.toBeInTheDocument();
  // DOM 환경은 Escape의 네이티브 cancel 동작을 실행하지 않습니다.
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
