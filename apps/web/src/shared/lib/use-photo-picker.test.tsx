/** 신·구 브리지 선택, 사진 바이트의 소유권과 화면 이탈을 검증합니다. */
import type { PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { isPhotoPickerSupported, pickAttendancePhoto, pickPhotos } from '@yapp-plus/app-bridge/web';
import type { NativePhoto, PickPhotosResult } from '@yapp-plus/app-bridge';
import { usePhotoPicker } from './use-photo-picker';

vi.mock('@yapp-plus/app-bridge/web', () => ({
  isPhotoPickerSupported: vi.fn<typeof isPhotoPickerSupported>(),
  pickAttendancePhoto: vi.fn<typeof pickAttendancePhoto>(),
  pickPhotos: vi.fn<typeof pickPhotos>(),
}));
beforeEach(() => vi.resetAllMocks());
const photo: NativePhoto = {
  filename: 'photo.jpg',
  contentType: 'image/jpeg',
  sizeBytes: 3,
  width: 1,
  height: 1,
  base64: 'YWJj',
};
function setup() {
  const client = new QueryClient();
  const prepared = vi.fn<(files: File[]) => void>();
  const utils = renderHook(() => usePhotoPicker(prepared), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });

  return { ...utils, prepared, client };
}

it('신규 브리지의 선택 순서를 유지하고 mutation에는 사진 바이트를 남기지 않는다', async () => {
  vi.mocked(isPhotoPickerSupported).mockReturnValue(true);
  vi.mocked(pickPhotos).mockResolvedValue({
    status: 'SUCCESS',
    photos: [photo, { ...photo, base64: 'ZGVm' }],
    failures: [],
  });
  const { result, prepared, client } = setup();
  act(() => result.current.pick({ source: 'library', maxFiles: 5 }));
  await waitFor(() => expect(prepared).toHaveBeenCalledOnce());
  const files = prepared.mock.calls[0]?.[0] ?? [];
  expect(await Promise.all(files.map((file) => file.text()))).toEqual(['abc', 'def']);
  expect(client.getMutationCache().getAll()[0]?.state.variables).toEqual({
    source: 'library',
    maxFiles: 5,
  });
  expect(client.getMutationCache().getAll()[0]?.state.data).toBeNull();
});

it.each(['library', 'camera'] as const)(
  '구버전 앱의 %s 단일 선택은 기존 브리지로 연결한다',
  async (source) => {
    vi.mocked(isPhotoPickerSupported).mockReturnValue(false);
    vi.mocked(pickAttendancePhoto).mockResolvedValue({
      status: 'SUCCESS',
      photo: { ...photo, filename: 'team-attendance.jpg' },
    });
    const { result, prepared } = setup();
    act(() => result.current.pick({ source, maxFiles: 1 }));
    await waitFor(() => expect(prepared).toHaveBeenCalledOnce());
    expect(pickAttendancePhoto).toHaveBeenCalledWith({ source });
    expect(pickPhotos).not.toHaveBeenCalled();
  },
);

it.each<PickPhotosResult>([
  { status: 'CANCELLED' },
  { status: 'ERROR', code: 'PROCESSING_FAILED' },
  { status: 'SUCCESS', photos: [], failures: ['TOO_LARGE'] },
])('사진이 없는 응답은 기존 초안을 바꾸지 않는다: $status', async (response) => {
  vi.mocked(isPhotoPickerSupported).mockReturnValue(true);
  vi.mocked(pickPhotos).mockResolvedValue(response);
  const { result, prepared } = setup();
  act(() => result.current.pick({ source: 'library', maxFiles: 5 }));
  await waitFor(() => expect(pickPhotos).toHaveBeenCalledOnce());
  await waitFor(() => expect(result.current.isPending).toBe(false));
  expect(prepared).not.toHaveBeenCalled();
  expect(Boolean(result.current.error)).toBe(response.status !== 'CANCELLED');
});

it('화면을 떠난 뒤 도착한 사진은 초안으로 전달하지 않는다', async () => {
  vi.mocked(isPhotoPickerSupported).mockReturnValue(true);
  let resolve!: (value: PickPhotosResult) => void;
  vi.mocked(pickPhotos).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { result, prepared, unmount } = setup();
  act(() => result.current.pick({ source: 'library', maxFiles: 5 }));
  await waitFor(() => expect(result.current.isPending).toBe(true));
  unmount();
  await act(async () => {
    resolve({ status: 'SUCCESS', photos: [photo], failures: [] });
    await Promise.resolve();
  });
  expect(prepared).not.toHaveBeenCalled();
});
