/** 검수 데이터와 제어형 탭이 소모임 상세에 연결되는 경계를 확인합니다. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import type { StudyDetailTab } from '../model/study-detail';
import { studyDetailFixture as study } from '../model/study-detail.fixture';
import { StudyDetailPage, type StudyDetailPageProps } from './study-detail-page';

const props = {
  study,
  selectedTab: 'participants',
  onTabChange: vi.fn<StudyDetailPageProps['onTabChange']>(),
  onBack: vi.fn<StudyDetailPageProps['onBack']>(),
  activityContent: <p>6주차 활동 기록</p>,
} as const;

it('헤더의 뒤로가기 요청을 상위에 전달한다', async () => {
  const user = userEvent.setup();
  const onBack = vi.fn<StudyDetailPageProps['onBack']>();
  render(<StudyDetailPage {...props} onBack={onBack} />);
  const header = screen.getByRole('banner');
  expect(within(header).getByText('소모임')).toBeVisible();
  await user.click(within(header).getByRole('button', { name: '뒤로가기' }));
  expect(onBack).toHaveBeenCalledOnce();
});

it('소개와 입력 순서를 유지하고 모임장 표시를 각 참여자의 직군·기수와 연결한다', () => {
  const membersFirst = [...study.participants.slice(1), ...study.participants.slice(0, 1)];
  render(<StudyDetailPage {...props} study={{ ...study, participants: membersFirst }} />);
  expect(screen.getByRole('heading', { name: study.title })).toBeVisible();
  expect(screen.getByText(study.description)).toBeVisible();
  const participants = screen.getAllByRole('listitem');
  expect(participants).toHaveLength(4);
  expect(participants[0]).toHaveTextContent(/최야뿌.*Mobile.*33기/);
  expect(participants[1]).toHaveTextContent(/이야뿌.*Mobile.*32기/);
  expect(participants[2]).toHaveTextContent(/강야뿌.*Web.*33기/);
  expect(participants[3]).toHaveTextContent(/정야뿌.*Mobile.*33기.*모임장/);
  expect(screen.getAllByText('모임장')).toHaveLength(1);
});

it('같은 명단에서도 모집 상태와 문의 안내를 독립적으로 갱신한다', () => {
  const { rerender } = render(<StudyDetailPage {...props} />);
  expect(screen.getByText('모집 중')).toBeVisible();
  expect(screen.getByText('참여하고 싶다면 모임장에게 문의해 주세요.')).toBeVisible();
  rerender(
    <StudyDetailPage
      {...props}
      study={{ ...study, recruitment: 'closed', inquiry: '다음 기수에 문의해 주세요.' }}
    />,
  );
  expect(screen.getByText('모집 마감')).toBeVisible();
  expect(screen.queryByText('모집 중')).not.toBeInTheDocument();
  expect(screen.getByText('다음 기수에 문의해 주세요.')).toBeVisible();
  rerender(<StudyDetailPage {...props} study={{ ...study, inquiry: null }} />);
  expect(screen.queryByText(/문의/)).not.toBeInTheDocument();
  expect(screen.getByText('모집 중')).toBeVisible();
});

it.each([
  { capacity: 6, heading: '참여자 4 / 6명' },
  { capacity: null, heading: '참여자 4명' },
])('정원이 $capacity이면 "$heading"으로 표시한다', ({ capacity, heading }) => {
  render(
    <StudyDetailPage
      {...props}
      study={{ ...study, recruitment: null, inquiry: null, participantCount: 4, capacity }}
    />,
  );
  expect(screen.getByRole('heading', { name: heading })).toBeVisible();
});

it('상위가 선택을 바꾸기 전까지 참여자 탭을 유지하며 인증 본문은 첫 방문에 표시한다', async () => {
  const user = userEvent.setup();
  const onTabChange = vi.fn<StudyDetailPageProps['onTabChange']>();
  const { rerender } = render(<StudyDetailPage {...props} onTabChange={onTabChange} />);
  const tabs = within(screen.getByRole('tablist', { name: '소모임 상세' }));
  await user.click(tabs.getByRole('tab', { name: '활동 인증' }));
  expect(onTabChange).toHaveBeenCalledExactlyOnceWith('activity');
  expect(tabs.getByRole('tab', { name: '참여자', selected: true })).toBeVisible();
  expect(screen.queryByText('6주차 활동 기록')).not.toBeInTheDocument();

  rerender(<StudyDetailPage {...props} selectedTab="activity" />);
  expect(screen.getByRole('tabpanel', { name: '활동 인증' })).toHaveTextContent('6주차 활동 기록');
  expect(screen.getByRole('heading', { name: study.title })).toBeVisible();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});

function ActivityExample() {
  const [tab, setTab] = useState<StudyDetailTab>('activity');

  return (
    <StudyDetailPage
      study={study}
      onBack={() => {}}
      selectedTab={tab}
      onTabChange={setTab}
      activityContent={<input aria-label="선택 주차" />}
    />
  );
}

it('활동 인증으로 진입한 뒤 키보드로 탭을 왕복해도 상위가 넣은 내용의 상태를 유지한다', async () => {
  const user = userEvent.setup();
  render(<ActivityExample />);
  await user.type(screen.getByRole('textbox', { name: '선택 주차' }), '6주차');
  screen.getByRole('tab', { name: '활동 인증' }).focus();
  await user.keyboard('{ArrowLeft}');
  expect(screen.getByRole('tab', { name: '참여자', selected: true })).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('textbox', { name: '선택 주차' })).toHaveValue('6주차');
});

it('대표 이미지가 깨지면 숨기고 다른 주소를 받으면 다시 표시한다', () => {
  const coverStudy = { ...study, participants: [], inquiry: null };
  const { rerender } = render(<StudyDetailPage {...props} study={coverStudy} />);
  const article = within(screen.getByRole('article'));
  const image = article.getByAltText('');
  fireEvent.error(image);
  expect(image).not.toBeInTheDocument();
  rerender(
    <StudyDetailPage
      {...props}
      study={{ ...coverStudy, coverUrl: 'https://example.com/new.jpg' }}
    />,
  );
  expect(article.getByAltText('')).toHaveAttribute('src', 'https://example.com/new.jpg');
});
