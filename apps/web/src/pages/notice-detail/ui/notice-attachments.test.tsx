/** 첨부 원본 선택과 썸네일의 기존 로딩·오류 처리를 검증합니다. */
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { attachmentLoading } from './notice-detail-page.css';
import { memberNoticeDetailFixture } from '../../../mocks/member-notice-handlers';
import { NoticeAttachments } from './notice-attachments';

afterEach(() => vi.restoreAllMocks());

const VIEWER = vi.hoisted(() => ({
  imageId: null,
  onSelect: vi.fn<(id: string) => void>(),
  onClose: vi.fn<() => void>(),
}));
vi.mock('../model/use-notice-image-viewer', () => ({ useNoticeImageViewer: () => VIEWER }));

it('원래 순서의 썸네일에서 해당 사진을 선택하고 전체보기 컨트롤은 미리 표시하지 않는다', async () => {
  const user = userEvent.setup();
  const images = memberNoticeDetailFixture.images.flatMap((image) => [
    image,
    { ...image, imageKey: 'second-image', filename: '두 번째 안내.png' },
  ]);
  render(<NoticeAttachments images={images} viewer={VIEWER} />);

  await user.click(screen.getByRole('button', { name: '두 번째 안내.png 전체보기' }));
  expect(VIEWER.onSelect).toHaveBeenCalledWith('second-image');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText('1 / 2')).not.toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

it('완료된 첨부의 URL이 바뀌면 다시 대기하고 오류 시 이미지를 숨긴다', () => {
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false);
  const images = memberNoticeDetailFixture.images;
  const image = images[0];

  if (!image) {
    throw new Error('첨부 이미지 fixture가 필요합니다.');
  }
  const { container, rerender } = render(<NoticeAttachments images={images} viewer={VIEWER} />);
  const placeholder = () => container.querySelector(`.${attachmentLoading}`);
  expect(placeholder()).toBeVisible();

  fireEvent.load(screen.getByAltText(image.filename));
  expect(placeholder()).not.toBeVisible();
  expect(screen.getByRole('img', { name: image.filename })).toBeVisible();

  rerender(
    <NoticeAttachments
      viewer={VIEWER}
      images={[{ ...image, readUrl: 'https://images.example.com/renewed.png' }]}
    />,
  );
  expect(placeholder()).toBeVisible();
  fireEvent.error(screen.getByAltText(image.filename));
  expect(screen.queryByRole('img', { name: image.filename })).not.toBeInTheDocument();
  expect(screen.getByText('이미지를 표시하지 못했어요.')).toBeInTheDocument();
});
