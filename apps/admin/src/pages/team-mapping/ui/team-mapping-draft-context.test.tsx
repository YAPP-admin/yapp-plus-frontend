/** 팀 매핑 초안 Context의 참조 수명과 변경 반영을 검증한다. */
import { useEffect, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { TeamMappingDraftProvider, useTeamMappingDraft } from './team-mapping-draft-context';

function DraftObserver({ onValue }: { onValue: (value: unknown) => void }) {
  const value = useTeamMappingDraft();
  useEffect(() => {
    onValue(value);
  }, [onValue, value]);

  return (
    <>
      <output>{value.hasDirtyDraft ? '변경 있음' : '변경 없음'}</output>
      <button type="button" onClick={() => value.setCreateDirty(true)}>
        생성 초안 변경
      </button>
      <button type="button" onClick={value.resetDraft}>
        초기화
      </button>
    </>
  );
}

function DraftRerenderHarness({ onValue }: { onValue: (value: unknown) => void }) {
  const [renderCount, setRenderCount] = useState(0);

  return (
    <>
      <button type="button" onClick={() => setRenderCount((count) => count + 1)}>
        부모 다시 렌더링 {renderCount}
      </button>
      <TeamMappingDraftProvider>
        <DraftObserver onValue={onValue} />
      </TeamMappingDraftProvider>
    </>
  );
}

it('관련 없는 부모 갱신은 Context 값을 바꾸지 않고 초안 변경과 초기화는 반영한다', async () => {
  const user = userEvent.setup();
  const onValue = vi.fn<(value: unknown) => void>();
  render(<DraftRerenderHarness onValue={onValue} />);

  expect(screen.getByText('변경 없음')).toBeVisible();
  expect(onValue).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('button', { name: '부모 다시 렌더링 0' }));
  expect(onValue).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('button', { name: '생성 초안 변경' }));
  expect(screen.getByText('변경 있음')).toBeVisible();
  expect(onValue).toHaveBeenCalledTimes(2);
  await user.click(screen.getByRole('button', { name: '초기화' }));
  expect(screen.getByText('변경 없음')).toBeVisible();
  expect(onValue).toHaveBeenCalledTimes(3);
});
