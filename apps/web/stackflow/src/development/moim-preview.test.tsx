/** 예시 공급과 번개 참여 결과, 로컬 초안의 수명을 검증합니다. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { expectControlEnabled } from '@/shared/testing/expect-control-enabled';
import { MoimPreviewContent } from './moim-preview';
import {
  DEFAULT_MOIM_SCENARIO,
  MOIM_PREVIEW_SCENARIOS,
  type MoimPreviewScenario,
} from './moim-preview-scenarios';

it('예시 ID가 유일하고 기본값을 포함하며 확정된 행동 제한을 지킨다', () => {
  expect(new Set(MOIM_PREVIEW_SCENARIOS.map(({ id }) => id)).size).toBe(
    MOIM_PREVIEW_SCENARIOS.length,
  );
  expect(MOIM_PREVIEW_SCENARIOS).toContain(DEFAULT_MOIM_SCENARIO);
  const invalid = MOIM_PREVIEW_SCENARIOS.filter(({ data }) => {
    if (data.kind !== 'flash') {
      return false;
    }
    const isHost = data.participants.some((member) => member.isHost && member.isMe);

    return (
      (isHost && data.canCancelParticipation) ||
      (data.recruitment === 'closed' && (data.canJoin || data.canCancelParticipation)) ||
      (data.canCloseRecruitment && !isHost)
    );
  });
  expect(invalid).toEqual([]);
});

it('선택한 예시의 데이터·역할·행동을 함께 공급하고 빈 입력을 구분한다', async () => {
  const user = userEvent.setup();
  render(<MoimPreviewContent />);
  expect(screen.getByRole('radio', { name: '소모임 참여자' })).toBeChecked();
  expect(screen.getByText('인증 작성: 가능')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '모집 중 번개 방장' }));
  const data = within(screen.getByRole('region', { name: '검수 데이터' }));
  expect(data.getByText('역할: 방장 (참여자)')).toBeVisible();
  expect(data.getByText('참여 취소: 불가')).toBeVisible();
  expect(data.getByText('수동 마감: 가능')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '빈 데이터' }));
  const empty = within(screen.getByRole('region', { name: '검수 데이터' }));
  expect(empty.getByText('검수할 모임이 없습니다.')).toBeVisible();
  expect(empty.queryByText(/참여 취소/)).not.toBeInTheDocument();
});

function Draft({ scenario }: { scenario: MoimPreviewScenario }) {
  const [value, setValue] = useState(scenario.label);

  return (
    <label>
      검수 초안
      <input value={value} onChange={(event) => setValue(event.target.value)} />
    </label>
  );
}
const renderDraft = (scenario: MoimPreviewScenario) => <Draft scenario={scenario} />;

it('전환·초기화는 하위 초안을 폐기하고 새 진입은 기본 예시로 복원한다', async () => {
  const initial = JSON.stringify(MOIM_PREVIEW_SCENARIOS);
  const user = userEvent.setup();
  const view = render(<MoimPreviewContent renderPreview={renderDraft} />);
  await user.type(screen.getByRole('textbox', { name: '검수 초안' }), ' 변경');
  await user.click(screen.getByRole('radio', { name: '소모임 참여자' }));
  expect(screen.getByRole('textbox', { name: '검수 초안' })).toHaveValue('소모임 참여자 변경');
  await user.keyboard('{ArrowDown}');
  expect(screen.getByRole('radio', { name: '모집 중 번개 비참여자' })).toBeChecked();
  expect(screen.getByRole('textbox', { name: '검수 초안' })).toHaveValue('모집 중 번개 비참여자');
  await user.type(screen.getByRole('textbox', { name: '검수 초안' }), ' 변경');
  const reset = screen.getByRole('button', { name: '현재 예시 초기화' });
  await user.click(reset);
  expect(reset).toHaveFocus();
  expect(screen.getByRole('textbox', { name: '검수 초안' })).toHaveValue('모집 중 번개 비참여자');
  expect(screen.getByRole('radio', { name: '모집 중 번개 비참여자' })).toBeChecked();
  view.unmount();
  render(<MoimPreviewContent renderPreview={renderDraft} />);
  expect(screen.getByRole('textbox', { name: '검수 초안' })).toHaveValue('소모임 참여자');
  expect(JSON.stringify(MOIM_PREVIEW_SCENARIOS)).toBe(initial);
});

async function confirmParticipation(user: ReturnType<typeof userEvent.setup>, cancel = false) {
  const page = within(screen.getByRole('article', { name: '번개 상세' }));
  await user.click(page.getByRole('button', { name: cancel ? '참여 취소하기' : '참여하기' }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: cancel ? '취소하기' : '참여하기' }));
}

it('정원 도달 후 참여·취소·재참여에서 동일한 명단과 인원, 본인 표시, 입장 링크를 유지한다', async () => {
  const user = userEvent.setup();
  const initial = JSON.stringify(MOIM_PREVIEW_SCENARIOS);
  render(<MoimPreviewContent />);
  await user.click(screen.getByRole('radio', { name: '정원 도달 번개' }));
  const detail = within(screen.getByRole('article', { name: '번개 상세' }));
  const list = within(screen.getByRole('list', { name: '모임 목록' }));
  const before = detail.getAllByRole('listitem').map((member) => member.textContent);

  for (const cancel of [false, true, false]) {
    await confirmParticipation(user, cancel);
    expect(
      await screen.findByText(cancel ? '번개 참여를 취소했어요' : '번개에 참여했어요'),
    ).toBeVisible();
    const count = cancel ? 5 : 6;
    expect(list.getByRole('button', { name: /세션 끝나고 공덕 저녁/ })).toHaveTextContent(
      `${count} / 5명`,
    );
    expect(detail.getAllByText(`${count}/5명`)).toHaveLength(2);
    expect(detail.getByText('모집 중')).toBeVisible();
    const members = detail.getAllByRole('listitem');
    expect(members).toHaveLength(count);
    expect(
      members
        .filter((member) => !member.textContent.includes('김야뿌'))
        .map((member) => member.textContent),
    ).toEqual(before);
    expect(detail.queryAllByText('나')).toHaveLength(cancel ? 0 : 1);
    expect(detail.queryAllByRole('link', { name: '오픈카톡방 입장' })).toHaveLength(cancel ? 0 : 1);
  }
  expect(JSON.stringify(MOIM_PREVIEW_SCENARIOS)).toBe(initial);
});

it('정원 초과 참여 결과는 초기화와 예시 전환 시 폐기한다', async () => {
  const user = userEvent.setup();
  render(<MoimPreviewContent />);
  const over = screen.getByRole('radio', { name: '시간 미정 · 정원 초과 번개' });
  await user.click(over);
  await confirmParticipation(user);
  expect(screen.getAllByText('6/4명')).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(screen.queryByText('번개에 참여했어요')).not.toBeInTheDocument();
  expect(screen.getAllByText('5/4명')).toHaveLength(2);
  await confirmParticipation(user);
  await user.click(screen.getByRole('radio', { name: '모집 중 번개 참여자' }));
  expect(screen.queryByText('번개에 참여했어요')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '참여 취소하기' })).toBeVisible();
  await user.click(screen.getByText('입장'));
  expect(await screen.findByText('오픈카톡방 입장 선택')).toBeVisible();
  await user.click(over);
  expect(screen.getAllByText('5/4명')).toHaveLength(2);
});

it('입력 검수 예시 전환과 초기화는 초안을 폐기하고 필수 조건을 적용한다', async () => {
  const user = userEvent.setup();
  render(<MoimPreviewContent />);
  await user.click(screen.getByRole('button', { name: '입력 조건 확인' }));
  expect(screen.getByText('사진을 1장 이상 추가해 주세요.')).toBeVisible();
  expect(screen.getByText('내용을 입력해 주세요.')).toBeVisible();
  await user.type(screen.getByRole('textbox', { name: /내용/ }), '작성 내용');
  await user.click(screen.getByRole('radio', { name: '인증 · 사진과 본문 선택' }));
  expect(screen.getByRole('textbox', { name: /내용/ })).toHaveValue('');
  await user.click(screen.getByRole('button', { name: '입력 조건 확인' }));
  expect(screen.getByText('입력 조건을 충족했어요.')).toBeVisible();
  await user.type(screen.getByRole('textbox', { name: /내용/ }), '다시 입력');
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(screen.getByRole('textbox', { name: /내용/ })).toHaveValue('');
  expect(screen.getByRole('radio', { name: '인증 · 사진과 본문 필수' })).toBeChecked();
});

it('개발 목록에서 필터와 선택 결과를 확인하고 초기화·예시 전환으로 폐기한다', async () => {
  const user = userEvent.setup();
  render(<MoimPreviewContent />);
  expect(screen.getByRole('tab', { name: '뒤풀이' })).toBeVisible();
  expect(screen.getByRole('tab', { name: '모임', selected: true })).toBeVisible();
  await user.click(screen.getByRole('radio', { name: '번개' }));
  await user.click(screen.getByRole('button', { name: /한강 러닝/ }));
  expect(screen.getByText('선택한 모임: flash · running')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '번개 만들기' }));
  expect(screen.getByRole('form', { name: '번개 만들기' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(screen.getByRole('radio', { name: '전체' })).toBeChecked();
  expect(screen.getByLabelText('목록 동작 결과')).toBeEmptyDOMElement();
  await user.click(screen.getByRole('radio', { name: '마감된 번개 참여자' }));
  expect(screen.getByRole('button', { name: /공덕 저녁/ })).toHaveAccessibleName(/마감/);
  await user.click(screen.getByRole('radio', { name: '소모임' }));
  await user.click(screen.getByRole('button', { name: /iOS 아키텍처/ }));
  await user.click(screen.getByRole('radio', { name: '빈 데이터' }));
  expect(screen.getByRole('radio', { name: '전체' })).toBeChecked();
  expect(screen.getByLabelText('목록 동작 결과')).toBeEmptyDOMElement();
  expect(screen.getByText('아직 모임이 없어요.')).toBeVisible();
  expect(screen.queryByRole('list', { name: '모임 목록' })).not.toBeInTheDocument();
});

it('댓글이 없는 인증에 반응하면 좋아요와 댓글의 상태·집계가 함께 바뀐다', async () => {
  const user = userEvent.setup();
  render(<MoimPreviewContent />);
  await user.click(screen.getByRole('radio', { name: '활동 인증 · 댓글 없음' }));
  const preview = within(screen.getByRole('region', { name: '게시물 반응 검수' }));
  const like = preview.getByRole('button', { name: '좋아요 0', pressed: false });
  await user.click(like);
  await user.click(preview.getByRole('button', { name: '좋아요 1', pressed: true }));
  expect(like).toHaveAccessibleName('좋아요 0');
  expect(preview.getByText('아직 댓글이 없어요.')).toBeVisible();
  const input = preview.getByRole('textbox');
  await user.type(input, '첫 댓글');
  await user.click(preview.getByRole('button', { name: '댓글 등록' }));
  expect(input).toHaveValue('');
  expect(preview.queryByText('아직 댓글이 없어요.')).not.toBeInTheDocument();
  expect(preview.getByRole('article')).toHaveTextContent('댓글 1');
  expect(preview.getByRole('heading', { name: '댓글 1' })).toBeVisible();
  expect(await screen.findByText('댓글을 업로드했어요')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '확인' }));
  await waitFor(() => expect(screen.queryByText('댓글을 업로드했어요')).not.toBeInTheDocument());
  await user.type(input, '새 댓글');
  await user.click(preview.getByRole('button', { name: '댓글 등록' }));
  const items = preview.getAllByRole('listitem');
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent('새 댓글');
  expect(items[1]).toHaveTextContent('첫 댓글');
  expect(preview.getByRole('article')).toHaveTextContent('댓글 2');
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(screen.queryByText('새 댓글')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '댓글 3' })).toBeVisible();
});

it('반응 검수 조건마다 허용 행동을 구분하고 번개 기록으로 전환하면 초안을 폐기한다', async () => {
  const user = userEvent.setup();
  render(<MoimPreviewContent />);
  const preview = within(screen.getByRole('region', { name: '게시물 반응 검수' }));

  for (const [name, canLike, canComment] of [
    ['좋아요만 허용', true, false],
    ['모두 비허용', false, false],
    ['댓글만 허용', false, true],
  ] as const) {
    await user.click(preview.getByRole('radio', { name }));
    expectControlEnabled(preview.getByRole('button', { name: '좋아요 4' }), canLike);
    expectControlEnabled(preview.getByRole('textbox'), canComment);
    expect(preview.getAllByRole('listitem')).toHaveLength(3);
  }
  await user.type(preview.getByRole('textbox'), '남아 있는 초안');
  await user.click(preview.getByRole('radio', { name: '번개 기록 · 기본' }));
  expect(preview.getByRole('textbox')).toHaveValue('');
  await user.type(preview.getByRole('textbox'), '번개 댓글');
  await user.click(preview.getByRole('button', { name: '댓글 등록' }));
  expect(preview.getByRole('article', { name: /번개 기록/ })).toHaveTextContent('댓글 5');
});
