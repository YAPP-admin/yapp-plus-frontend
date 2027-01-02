/** 뷰어의 사진 이동과 명시적인 뒤로가기·Escape 닫기를 검증합니다. */
import { act, useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ImageViewer, type ImageViewerItem } from './image-viewer';

afterEach(() => vi.unstubAllGlobals());

const ITEMS: ImageViewerItem[] = [
  { id: 'first', src: 'https://images.example.com/first.png', alt: '첫 사진' },
  { id: 'second', src: 'https://images.example.com/second.png', alt: '두 번째 사진' },
];

it('보호 사진을 녹화에서 제외하고 조회 결과가 사라지면 즉시 숨긴다', () => {
  const navigation = {
    imageId: 'first',
    onSelect: vi.fn<(id: string) => void>(),
    onClose: vi.fn<() => void>(),
  };
  const { rerender } = render(<ImageViewer items={ITEMS} navigation={navigation} privateContent />);
  const dialog = screen.getByRole('dialog', { name: '이미지 전체보기' });
  expect(dialog).toHaveAttribute('data-analytics-private', 'true');
  expect(dialog).toHaveAttribute('data-sentry-block', 'true');
  expect(within(dialog).getByAltText('첫 사진')).toHaveAttribute('referrerpolicy', 'no-referrer');
  rerender(<ImageViewer items={[]} navigation={navigation} privateContent />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

function Gallery({
  items = ITEMS,
  onMenuChange,
}: {
  items?: ImageViewerItem[];
  onMenuChange?: (open: boolean) => void;
}) {
  const [imageId, setImageId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setImageId(items[0]?.id ?? null)}>
        사진 열기
      </button>
      <ImageViewer
        items={items}
        navigation={{
          imageId,
          onSelect: setImageId,
          onClose: () => setImageId(null),
          menu: {
            open: menuOpen,
            onOpenChange: (open) => {
              onMenuChange?.(open);
              setMenuOpen(open);
            },
          },
        }}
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
  const user = userEvent.setup();
  render(<Gallery items={[{ id: 'expired', src: null, alt: '만료 사진' }]} />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  const dialog = screen.getByRole('dialog');
  expect(screen.queryByRole('button', { name: '다음 사진' })).not.toBeInTheDocument();
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

const LINKED_ITEMS: ImageViewerItem[] = [
  {
    id: 'linked',
    src: 'https://example.com/photo.png',
    alt: '링크 사진',
    href: 'https://example.com/notice',
  },
];

it('링크 메뉴는 원래 주소를 제공하고 Escape·오버레이는 메뉴만 닫는다', async () => {
  const user = userEvent.setup();
  render(<Gallery items={LINKED_ITEMS} />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  await user.click(screen.getByRole('button', { name: '이미지 메뉴' }));
  const link = await screen.findByRole('menuitem', { name: '연결된 링크 열기' });
  expect(link).toHaveAttribute('href', 'https://example.com/notice');
  expect(link).toHaveAttribute('target', '_blank');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  expect(screen.getByRole('dialog')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '이미지 메뉴' }));
  await user.click(screen.getByRole('button', { name: '이미지 메뉴 닫기' }));
  expect(screen.getByRole('dialog')).toBeVisible();
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
});

it('브라우저 확대는 케밥만 숨기고 열린 메뉴와 오버레이는 유지한다', async () => {
  const viewport = Object.assign(new EventTarget(), {
    scale: 1,
    height: 800,
    width: 400,
    offsetLeft: 0,
    offsetTop: 0,
  });
  vi.stubGlobal('visualViewport', viewport);
  const user = userEvent.setup();
  render(<Gallery items={LINKED_ITEMS} />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  await user.click(screen.getByRole('button', { name: '이미지 메뉴' }));
  await screen.findByRole('menu');
  act(() => {
    viewport.height = 400;
    viewport.dispatchEvent(new Event('resize'));
  });
  expect(screen.getByRole('button', { name: '이미지 메뉴' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(screen.getByRole('menu')).toBeVisible();
  act(() => {
    viewport.scale = 2;
    viewport.dispatchEvent(new Event('resize'));
  });
  expect(screen.queryByRole('button', { name: '이미지 메뉴' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '이미지 메뉴 닫기' })).toBeVisible();
  expect(screen.getByRole('menu')).toBeVisible();
  act(() => {
    viewport.scale = 1;
    viewport.dispatchEvent(new Event('resize'));
  });
  expect(screen.getByRole('button', { name: '이미지 메뉴' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await user.click(screen.getByRole('button', { name: '이미지 메뉴 닫기' }));
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  act(() => {
    viewport.scale = 2;
    viewport.dispatchEvent(new Event('resize'));
  });
  expect(screen.queryByRole('button', { name: '이미지 메뉴' })).not.toBeInTheDocument();
});

it.each([
  'javascript:alert(1)',
  'data:text/plain,hello',
  'ftp://example.com/photo',
  '/relative',
  'invalid-url',
])('허용하지 않은 링크에는 케밥을 제공하지 않는다: %s', async (href) => {
  const user = userEvent.setup();
  render(<Gallery items={[{ id: 'unsafe', src: null, alt: '사진', href }]} />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  expect(screen.queryByRole('button', { name: '이미지 메뉴' })).not.toBeInTheDocument();
});

it('상단 뒤로가기와 메뉴 오버레이는 메뉴 닫기 요청을 한 번만 전달한다', async () => {
  const onMenuChange = vi.fn<(open: boolean) => void>();
  const user = userEvent.setup();
  render(<Gallery items={LINKED_ITEMS} onMenuChange={onMenuChange} />);
  await user.click(screen.getByRole('button', { name: '사진 열기' }));

  for (const control of ['전체보기 뒤로가기', '이미지 메뉴 닫기']) {
    await user.click(screen.getByRole('button', { name: '이미지 메뉴' }));
    await screen.findByRole('menu');
    onMenuChange.mockClear();
    await user.click(screen.getByRole('button', { name: control }));
    expect(onMenuChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.getByRole('dialog')).toBeVisible();
  }
});

it('HTTP localhost 링크도 기존과 같이 사용할 수 있다', async () => {
  const user = userEvent.setup();
  render(
    <Gallery
      items={[{ id: 'local', src: null, alt: '사진', href: 'http://localhost:3003/notice' }]}
    />,
  );
  await user.click(screen.getByRole('button', { name: '사진 열기' }));
  await user.click(screen.getByRole('button', { name: '이미지 메뉴' }));
  expect(await screen.findByRole('menuitem', { name: '연결된 링크 열기' })).toHaveAttribute(
    'href',
    'http://localhost:3003/notice',
  );
});
