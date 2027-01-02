/** 주차별 도장 입력과 접근 가능한 표시를 검증합니다. */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import {
  studyActivityPostsFixture,
  studyActivityWeeksFixture,
} from '../model/study-activity.fixture';
import type { StudyDetailTab } from '../model/study-detail';
import { studyDetailFixture } from '../model/study-detail.fixture';
import { StudyActivity } from './study-activity';
import { StudyDetailPage } from './study-detail-page';

const props = {
  studyId: 'preview-study',
  weeks: studyActivityWeeksFixture,
  posts: [],
  canCreateCertification: false,
  onCreateCertification: vi.fn<(target: { studyId: string; weekId: string }) => void>(),
  onOpenPost: vi.fn<(id: string) => void>(),
};

it('입력 순서와 독립적인 도장 상태를 표시하고 주차 선택 기능을 제공하지 않는다', () => {
  render(<StudyActivity {...props} />);
  const list = screen.getByRole('list');
  const items = within(list).getAllByRole('listitem');
  expect(items).toHaveLength(6);
  expect(items[0]).toHaveTextContent('1주 활동 인증 완료');
  expect(items[1]).toHaveTextContent('2주 활동 인증 없음');
  expect(items[5]).toHaveTextContent('이번 주 6주차 활동 인증 대기');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(list.querySelector('[tabindex]')).toBeNull();
});

it('작성 허용 시 완료 도장과 무관하게 이번 주의 소모임 맥락을 전달한다', async () => {
  const user = userEvent.setup();
  const onCreateCertification = vi.fn<(target: { studyId: string; weekId: string }) => void>();
  render(
    <StudyActivity
      {...props}
      canCreateCertification
      onCreateCertification={onCreateCertification}
      weeks={studyActivityWeeksFixture.map((week) =>
        week.isCurrent ? { ...week, stamp: 'done' } : week,
      )}
    />,
  );
  await user.click(screen.getByRole('button', { name: '인증하기' }));
  expect(onCreateCertification).toHaveBeenCalledExactlyOnceWith({
    studyId: 'preview-study',
    weekId: 'week-6',
  });
});

it('이번 주가 없으면 인증 버튼을 비활성화하고 작성 불가일 때는 숨긴다', () => {
  const { rerender } = render(
    <StudyActivity
      {...props}
      canCreateCertification
      weeks={studyActivityWeeksFixture.map((week) => ({ ...week, isCurrent: false }))}
    />,
  );
  expect(screen.getByRole('button', { name: '인증하기' })).toBeDisabled();
  rerender(<StudyActivity {...props} posts={studyActivityPostsFixture} />);
  expect(screen.queryByRole('button', { name: '인증하기' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('article')).toHaveLength(2);
  expect(props.onCreateCertification).not.toHaveBeenCalled();
});

it('참여자 탭과 활동 인증 탭을 왕복하며 인증 진입을 전달한다', async () => {
  const onCreateCertification = vi.fn<(target: { studyId: string; weekId: string }) => void>();
  function Example() {
    const [tab, setTab] = useState<StudyDetailTab>('participants');

    return (
      <StudyDetailPage
        study={studyDetailFixture}
        selectedTab={tab}
        onTabChange={setTab}
        onBack={() => {}}
        activityContent={
          <StudyActivity
            {...props}
            canCreateCertification
            onCreateCertification={onCreateCertification}
          />
        }
      />
    );
  }
  const user = userEvent.setup();
  render(<Example />);
  expect(screen.queryByRole('button', { name: '인증하기' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: '활동 인증' }));
  await user.click(screen.getByRole('button', { name: '인증하기' }));
  expect(onCreateCertification).toHaveBeenCalledExactlyOnceWith({
    studyId: 'preview-study',
    weekId: 'week-6',
  });
  await user.click(screen.getByRole('tab', { name: '참여자' }));
  expect(screen.queryByRole('button', { name: '인증하기' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: '활동 인증' }));
  expect(screen.getByRole('button', { name: '인증하기' })).toBeVisible();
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
  const weeks = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(weeks[5]).toHaveTextContent('이번 주 6주차 활동 인증 완료');
});

it('게시물이 있는 주차를 첫 등장 순서로 묶고 다른 소모임과 없는 주차를 제외한다', async () => {
  const user = userEvent.setup();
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
  expect(screen.queryByText('다른 모임 게시물')).not.toBeInTheDocument();
  expect(screen.queryByText('없는 주차 게시물')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: '4주차' })).not.toBeInTheDocument();
  expect(screen.queryByText('아직 등록된 활동 인증이 없어요.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '이야뿌님의 활동 인증 상세 보기' }));
  expect(onOpenPost).toHaveBeenCalledExactlyOnceWith('second');
});

it('유효한 게시물이 없을 때만 빈 상태를 표시하고 도장은 유지한다', () => {
  const { rerender } = render(
    <StudyActivity {...props} posts={studyActivityPostsFixture.slice(1)} />,
  );
  expect(screen.queryByText('아직 등록된 활동 인증이 없어요.')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '5주차' })).toBeVisible();
  rerender(<StudyActivity {...props} />);
  expect(screen.getByText('아직 등록된 활동 인증이 없어요.')).toBeVisible();
  expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(6);
});

it('사진이 있는 목록 카드는 상세 보기만 제공한다', async () => {
  const user = userEvent.setup();
  const onOpenPost = vi.fn<(id: string) => void>();
  render(
    <StudyActivity
      {...props}
      posts={studyActivityPostsFixture.slice(0, 1)}
      onOpenPost={onOpenPost}
    />,
  );
  const card = within(screen.getByRole('article'));
  expect(card.queryByRole('button', { name: /사진 크게 보기/ })).not.toBeInTheDocument();
  await user.click(card.getByRole('button', { name: /상세 보기/ }));
  expect(onOpenPost).toHaveBeenCalledExactlyOnceWith(studyActivityPostsFixture[0].id);
});

it('작성 불가여도 허용된 내 글만 관리하고 삭제 권한을 잃으면 확인을 중단한다', async () => {
  const user = userEvent.setup();
  const [other, mine] = studyActivityPostsFixture;
  const onDeletePost = vi.fn<(id: string) => void>();
  const onOpenPost = vi.fn<(id: string) => void>();
  const list = (canDelete: boolean) => (
    <StudyActivity
      {...props}
      posts={[
        { ...other, canDelete: true },
        { ...mine, canDelete },
      ]}
      onOpenPost={onOpenPost}
      onDeletePost={onDeletePost}
    />
  );
  const view = render(list(true));
  const trigger = screen.getByRole('button', { name: '내 활동 인증 관리' });
  await user.click(trigger);
  await user.click(await screen.findByRole('menuitem', { name: '삭제' }));
  await screen.findByRole('alertdialog');
  view.rerender(list(false));
  expect(screen.queryByRole('button', { name: '내 활동 인증 관리' })).not.toBeInTheDocument();
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  view.rerender(list(true));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(onOpenPost).not.toHaveBeenCalled();
  expect(onDeletePost).not.toHaveBeenCalled();
});
