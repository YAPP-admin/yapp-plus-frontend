/** 예시 공급과 로컬 초안 수명을 검증하며 제품 화면의 동작은 후속 기능에서 검증합니다. */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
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
  const invalid = MOIM_PREVIEW_SCENARIOS.filter(
    ({ data }) =>
      data.kind === 'flash' &&
      ((data.role === 'host' && data.canCancelParticipation) ||
        (data.recruitment === 'closed' && (data.canJoin || data.canCancelParticipation)) ||
        (data.canCloseRecruitment && data.role !== 'host')),
  );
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
  expect(screen.getByText('번개 만들기 선택')).toBeVisible();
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
