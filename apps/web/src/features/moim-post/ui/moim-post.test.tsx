/** 공개 진입점에서 두 종류의 게시물 표시와 사진·상세·슬롯의 독립 동작을 검증합니다. */
import { PullToRefresh } from '@seed-design/react';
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

it.each([0, 1, 2, 3, 10])('사진 %i장의 목록에서 미리보기와 남은 장수를 구분한다', (count) => {
  render(
    <MoimPost
      post={{ ...POST, photos: PHOTOS.slice(0, count) }}
      variant="list"
      onOpenPost={vi.fn<(id: string) => void>()}
    />,
  );
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.queryAllByAltText(/활동 현장/)).toHaveLength(Math.min(count, 2));
  expect(screen.queryByText(/^\+\d+$/)?.textContent).toBe(count > 2 ? `+${count - 2}` : undefined);
});

it('미리보기 범위를 넘어선 전체 장수를 표시하고 사진을 표시할 수 없어도 상세는 열린다', async () => {
  const user = userEvent.setup();
  const open = vi.fn<(postId: string) => void>();
  const post = { ...POST, photos: PHOTOS.slice(0, 3), photoCount: 10 };
  const { rerender } = render(<MoimPost post={post} variant="list" onOpenPost={open} />);
  expect(screen.getByText('+8')).toBeVisible();
  rerender(<MoimPost post={{ ...post, photos: [] }} variant="list" onOpenPost={open} />);
  expect(screen.getByText('사진 10장')).toBeVisible();
  await user.click(screen.getByRole('button', { name: /상세 보기/ }));
  expect(open).toHaveBeenCalledExactlyOnceWith(post.id);
});

it('인증 상세에 주차와 긴 본문, 반응 수를 보이고 키보드로 선택한 사진을 연다', async () => {
  const user = userEvent.setup();
  render(<MoimPost post={POST} variant="detail" />);
  const article = screen.getByRole('article', { name: '김야뿌님의 활동 인증' });

  for (const label of [POST.createdAtLabel, POST.body, '6주차', '좋아요 4', '댓글 3']) {
    expect(article).toHaveTextContent(label);
  }
  const [preventPullAttribute] = Object.keys(PullToRefresh.preventPull);
  expect(article.querySelector(`[${preventPullAttribute}]`)).toContainElement(
    screen.getByRole('button', { name: /1번째 사진 크게 보기/ }),
  );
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
  const user = userEvent.setup();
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
  await user.click(screen.getByRole('button', { name: '내 글 관리' }));
  expect(onManage).toHaveBeenCalledTimes(1);
});
