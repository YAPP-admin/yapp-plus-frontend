/** COM-04 표시 규칙과 상위에서 허용한 진입 동작을 검증합니다. */
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { assert, expect, it, vi } from 'vitest';
import { FlashDetailPage, type FlashDetailPageProps } from './flash-detail-page';

function example(): FlashDetailPageProps {
  return {
    flash: {
      id: 'dinner',
      title: '공덕 저녁',
      description: '함께 저녁 먹어요',
      dateLabel: '2026.03.21 (토)',
      time: null,
      deadlineLabel: '03.20 (금) 23:59',
      capacity: 4,
      openChatUrl: 'https://open.kakao.com/o/test',
      participants: [
        { id: 'a', name: '최야뿌', position: 'PM', teamName: '1팀', isHost: true, isMe: false },
        { id: 'b', name: '강야뿌', position: 'WEB', teamName: null, isHost: false, isMe: true },
        { id: 'c', name: '정야뿌', position: null, teamName: '2팀', isHost: false, isMe: false },
      ],
    },
    recruitment: 'open',
    isParticipating: true,
    isHost: false,
    isPast: false,
    canJoin: true,
    canCancelParticipation: true,
    canOpenManagement: true,
    canOpenMemories: false,
    onJoin: vi.fn<() => void>(),
    onCancelParticipation: vi.fn<() => void>(),
    onOpenManagement: vi.fn<() => void>(),
    onOpenMemories: vi.fn<() => void>(),
    onBack: vi.fn<() => void>(),
  };
}

it('명단과 방장·나 표시를 유지하고 날짜와 미정 시간을 함께 읽을 수 있다', async () => {
  const props = example();
  const user = userEvent.setup();
  render(<FlashDetailPage {...props} />);
  expect(screen.getByText('2026.03.21 (토) 시간 추후 협의')).toBeVisible();
  const members = screen.getAllByRole('listitem');
  expect(members).toHaveLength(3);
  expect(members[0]).toHaveTextContent(/최야뿌.*1팀.*PM.*방장/);
  expect(members[1]).toHaveTextContent(/강야뿌.*Web.*나/);
  expect(screen.getAllByText('3/4명')).toHaveLength(2);
  expect(screen.getByRole('link', { name: '오픈카톡방 입장' })).toHaveAttribute(
    'href',
    props.flash.openChatUrl,
  );
  expect(screen.queryByRole('button', { name: '번개 관리' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '참여 취소하기' }));
  await user.click(screen.getByRole('button', { name: '뒤로가기' }));
  expect(props.onCancelParticipation).toHaveBeenCalledOnce();
  expect(props.onBack).toHaveBeenCalledOnce();
});

it.each([4, 3, 2])(
  '비참여자는 정원 %i명일 때도 허용된 참여만 실행하고 주소는 전달받아도 숨긴다',
  async (capacity) => {
    const user = userEvent.setup();
    const props = example();
    render(
      <FlashDetailPage {...props} flash={{ ...props.flash, capacity }} isParticipating={false} />,
    );
    expect(screen.getByText('모집 중')).toBeVisible();
    expect(screen.queryByText(/오픈카톡|open.kakao.com/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { hidden: true })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '참여하기' }));
    expect(props.onJoin).toHaveBeenCalledOnce();
  },
);

it('방장은 참여 취소 없이 관리로 진입하고 마감 후에도 링크를 확인한다', async () => {
  const user = userEvent.setup();
  const props = example();
  const { rerender } = render(<FlashDetailPage {...props} isHost />);
  expect(screen.queryByRole('button', { name: /참여/ })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '번개 관리' }));
  expect(props.onOpenManagement).toHaveBeenCalledOnce();
  rerender(<FlashDetailPage {...props} isHost recruitment="closed" canOpenManagement={false} />);
  expect(screen.queryByRole('button', { name: '번개 관리' })).not.toBeInTheDocument();
  expect(screen.getByRole('link')).toBeVisible();
});

it('수동 마감 시 실제 시각을 표시하고 참여·취소를 모두 차단한다', () => {
  const props = example();
  const flash = { ...props.flash, manuallyClosedAtLabel: '03.18 (수) 21:40' };
  const { rerender } = render(<FlashDetailPage {...props} flash={flash} recruitment="closed" />);
  expect(screen.getByText('마감')).toBeVisible();
  expect(screen.getByText(flash.manuallyClosedAtLabel)).toBeVisible();
  expect(screen.queryByText(flash.deadlineLabel)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /참여/ })).not.toBeInTheDocument();
  rerender(<FlashDetailPage {...props} recruitment="closed" isParticipating={false} />);
  expect(screen.queryByRole('button', { name: /참여/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('지난 여부와 별개로 허용된 기록만 노출하고 참여·취소 비허용을 지킨다', async () => {
  const user = userEvent.setup();
  const props = { ...example(), memoriesContent: <p>우리의 기록</p> };
  const { rerender } = render(
    <FlashDetailPage {...props} canOpenMemories canCancelParticipation={false} />,
  );
  expect(screen.getByText('우리의 기록')).toBeVisible();
  expect(screen.queryByRole('button', { name: /참여/ })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '번개 기록 보기' }));
  expect(props.onOpenMemories).toHaveBeenCalledOnce();
  rerender(<FlashDetailPage {...props} isPast isParticipating={false} canJoin={false} />);
  expect(screen.queryByText(/기록/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /참여/ })).not.toBeInTheDocument();
});

it.each([undefined, 'bad', 'https://open.kakao.com.example.org/o/test'])(
  '링크가 없거나 잘못되면 입장을 제공하지 않는다 (%s)',
  (openChatUrl) => {
    const props = example();
    render(<FlashDetailPage {...props} flash={{ ...props.flash, openChatUrl }} />);
    expect(screen.queryByText('오픈카톡방')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  },
);

it('대표 사진 로드 실패 후 새 주소를 받으면 다시 표시한다', () => {
  const props = example();
  const page = (coverUrl: string) => (
    <FlashDetailPage {...props} flash={{ ...props.flash, coverUrl }} />
  );
  const { rerender } = render(page('/cover.jpg'));
  const image = screen.getAllByRole('presentation')[0];

  assert.isDefined(image);
  expect(image).toHaveAttribute('src', '/cover.jpg');
  fireEvent.error(image);
  expect(image).not.toBeInTheDocument();
  rerender(page('/next.jpg'));
  expect(screen.getAllByRole('presentation')[0]).toHaveAttribute('src', '/next.jpg');
});
