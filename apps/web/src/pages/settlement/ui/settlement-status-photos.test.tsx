/** 썸네일 로드 실패를 숨기지 않으며 같은 사진을 전체보기에서 다시 확인할 수 있는지 검증합니다. */
import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { SettlementStatusPhotos } from './settlement-status-photos';

function Photos({ empty = false }) {
  const [imageId, setImageId] = useState<string | null>(null);

  return (
    <SettlementStatusPhotos
      settlementId={5}
      navigation={{ imageId, onSelect: setImageId, onClose: () => setImageId(null) }}
      photos={
        empty
          ? []
          : [
              {
                imageId: 101,
                readUrl: 'https://image.yapp.test/proof.jpg',
                expiresAt: null,
                retentionExpiresAt: null,
              },
            ]
      }
    />
  );
}

it('로드 실패도 접근 가능한 썸네일로 남기고 전체보기 닫기 후 포커스를 복원한다', async () => {
  const user = userEvent.setup();
  render(<Photos />);
  const trigger = screen.getByRole('button', { name: '증빙 사진 1 크게 보기' });
  const image = trigger.querySelector('img');

  if (!image) {
    throw new Error('증빙 썸네일이 없습니다.');
  }

  // 이미지 네트워크 실패는 userEvent로 발생시킬 수 없습니다.
  fireEvent.error(image);
  expect(trigger).toHaveTextContent('보기 실패');
  await user.click(trigger);
  expect(await screen.findByAltText('증빙 사진 1')).toHaveAttribute(
    'src',
    'https://image.yapp.test/proof.jpg',
  );
  await user.click(screen.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(trigger).toHaveFocus();
});

it('열린 사진이 재조회에서 모두 삭제되면 뷰어 이력을 닫는다', async () => {
  const user = userEvent.setup();
  const view = render(<Photos />);
  await user.click(screen.getByRole('button', { name: '증빙 사진 1 크게 보기' }));
  await screen.findByRole('dialog');
  view.rerender(<Photos empty />);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.queryByRole('button', { name: /증빙 사진/ })).toBeNull();
});
