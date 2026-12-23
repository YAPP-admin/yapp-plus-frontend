/** 공지 본문과 첨부 사이의 이미지 전체보기 흐름을 확인한다. */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { memberNoticeDetailFixture } from '../../../mocks/member-notice-handlers';
import { NoticeGallery } from './notice-gallery';

function GalleryExample() {
  const [imageId, setImageId] = useState<string | null>(null);
  const viewer = { imageId, onSelect: setImageId, onClose: () => setImageId(null) };
  const images = memberNoticeDetailFixture.images.map((image) => ({
    ...image,
    readUrl: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800',
  }));

  return (
    <NoticeGallery
      markdown={
        '본문 이미지\n\n[![산 사진](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800)](https://example.com)'
      }
      images={images}
      viewer={viewer}
    />
  );
}

const meta = { title: '웹/공지/본문과 첨부 전체보기', component: GalleryExample } satisfies Meta<
  typeof GalleryExample
>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
