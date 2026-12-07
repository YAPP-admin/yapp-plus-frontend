/** 짧은·긴·여러·만료 사진을 브라우저 기본 확대와 함께 수동 검증하는 사례입니다. */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ActionButton } from '@yapp-plus/ui';
import { ImageViewer, type ImageViewerItem } from './image-viewer';

function sampleImage(height: number) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${height}" viewBox="0 0 800 ${height}"><rect width="800" height="${height}" fill="#e8f0ff"/><path d="M0 0L800 ${height}M800 0L0 ${height}" stroke="#5276bc" stroke-width="12"/><text x="400" y="80" text-anchor="middle" font-size="36">800 × ${height}</text><text x="400" y="${height - 40}" text-anchor="middle" font-size="36">END</text></svg>`)}`;
}
const ITEMS: ImageViewerItem[] = [
  { id: 'short', src: sampleImage(400), alt: '가로 사진' },
  { id: 'tall', src: sampleImage(2400), alt: '긴 세로 사진' },
  { id: 'expired', src: null, alt: '만료 사진' },
];

function Gallery({ items, initialId }: { items: ImageViewerItem[]; initialId: string | null }) {
  const [imageId, setImageId] = useState(initialId);
  return (
    <>
      <ActionButton onClick={() => setImageId(items[0]?.id ?? null)}>사진 전체보기</ActionButton>
      <ImageViewer
        items={items}
        navigation={{ imageId, onSelect: setImageId, onClose: () => setImageId(null) }}
      />
    </>
  );
}

const meta = { title: '웹/이미지 전체보기', component: Gallery } satisfies Meta<typeof Gallery>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Multiple: Story = { args: { items: ITEMS, initialId: 'short' } };
export const Tall: Story = {
  args: { items: ITEMS.filter((item) => item.id === 'tall'), initialId: 'tall' },
};
export const Expired: Story = {
  args: { items: ITEMS.filter((item) => item.id === 'expired'), initialId: 'expired' },
};
