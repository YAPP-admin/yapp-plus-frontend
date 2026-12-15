/** 공개 진입점에서 두 종류의 게시물 표시와 사진·상세·슬롯의 독립 동작을 검증합니다. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { MoimPost, type MoimPostData } from '..';

const PHOTOS = Array.from({ length: 10 }, (_, index) => ({
  src: `/photo-${index}.jpg`,
  alt: `활동 현장 ${index + 1}`,
}));
const POST: MoimPostData = {
  id: 'post',
  kind: 'certification',
  studyId: 'study',
  weekId: 'w6',
  weekLabel: '6주차',
  author: { name: '김야뿌', profileImageSrc: '/avatar.svg' },
  createdAtLabel: '04.08 (수) 22:40',
  body: `${'가'.repeat(499)}끝`,
  photos: PHOTOS,
  likeCount: 4,
  commentCount: 3,
  isMine: false,
  canEdit: false,
  canDelete: false,
};

it.each([0, 1, 2, 3, 10])('사진 %i장의 목록에서 바로 열 사진과 남은 장수를 구분한다', (count) => {
  render(
    <MoimPost
      post={{ ...POST, photos: PHOTOS.slice(0, count) }}
      variant="list"
      onOpenPost={vi.fn<(id: string) => void>()}
    />,
  );
  expect(screen.queryAllByRole('button', { name: /사진 크게 보기/ })).toHaveLength(
    Math.min(count, 2),
  );
  const more = screen.queryByRole('button', { name: /더 보기/ });
  expect(more?.textContent).toBe(count > 2 ? `+${count - 2}` : undefined);
});

it('남은 사진부터 끝까지 탐색하고 닫으면 원래 버튼으로 돌아온다', async () => {
  const user = userEvent.setup();
  const onOpenPost = vi.fn<(id: string) => void>();
  const onSelectPhoto = vi.fn<(selection: { postId: string; index: number }) => void>();
  render(
    <MoimPost post={POST} variant="list" onOpenPost={onOpenPost} onSelectPhoto={onSelectPhoto} />,
  );
  const trigger = screen.getByRole('button', { name: '사진 8장 더 보기' });
  await user.click(trigger);
  const dialog = screen.getByRole('dialog', { name: '이미지 전체보기' });
  expect(within(dialog).getByAltText('활동 현장 3')).toHaveAttribute('src', '/photo-2.jpg');
  expect(onSelectPhoto).toHaveBeenCalledExactlyOnceWith({ postId: 'post', index: 2 });
  await user.keyboard('{ArrowRight>7/}');
  expect(within(dialog).getByText('10 / 10')).toBeVisible();
  expect(onSelectPhoto).toHaveBeenLastCalledWith({ postId: 'post', index: 9 });
  expect(dialog).toHaveFocus();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(onOpenPost).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '김야뿌님의 활동 인증 상세 보기' }));
  expect(onOpenPost).toHaveBeenCalledExactlyOnceWith('post');
});

it('인증 상세에 주차와 긴 본문, 반응 수를 보이고 키보드로 선택한 사진을 연다', async () => {
  const user = userEvent.setup();
  render(<MoimPost post={POST} variant="detail" />);
  const article = screen.getByRole('article', { name: '김야뿌님의 활동 인증' });
  for (const label of [POST.createdAtLabel, POST.body, '6주차', '좋아요 4', '댓글 3']) {
    expect(article).toHaveTextContent(label);
  }
  await user.tab();
  await user.keyboard('{ArrowRight}{Enter}');
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByAltText('활동 현장 2')).toBeVisible();
  await user.click(dialog.getByRole('button', { name: '전체보기 뒤로가기' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /2번째 사진 크게 보기/ })).toHaveFocus(),
  );
});

it('번개 기록은 본문과 주차 없이 표시하고 허용된 본인 글에만 관리 슬롯을 넣는다', async () => {
  const { studyId: _studyId, weekId: _weekId, weekLabel, ...common } = POST;
  const post: MoimPostData = {
    ...common,
    kind: 'memory',
    flashId: 'flash',
    body: '',
    photos: [],
    canEdit: true,
  };
  const onManage = vi.fn<() => void>();
  const slots = {
    management: (
      <button type="button" onClick={onManage}>
        내 글 관리
      </button>
    ),
    reactions: <button type="button">반응 영역</button>,
  };
  const view = render(<MoimPost variant="detail" post={post} {...slots} />);
  const article = screen.getByRole('article', { name: '김야뿌님의 번개 기록' });
  expect(article).not.toHaveTextContent(weekLabel);
  expect(article).not.toHaveTextContent('좋아요');
  expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '반응 영역' })).toBeVisible();
  expect(screen.queryByText('내 글 관리')).not.toBeInTheDocument();
  view.rerender(
    <MoimPost variant="detail" post={{ ...post, isMine: true, canEdit: false }} {...slots} />,
  );
  expect(screen.queryByText('내 글 관리')).not.toBeInTheDocument();
  view.rerender(<MoimPost variant="detail" post={{ ...post, isMine: true }} {...slots} />);
  await userEvent.click(screen.getByRole('button', { name: '내 글 관리' }));
  expect(onManage).toHaveBeenCalledTimes(1);
});
