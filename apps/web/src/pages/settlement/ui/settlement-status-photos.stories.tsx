/** 증빙 썸네일의 여러 장·긴 사진·만료·실패와 작은 화면의 줄바꿈을 확인합니다. */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { SettlementStatusPhotos } from './settlement-status-photos';

function Photos({ count = 5, expired = false, broken = false }) {
  const [imageId, setImageId] = useState<string | null>(null);
  const failedUrl = broken ? '/missing-settlement-proof.jpg' : null;

  return (
    <SettlementStatusPhotos
      settlementId={5}
      navigation={{ imageId, onSelect: setImageId, onClose: () => setImageId(null) }}
      photos={Array.from({ length: count }, (_, index) => ({
        imageId: index + 1,
        expiresAt: null,
        retentionExpiresAt: null,
        readUrl: expired
          ? null
          : (failedUrl ??
            `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${index % 2 ? 2400 : 600}"><rect width="100%" height="100%" fill="#eee"/><text x="40" y="80" font-size="48">${index + 1}</text></svg>`)}`),
      }))}
    />
  );
}
const meta = { title: '웹/정산 현황 증빙', component: Photos } satisfies Meta<typeof Photos>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Multiple: Story = {};
export const Single: Story = { args: { count: 1 } };
export const Empty: Story = { args: { count: 0 } };
export const Expired: Story = { args: { expired: true } };
export const Broken: Story = { args: { broken: true } };
