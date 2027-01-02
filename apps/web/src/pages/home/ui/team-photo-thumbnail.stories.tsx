/** 홈의 실제 썸네일에서 작은 사진·긴 사진의 확대 전환을 확인합니다. */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { TeamPhotoThumbnail } from './team-photo-thumbnail';

function Photo({ height = 600, expired = false }) {
  const [imageId, setImageId] = useState<string | null>(null);
  const src = expired
    ? null
    : `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${height}"><rect width="800" height="${height}" fill="#eee"/><path d="M0 0L800 ${height}M800 0L0 ${height}" stroke="#666" stroke-width="12"/><text x="400" y="80" text-anchor="middle" font-size="36">800 × ${height}</text><text x="400" y="${height - 40}" text-anchor="middle" font-size="36">END</text></svg>`)}`;

  return (
    <TeamPhotoThumbnail
      key={`${height}:${expired}`}
      image={{ id: 'team-photo:1', src, alt: '제출한 팀 인증 사진' }}
      navigation={{ imageId, onSelect: setImageId, onClose: () => setImageId(null) }}
    />
  );
}

const meta = { title: '웹/홈 제출 사진', component: Photo } satisfies Meta<typeof Photo>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Landscape: Story = { args: { height: 600 } };
export const Tall: Story = { args: { height: 2400 } };
export const Expired: Story = { args: { expired: true } };
