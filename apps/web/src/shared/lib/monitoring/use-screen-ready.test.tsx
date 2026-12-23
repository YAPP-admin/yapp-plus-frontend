/** 시작 계측이 실제 프레임 순서와 네이티브 문서 경계를 지키는지 검증합니다. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type * as WebBridge from '@yapp-plus/app-bridge/web';
import type { observeStartupDocument } from './observe-startup-document';
import { useScreenReady } from './use-screen-ready';

const bridge = vi.hoisted(() => ({
  reportScreenReady: vi.fn<typeof WebBridge.reportScreenReady>(),
  reportStartupIssue: vi.fn<typeof WebBridge.reportStartupIssue>(),
}));
vi.mock('@yapp-plus/app-bridge/web', () => bridge);

const observe = vi.hoisted(() => vi.fn<typeof observeStartupDocument>());
vi.mock('./observe-startup-document', () => ({ observeStartupDocument: observe }));

let receiveDocument: (id: string | null) => void;
let receiveForeground: (active: boolean) => void;
let nextFrame: number;
const frames = new Map<number, FrameRequestCallback>();

beforeEach(() => {
  nextFrame = 0;
  observe.mockImplementation((receive, close) => {
    let id: string | null = null;
    let foreground = true;
    const publish = () => receive({ id, foreground, pendingPush: false });
    receiveDocument = (next) => {
      id = next;
      publish();
    };
    receiveForeground = (active) => {
      foreground = active;
      publish();
    };
    window.addEventListener('pagehide', close);
    publish();

    return () => window.removeEventListener('pagehide', close);
  });
  bridge.reportScreenReady.mockResolvedValue(true);
  bridge.reportStartupIssue.mockResolvedValue(true);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback);

    return nextFrame;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});
afterEach(() => {
  frames.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function tick() {
  return act(() => {
    const callbacks = [...frames.values()];
    frames.clear();

    for (const callback of callbacks) {
      callback(0);
    }

    return Promise.resolve();
  });
}

const readyHome = {
  screen: 'home',
  issueStage: 'home',
  authFailed: false,
  contentFailed: false,
} as const;

it('늦게 공개된 문서에서 두 프레임 후 한 번만 준비를 보낸다', async () => {
  const { rerender } = renderHook(useScreenReady, { initialProps: readyHome });
  await tick();
  expect(bridge.reportScreenReady).not.toHaveBeenCalled();
  act(() => receiveDocument('first'));
  await tick();
  expect(bridge.reportScreenReady).not.toHaveBeenCalled();
  await tick();
  rerender(readyHome);
  await tick();
  expect(bridge.reportScreenReady).toHaveBeenCalledExactlyOnceWith({
    documentId: 'first',
    screen: 'home',
  });
});

it.each(['hidden', 'pagehide', 'new-document'])(
  '프레임 사이 %s로 이탈하면 예약한 준비를 보내지 않는다',
  async (exit) => {
    renderHook(useScreenReady, { initialProps: readyHome });
    act(() => receiveDocument('first'));
    await tick();
    act(() => {
      if (exit === 'hidden') {
        receiveForeground(false);
      } else if (exit === 'pagehide') {
        window.dispatchEvent(new Event('pagehide'));
      } else {
        receiveDocument('second');
      }
    });
    await tick();
    await tick();
    expect(bridge.reportScreenReady).not.toHaveBeenCalled();
  },
);

it.each([true, false])(
  '문서 공개 전 조회 실패는 준비보다 먼저 전달하고 전송 성공이 확인된 복구만 보낸다 (%s)',
  async (delivered) => {
    let resolveDelivery!: (value: boolean) => void;
    bridge.reportStartupIssue.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDelivery = resolve;
      }),
    );
    const initialProps: Parameters<typeof useScreenReady>[0] = {
      ...readyHome,
      screen: null,
      contentFailed: true,
    };
    const { rerender } = renderHook(useScreenReady, { initialProps });
    rerender(readyHome);
    act(() => receiveDocument('first'));
    await tick();
    await tick();

    expect(bridge.reportStartupIssue).toHaveBeenCalledExactlyOnceWith({
      documentId: 'first',
      stage: 'home',
      outcome: 'failure',
    });
    expect(bridge.reportScreenReady).not.toHaveBeenCalled();
    await act(() => {
      resolveDelivery(delivered);

      return Promise.resolve();
    });
    expect(bridge.reportScreenReady).toHaveBeenCalledTimes(delivered ? 1 : 0);
  },
);

it('전면 상태가 끊기면 실패 신호를 재전송하고 이전 응답을 사용하지 않는다', async () => {
  let resolveFirst!: (value: boolean) => void;
  bridge.reportStartupIssue
    .mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve;
      }),
    )
    .mockResolvedValueOnce(false);
  renderHook(useScreenReady, { initialProps: { ...readyHome, contentFailed: true } });
  act(() => receiveDocument('first'));
  await tick();
  act(() => receiveForeground(false));
  act(() => receiveForeground(true));
  resolveFirst(true);
  await tick();
  await tick();

  expect(bridge.reportStartupIssue).toHaveBeenCalledTimes(2);
  expect(bridge.reportScreenReady).not.toHaveBeenCalled();
});

it('문서 ID가 늦게 공개되면 구간 실패 뒤에 실행 제외를 보낸다', () => {
  renderHook(useScreenReady, {
    initialProps: { ...readyHome, screen: null, authFailed: true, outcome: 'excluded' },
  });
  act(() => receiveDocument('first'));
  expect(bridge.reportStartupIssue.mock.calls).toEqual([
    [{ documentId: 'first', stage: 'auth', outcome: 'failure' }],
    [{ documentId: 'first', stage: 'home', outcome: 'excluded' }],
  ]);
});

it('첫 문서 상태에 푸시가 있어도 인증 실패를 먼저 보낸다', () => {
  observe.mockImplementationOnce((receive) => {
    receive({ id: 'first', foreground: true, pendingPush: true });

    return () => {};
  });
  renderHook(useScreenReady, {
    initialProps: { ...readyHome, authFailed: true },
  });
  expect(bridge.reportStartupIssue.mock.calls).toEqual([
    [{ documentId: 'first', stage: 'auth', outcome: 'failure' }],
    [{ documentId: 'first', stage: 'home', outcome: 'excluded' }],
  ]);
  expect(bridge.reportScreenReady).not.toHaveBeenCalled();
});
