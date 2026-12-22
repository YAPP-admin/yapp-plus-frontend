/** 공개 웹 계측 API의 버전 호환성과 현재 문서 상태 구독을 검증합니다. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { observeStartupDocumentId, reportScreenReady, reportStartupIssue } from '../src/web';

const { native, linkBridge } = vi.hoisted(() => {
  const bridge = {
    isNativeMethodAvailable: vi.fn<(method: string) => boolean>(),
    reportScreenReady: vi.fn<(input: unknown) => Promise<void>>(),
    reportStartupIssue: vi.fn<(input: unknown) => Promise<void>>(),
    store: {
      getState: vi.fn<() => { startupDocumentId?: string | null }>(),
      subscribe: vi.fn<(listener: () => void) => () => void>(),
    },
  };
  return { native: bridge, linkBridge: vi.fn<() => typeof bridge>(() => bridge) };
});
vi.mock('@webview-bridge/web', () => ({ linkBridge }));

const ready = { screen: 'home', documentId: '1' } as const;
const issue = { stage: 'home', outcome: 'failure', documentId: '1' } as const;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  native.isNativeMethodAvailable.mockReturnValue(true);
  native.store.getState.mockReturnValue({ startupDocumentId: '1' });
});
afterEach(() => vi.unstubAllGlobals());

it('브라우저에서는 브리지에 접근하지 않습니다', async () => {
  vi.stubGlobal('window', {});
  const receive = vi.fn<(documentId: string | null) => void>();
  observeStartupDocumentId(receive)();
  await expect(reportScreenReady(ready)).resolves.toBe(false);
  await expect(reportStartupIssue(issue)).resolves.toBe(false);
  expect(linkBridge).not.toHaveBeenCalled();
  expect(native.store.subscribe).not.toHaveBeenCalled();
});

it('구버전 앱에서는 두 신규 RPC를 생략합니다', async () => {
  native.isNativeMethodAvailable.mockReturnValue(false);
  await expect(reportScreenReady(ready)).resolves.toBe(false);
  await expect(reportStartupIssue(issue)).resolves.toBe(false);
  expect(native.reportScreenReady).not.toHaveBeenCalled();
  expect(native.reportStartupIssue).not.toHaveBeenCalled();
});

it('현재 문서만 전송하고 오래된 문서의 신호는 생략합니다', async () => {
  native.reportScreenReady.mockResolvedValue();
  native.reportStartupIssue.mockResolvedValue();
  await expect(reportStartupIssue(issue)).resolves.toBe(true);
  await expect(reportScreenReady(ready)).resolves.toBe(true);
  expect(native.reportStartupIssue).toHaveBeenCalledWith(issue);
  expect(native.reportScreenReady).toHaveBeenCalledWith(ready);

  native.store.getState.mockReturnValue({ startupDocumentId: '2' });
  await expect(reportScreenReady(ready)).resolves.toBe(false);
  expect(native.reportScreenReady).toHaveBeenCalledTimes(1);
});

it('동기 예외와 비동기 거부를 전송 실패로 반환합니다', async () => {
  native.reportScreenReady.mockImplementation(() => {
    throw new Error('fixture');
  });
  native.reportStartupIssue.mockRejectedValue(new Error('fixture'));
  await expect(reportScreenReady(ready)).resolves.toBe(false);
  await expect(reportStartupIssue(issue)).resolves.toBe(false);
});

it('현재 저장소를 먼저 구독하고 늦게 공개된 식별자와 폐기를 전달합니다', () => {
  native.store.getState.mockReturnValue({});
  const release = vi.fn<() => void>();
  let notify: (() => void) | undefined;
  native.store.subscribe.mockImplementation((listener) => {
    notify = listener;
    return release;
  });
  const receive = vi.fn<(documentId: string | null) => void>();
  const cleanup = observeStartupDocumentId(receive);
  expect(native.store.subscribe).toHaveBeenCalledBefore(native.store.getState);
  expect(receive).toHaveBeenLastCalledWith(null);
  native.store.getState.mockReturnValue({ startupDocumentId: '1' });
  notify?.();
  expect(receive).toHaveBeenLastCalledWith('1');
  native.store.getState.mockReturnValue({ startupDocumentId: null });
  notify?.();
  expect(receive).toHaveBeenLastCalledWith(null);
  cleanup();
  expect(release).toHaveBeenCalledOnce();
});
