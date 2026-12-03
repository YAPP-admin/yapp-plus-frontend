/** 사진 웹 RPC 연결과 통신 실패 정규화만 확인한다. 파일 규칙은 photo.test.ts가 담당한다. */
import { afterEach, expect, it, vi } from 'vitest';
import { pickAttendancePhoto, pickPhotos, isPhotoPickerSupported } from '../src/web';

const native = vi.hoisted(() => ({
  pickAttendancePhoto: vi.fn<() => Promise<unknown>>(),
  pickPhotos: vi.fn<() => Promise<unknown>>(),
  isNativeMethodAvailable: vi.fn<(method: string) => boolean>(),
}));
vi.mock('@webview-bridge/web', () => ({ linkBridge: () => native }));
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('일반 브라우저에서는 native 사진 RPC를 호출하지 않는다', async () => {
  vi.stubGlobal('window', {});
  expect(await pickAttendancePhoto({ source: 'library' })).toEqual({
    status: 'ERROR',
    code: 'PROCESSING_FAILED',
  });
  expect(native.pickAttendancePhoto).not.toHaveBeenCalled();
  expect(isPhotoPickerSupported()).toBe(false);
  expect(await pickPhotos({ source: 'library', maxFiles: 3 })).toEqual({
    status: 'ERROR',
    code: 'UNSUPPORTED',
  });
  expect(native.pickPhotos).not.toHaveBeenCalled();
});

it('구버전 앱에서는 새 RPC를 호출하지 않고 기존 출석 선택을 유지한다', async () => {
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  native.isNativeMethodAvailable.mockReturnValue(false);
  native.pickAttendancePhoto.mockResolvedValue({ status: 'CANCELLED' });
  expect(isPhotoPickerSupported()).toBe(false);
  expect(await pickPhotos({ source: 'library', maxFiles: 2 })).toEqual({
    status: 'ERROR',
    code: 'UNSUPPORTED',
  });
  expect(native.pickPhotos).not.toHaveBeenCalled();
  expect(await pickAttendancePhoto({ source: 'library' })).toEqual({ status: 'CANCELLED' });
});

it('새 앱에 남은 장수를 전달하고 요청 장수보다 많은 응답은 거부한다', async () => {
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  native.isNativeMethodAvailable.mockReturnValue(true);
  const response = { status: 'SUCCESS', photos: [], failures: ['TOO_LARGE', 'INVALID_IMAGE'] };
  native.pickPhotos.mockResolvedValue(response);
  expect(isPhotoPickerSupported()).toBe(true);
  expect(native.isNativeMethodAvailable).toHaveBeenCalledWith('pickPhotos');
  expect(await pickPhotos({ source: 'library', maxFiles: 2 })).toEqual(response);
  expect(native.pickPhotos).toHaveBeenCalledWith({ source: 'library', maxFiles: 2 });
  expect(await pickPhotos({ source: 'library', maxFiles: 1 })).toEqual({
    status: 'ERROR',
    code: 'PROCESSING_FAILED',
  });
});

it('새 RPC의 통신 예외를 정규화한다', async () => {
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  native.isNativeMethodAvailable.mockReturnValue(true);
  native.pickPhotos.mockRejectedValue(new Error('private path'));
  expect(await pickPhotos({ source: 'library', maxFiles: 1 })).toEqual({
    status: 'ERROR',
    code: 'PROCESSING_FAILED',
  });
});

it('선택 경로를 전달하고 native 취소 응답을 유지한다', async () => {
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  native.pickAttendancePhoto.mockResolvedValue({ status: 'CANCELLED', raw: 'private' });
  expect(await pickAttendancePhoto({ source: 'camera' })).toEqual({ status: 'CANCELLED' });
  expect(native.pickAttendancePhoto).toHaveBeenCalledWith({ source: 'camera' });
});

it.each(['invalid', 'throw'])('잘못된 응답·통신 예외를 정규화한다: %s', async (failure) => {
  vi.stubGlobal('window', { ReactNativeWebView: {} });
  if (failure === 'throw') {
    native.pickAttendancePhoto.mockRejectedValue(new Error('private'));
  } else {
    native.pickAttendancePhoto.mockResolvedValue({ status: 'SUCCESS' });
  }
  expect(await pickAttendancePhoto({ source: 'library' })).toEqual({
    status: 'ERROR',
    code: 'PROCESSING_FAILED',
  });
});
