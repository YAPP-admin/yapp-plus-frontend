/** 공개 복사 함수의 환경 분기·원문 전달·실패 전파 설정을 검증합니다. */
import { afterEach, expect, it, vi } from 'vitest';
import { copyClipboard } from '../src/web';

const native = vi.hoisted(() => ({
  copyClipboard: vi.fn<(text: string) => Promise<void>>(),
  isNativeMethodAvailable: vi.fn<(method: string) => boolean>(),
}));
vi.mock('@webview-bridge/web', () => ({ linkBridge: () => native }));
afterEach(() => {
  native.copyClipboard.mockReset();
  native.isNativeMethodAvailable.mockReset();
  vi.unstubAllGlobals();
});

it('앱에서는 브리지에 원문만 전달한다', async () => {
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  const browserCopy = vi.fn<(text: string) => Promise<void>>();
  vi.stubGlobal('navigator', { clipboard: { writeText: browserCopy } });
  native.isNativeMethodAvailable.mockReturnValue(true);
  native.copyClipboard.mockResolvedValue();
  await expect(copyClipboard(' 001-234 ')).resolves.toBeUndefined();
  expect(native.copyClipboard).toHaveBeenCalledWith(' 001-234 ');
  expect(browserCopy).not.toHaveBeenCalled();
});

it('구버전 앱에서는 RPC와 브라우저 API로 우회하지 않고 업데이트를 안내한다', async () => {
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  const browserCopy = vi.fn<(text: string) => Promise<void>>();
  vi.stubGlobal('navigator', { clipboard: { writeText: browserCopy } });
  native.isNativeMethodAvailable.mockReturnValue(false);
  await expect(copyClipboard('001-234')).rejects.toThrow('앱을 업데이트');
  expect(native.copyClipboard).not.toHaveBeenCalled();
  expect(browserCopy).not.toHaveBeenCalled();
});

it('브라우저에서는 Clipboard API에 원문을 전달한다', async () => {
  vi.stubGlobal('window', {});
  const browserCopy = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
  vi.stubGlobal('navigator', { clipboard: { writeText: browserCopy } });
  await expect(copyClipboard(' 001-234 ')).resolves.toBeUndefined();
  expect(browserCopy).toHaveBeenCalledWith(' 001-234 ');
  expect(native.copyClipboard).not.toHaveBeenCalled();
});

it.each(['native', 'browser'])('쓰기 실패를 호출자에게 전파한다: %s', async (environment) => {
  vi.stubGlobal('window', environment === 'native' ? { ReactNativeWebView: {} } : {});
  native.isNativeMethodAvailable.mockReturnValue(true);
  const write = environment === 'native' ? native.copyClipboard : vi.fn<() => Promise<void>>();
  write.mockRejectedValue(new Error('copy failed'));
  vi.stubGlobal('navigator', { clipboard: { writeText: write } });
  await expect(copyClipboard('001-234')).rejects.toThrow('copy failed');
});
