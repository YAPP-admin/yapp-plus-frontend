/** 짧은·긴·여러·만료 사진을 브라우저 기본 확대와 함께 수동 검증하는 사례입니다. */
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ActionButton } from '@yapp-plus/ui';
import * as styles from './image-viewer.stories.css';
import { ImageViewer, ImageViewerGroup, type ImageViewerItem } from './image-viewer';

function sampleImage(height: number) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${height}" viewBox="0 0 800 ${height}"><rect width="800" height="${height}" fill="#eeeeee"/><path d="M0 0L800 ${height}M800 0L0 ${height}" stroke="#666666" stroke-width="12"/><text x="400" y="80" text-anchor="middle" font-size="36">800 × ${height}</text><text x="400" y="${height - 40}" text-anchor="middle" font-size="36">END</text></svg>`)}`;
}
const ITEMS: ImageViewerItem[] = [
  { id: 'short', src: sampleImage(400), alt: '가로 사진', aspectRatio: 2 },
  { id: 'tall', src: sampleImage(2400), alt: '긴 세로 사진', aspectRatio: 1 / 3 },
  { id: 'expired', src: null, alt: '만료 사진' },
];

function Gallery({
  items,
  initialId,
  singleThumbnail = false,
}: {
  items: ImageViewerItem[];
  initialId: string | null;
  singleThumbnail?: boolean;
}) {
  const [imageId, setImageId] = useState(initialId);
  const reducedMotion = useReducedMotion();

  return (
    <ImageViewerGroup>
      <div className={styles.gallery}>
        {(singleThumbnail ? items.slice(0, 1) : items).map((item) => (
          <div
            key={item.id}
            className={styles.thumbnail}
            data-viewer-selected={
              (singleThumbnail ? imageId !== null : imageId === item.id) || undefined
            }
          >
            <ActionButton
              type="button"
              variant="ghost"
              aria-label={`${item.alt} 전체보기`}
              onClick={() => setImageId(item.id)}
              className={styles.trigger}
            >
              <motion.span
                layoutId={
                  reducedMotion
                    ? undefined
                    : `${singleThumbnail ? 'gallery-thumbnail' : item.id}:frame`
                }
                className={styles.frame}
              >
                <motion.span
                  layoutId={
                    reducedMotion
                      ? undefined
                      : `${singleThumbnail ? 'gallery-thumbnail' : item.id}:image`
                  }
                  className={styles.content}
                  style={{ width: `${Math.max(1, (item.aspectRatio ?? 4 / 5) / (4 / 5)) * 100}%` }}
                >
                  {item.src ? (
                    <img src={item.src} alt={item.alt} className={styles.image} />
                  ) : (
                    item.alt
                  )}
                </motion.span>
              </motion.span>
            </ActionButton>
          </div>
        ))}
      </div>
      <ImageViewer
        items={items}
        layoutId={singleThumbnail ? 'gallery-thumbnail' : undefined}
        navigation={{ imageId, onSelect: setImageId, onClose: () => setImageId(null) }}
      />
    </ImageViewerGroup>
  );
}

const meta = { title: '웹/이미지 전체보기', component: Gallery } satisfies Meta<typeof Gallery>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Multiple: Story = { args: { items: ITEMS, initialId: null } };
export const Tall: Story = {
  args: { items: ITEMS.filter((item) => item.id === 'tall'), initialId: null },
};
export const Expired: Story = {
  args: { items: ITEMS.filter((item) => item.id === 'expired'), initialId: null },
};

/** 극단적으로 긴 이미지도 세로 스크롤 없이 전체가 들어오는지 확인합니다. */
export const VeryTall: Story = {
  args: {
    items: [{ id: 'very-tall', src: sampleImage(8000), alt: '매우 긴 사진', aspectRatio: 1 / 10 }],
    initialId: null,
  },
};

export const Linked: Story = {
  args: {
    items: [
      {
        ...ITEMS[0],
        id: 'linked',
        src: sampleImage(400),
        alt: '링크 사진',
        href: 'https://example.com/notice',
      },
    ],
    initialId: null,
  },
};

/** 대표 썸네일 하나에 여러 사진을 연결한 뒤 다른 사진에서도 같은 자리로 복귀합니다. */
export const SingleThumbnailGallery: Story = {
  args: { items: ITEMS, initialId: null, singleThumbnail: true },
};
