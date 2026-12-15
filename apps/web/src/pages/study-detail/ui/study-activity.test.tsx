/** 주차별 도장 입력과 접근 가능한 표시를 검증합니다. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import {
  studyActivityPostsFixture,
  studyActivityWeeksFixture,
} from '../model/study-activity.fixture';
import { StudyActivity } from './study-activity';

const props = {
  studyId: 'preview-study',
  weeks: studyActivityWeeksFixture,
  posts: [],
  onOpenPost: vi.fn<(id: string) => void>(),
};

it('입력 순서와 독립적인 도장 상태를 표시하고 주차 선택 기능을 제공하지 않는다', () => {
  render(<StudyActivity {...props} />);
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(6);
  expect(items[0]).toHaveTextContent('1주 활동 인증 완료');
  expect(items[1]).toHaveTextContent('2주 활동 인증 없음');
  expect(items[5]).toHaveTextContent('이번 주 6주차 활동 인증 대기');
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByRole('list').querySelector('[tabindex]')).toBeNull();
});

it('이번 주에 완료 도장을 입력해도 이번 주 강조를 유지한다', () => {
  render(
    <StudyActivity
      {...props}
      weeks={studyActivityWeeksFixture.map((week) =>
        week.isCurrent ? { ...week, stamp: 'done' } : week,
      )}
    />,
  );
  expect(screen.getByText('이번 주').parentElement).toHaveTextContent(
    '이번 주 6주차 활동 인증 완료',
  );
});

it('게시물이 있는 주차를 첫 등장 순서로 묶고 다른 소모임과 없는 주차를 제외한다', async () => {
  const onOpenPost = vi.fn<(id: string) => void>();
  const [current, previous] = studyActivityPostsFixture;
  render(
    <StudyActivity
      {...props}
      onOpenPost={onOpenPost}
      posts={[
        previous,
        current,
        { ...previous, id: 'second', author: { ...previous.author, name: '이야뿌' } },
        { ...current, id: 'other-study', studyId: 'other', body: '다른 모임 게시물' },
        { ...current, id: 'other-week', weekId: 'unknown', body: '없는 주차 게시물' },
      ]}
    />,
  );
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
  ).toEqual(['5주차', '6주차']);
  expect(screen.getAllByRole('article')).toHaveLength(3);
  expect(screen.queryByText('다른 모임 게시물')).toBeNull();
  expect(screen.queryByText('없는 주차 게시물')).toBeNull();
  expect(screen.queryByRole('heading', { name: '4주차' })).toBeNull();
  expect(screen.queryByText('아직 등록된 활동 인증이 없어요.')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: '이야뿌님의 활동 인증 상세 보기' }));
  expect(onOpenPost).toHaveBeenCalledExactlyOnceWith('second');
});

it('유효한 게시물이 없을 때만 빈 상태를 표시하고 도장은 유지한다', () => {
  const { rerender } = render(
    <StudyActivity {...props} posts={studyActivityPostsFixture.slice(1)} />,
  );
  expect(screen.queryByText('아직 등록된 활동 인증이 없어요.')).toBeNull();
  expect(screen.getByRole('heading', { name: '5주차' })).toBeVisible();
  rerender(<StudyActivity {...props} />);
  expect(screen.getByText('아직 등록된 활동 인증이 없어요.')).toBeVisible();
  expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(6);
});

it('목록의 사진을 열고 닫으면 사진 버튼으로 포커스가 돌아온다', async () => {
  const user = userEvent.setup();
  const onOpenPost = vi.fn<(id: string) => void>();
  render(
    <StudyActivity
      {...props}
      posts={studyActivityPostsFixture.slice(0, 1)}
      onOpenPost={onOpenPost}
    />,
  );
  const photo = screen.getByRole('button', { name: /사진 크게 보기/ });
  await user.click(photo);
  expect(screen.getByRole('dialog', { name: '이미지 전체보기' })).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(photo).toHaveFocus());
  expect(onOpenPost).not.toHaveBeenCalled();
});
