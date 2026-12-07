/** 실제 애니메이션 수명에서 홈 사진을 반복해서 열고 닫는 흐름을 검증합니다. */
import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionGlobalConfig, useReducedMotion } from 'motion/react';
import { expect, it, vi } from 'vitest';
import { TeamPhotoThumbnail } from './team-photo-thumbnail';

function Photo() {
  const [imageId, setImageId] = useState<string | null>(null);
  return (
    <TeamPhotoThumbnail
      image={{ id: 'team-photo:123', src: 'https://example.com/photo.jpg', alt: '팀 사진' }}
      navigation={{ imageId, onSelect: setImageId, onClose: () => setImageId(null) }}
    />
  );
}

it('모션을 실행한 뒤에도 같은 사진을 세 번 연속 열고 닫는다', async () => {
  // happy-dom의 불완전한 WAAPI 대신 Motion의 JS 애니메이션으로 수명을 검증합니다.
  const animateDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
  Reflect.deleteProperty(Element.prototype, 'animate');
  const skipAnimations = MotionGlobalConfig.skipAnimations;
  MotionGlobalConfig.skipAnimations = false;
  vi.mocked(useReducedMotion).mockReturnValue(false);
  try {
    const user = userEvent.setup();
    render(<Photo />);
    for (let count = 0; count < 3; count++) {
      await user.click(screen.getByRole('button', { name: '제출한 팀 인증 사진 전체보기' }));
      expect(
        await screen.findByRole('dialog', { name: '이미지 전체보기' }),
        `${count + 1}번째 열기`,
      ).toBeVisible();
      await user.click(screen.getByRole('button', { name: '전체보기 뒤로가기' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
  } finally {
    MotionGlobalConfig.skipAnimations = skipAnimations;
    if (animateDescriptor) {
      Object.defineProperty(Element.prototype, 'animate', animateDescriptor);
    }
  }
});
