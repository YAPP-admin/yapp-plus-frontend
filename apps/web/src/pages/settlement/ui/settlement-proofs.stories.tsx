/** 정산 수정 중 기존 증빙과 새 사진이 함께 표시되는지 실제 이미지로 검수합니다. */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import type { SettlementSubmission } from '../model/settlement-form';
import { SettlementProofs } from './settlement-proofs';

function Proofs() {
  const [saved, setSaved] = useState<SettlementSubmission['savedProofs']>([
    {
      imageId: 1,
      readUrl: '/images/community/graphic-construction.png',
      expiresAt: null,
      retentionExpiresAt: null,
    },
  ]);
  const [proofs, setProofs] = useState<SettlementSubmission['proofs']>([]);

  return (
    <SettlementProofs
      savedProofs={saved}
      onSavedProofsChange={setSaved}
      value={proofs}
      onChange={setProofs}
      photo={{ isPending: false, error: null, pick: fn(), reset: fn() }}
    />
  );
}

const meta = { title: '웹/정산/증빙 사진', component: Proofs } satisfies Meta<typeof Proofs>;
export default meta;

export const SavedAndNew: StoryObj<typeof meta> = {
  play: async ({ canvas, userEvent }) => {
    const response = await fetch('/images/schedule/graphic-error.png');
    const file = new File([await response.blob()], 'proof.png', { type: 'image/png' });
    await userEvent.upload(canvas.getByLabelText('증빙 사진 선택'), file);

    for (const alt of ['기존 증빙 사진 1', '증빙 사진 1']) {
      const image = await canvas.findByAltText<HTMLImageElement>(alt);
      await image.decode();
      await expect(image).toBeVisible();
      await expect(image.offsetWidth).toBe(80);
      await expect(image.offsetHeight).toBe(80);
    }
  },
};
