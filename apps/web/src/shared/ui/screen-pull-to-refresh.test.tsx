/** 당기기 시작 위치, 연속 동작 차단과 화면 활성 조건을 검증합니다. */
import { PullToRefresh } from '@seed-design/react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { assert, expect, it, vi } from 'vitest';
import { ScreenActiveContext } from '../lib/screen-activity';
import { pullToRefresh } from '../testing/pull-to-refresh';
import { ScreenPullToRefresh } from './screen-pull-to-refresh';

it('최상단에서 충분히 당긴 경우만 실행하고 진행 중에는 다시 요청하지 않는다', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const refresh = vi.fn<() => Promise<void>>(() => pending);
  const { container } = render(
    <ScreenPullToRefresh onRefresh={refresh}>
      <p>빈 목록</p>
    </ScreenPullToRefresh>,
  );
  const target = screen.getByText('빈 목록');
  const scroller = container.querySelector<HTMLElement>('[data-screen-pull-to-refresh]');
  assert(scroller);
  scroller.scrollTop = 120;
  pullToRefresh(target);
  scroller.scrollTop = 0;
  pullToRefresh(target, 15);
  expect(refresh).not.toHaveBeenCalled();
  pullToRefresh(target);
  pullToRefresh(target);
  expect(refresh).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish();
    await pending;
  });
});

it('비활성 화면과 비활성화된 본문에서는 당겨도 요청하지 않는다', () => {
  const refresh = vi.fn<() => Promise<void>>();
  const view = (active: boolean) => (
    <ScreenActiveContext value={active}>
      <ScreenPullToRefresh onRefresh={refresh} disabled={active}>
        <p>본문</p>
      </ScreenPullToRefresh>
    </ScreenActiveContext>
  );
  const { rerender } = render(view(false));
  pullToRefresh(screen.getByText('본문'));
  rerender(view(true));
  pullToRefresh(screen.getByText('본문'));
  expect(refresh).not.toHaveBeenCalled();
});

it('스크롤 잠금이 풀리면 다시 당길 수 있고 갱신 실패 후에도 재시도할 수 있다', async () => {
  let fail!: (reason: Error) => void;
  const pending = new Promise<void>((_resolve, reject) => {
    fail = reject;
  });
  const refresh = vi
    .fn<() => Promise<void>>()
    .mockReturnValueOnce(pending)
    .mockResolvedValue(undefined);
  const { container } = render(
    <ScreenPullToRefresh onRefresh={refresh}>
      <p>본문</p>
    </ScreenPullToRefresh>,
  );
  const target = screen.getByText('본문');
  const [preventPull] = Object.keys(PullToRefresh.preventPull);
  assert(preventPull);
  container.setAttribute(preventPull, '');
  pullToRefresh(target);
  expect(refresh).not.toHaveBeenCalled();
  container.removeAttribute(preventPull);
  pullToRefresh(target);
  expect(refresh).toHaveBeenCalledOnce();
  await act(async () => {
    fail(new Error('새로고침 요청에 실패했습니다.'));
    await expect(pending).rejects.toThrow('새로고침 요청에 실패했습니다.');
  });
  pullToRefresh(target);
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
});
