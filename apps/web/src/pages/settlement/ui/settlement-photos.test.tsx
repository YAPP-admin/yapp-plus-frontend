/** 같은 카드의 첫 사진·다른 사진·만료 사진을 닫고 다시 여는 흐름을 검증합니다. */
import { useState } from 'react';
import { render, screen, waitForElementToBeRemoved } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionGlobalConfig, useReducedMotion } from 'motion/react';
import { expect, it, vi } from 'vitest';
import { SettlementPhotos } from './settlement-photos';

vi.mock('../model/use-settlement-photo-viewer', () => ({
  useSettlementPhotoViewer: () => {
    const [imageId, setImageId] = useState<string | null>(null);

    return { imageId, onSelect: setImageId, onClose: () => setImageId(null) };
  },
}));

it('모션을 생략하지 않고 어느 사진에서 닫아도 카드의 뷰어를 정리하고 다시 연다', async () => {
  // happy-dom에는 렌더러가 없으므로 표시 영역과 JS 애니메이션 환경을 제공합니다.
  const geometry = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      return this.closest('[role="dialog"]')
        ? new DOMRect(0, 0, 400, 400)
        : new DOMRect(20, 300, 48, 48);
    });
  const animateDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
  Reflect.deleteProperty(Element.prototype, 'animate');
  const skipAnimations = MotionGlobalConfig.skipAnimations;
  MotionGlobalConfig.skipAnimations = false;
  vi.mocked(useReducedMotion).mockReturnValue(false);

  try {
    const user = userEvent.setup();
    render(
      <SettlementPhotos
        settlementId={1}
        photos={[
          {
            imageId: 1,
            expiresAt: null,
            retentionExpiresAt: null,
            readUrl: 'https://example.com/first.jpg',
          },
          {
            imageId: 2,
            expiresAt: null,
            retentionExpiresAt: null,
            readUrl: 'https://example.com/second.jpg',
          },
          { imageId: 3, expiresAt: null, retentionExpiresAt: null, readUrl: null },
        ]}
      />,
    );

    for (let index = 0; index < 3; index++) {
      await user.click(screen.getByRole('button', { name: '증빙 사진 3장 보기' }));
      await screen.findByRole('dialog', { name: '이미지 전체보기' });

      for (let offset = 0; offset < index; offset++) {
        await user.click(screen.getByRole('button', { name: '다음 사진' }));
      }
      expect(screen.getByText(`${index + 1} / 3`)).toBeVisible();
      const returningImage =
        index === 2
          ? screen.getByText('이미지를 표시하지 못했어요.')
          : screen.getByAltText(`증빙 사진 ${index + 1}`);
      await user.click(screen.getByRole('button', { name: '전체보기 뒤로가기' }));

      // 첫 투영 프레임 뒤에도 Portal의 이미지가 숨겨지지 않아야 복귀가 잘리지 않습니다.
      await new Promise<number>((resolve) => {
        requestAnimationFrame(resolve);
      });
      expect(returningImage).toBeVisible();
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
      expect(screen.getByRole('button', { name: '증빙 사진 3장 보기' })).toBeVisible();
    }
  } finally {
    MotionGlobalConfig.skipAnimations = skipAnimations;
    geometry.mockRestore();

    if (animateDescriptor) {
      Object.defineProperty(Element.prototype, 'animate', animateDescriptor);
    }
  }
});
