/** iOS 클립보드 쓰기와 RPC 경계의 입력 차단·완료 시점·실패 정규화를 검증합니다. */
import { afterEach, expect, it, vi } from 'vitest';
import { setStringAsync } from 'expo-clipboard';
import { copyClipboard } from './copy-clipboard';

vi.mock('expo-clipboard', () => ({ setStringAsync: vi.fn<typeof setStringAsync>() }));
afterEach(() => vi.resetAllMocks());

it('입력 오류일 때 기존 클립보드를 건드리지 않는다', async () => {
  await expect(copyClipboard('')).rejects.toThrow('복사할 텍스트를 확인해 주세요.');
  expect(setStringAsync).not.toHaveBeenCalled();
});

it('원문을 전달하고 OS 쓰기가 끝난 뒤에만 성공한다', async () => {
  const pending = Promise.withResolvers<boolean>();
  vi.mocked(setStringAsync).mockReturnValue(pending.promise);
  const completed = vi.fn<(result: unknown) => void>();
  const result = copyClipboard(' 001-234 ').then(completed);
  expect(setStringAsync).toHaveBeenCalledWith(' 001-234 ');
  await Promise.resolve();
  expect(completed).not.toHaveBeenCalled();
  pending.resolve(true);
  await result;
  expect(completed).toHaveBeenCalledWith(undefined);
});

it.each(['false', 'throw'])('OS 쓰기 실패를 원문 없이 반환한다: %s', async (failure) => {
  if (failure === 'false') {
    vi.mocked(setStringAsync).mockResolvedValue(false);
  } else {
    vi.mocked(setStringAsync).mockRejectedValue(new Error('private'));
  }
  await expect(copyClipboard('001-234')).rejects.toThrow('클립보드에 복사하지 못했어요.');
});
