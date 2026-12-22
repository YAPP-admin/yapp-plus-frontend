/** 사진 로드 실패와 화면 복귀 시 조회 갱신을 검증합니다. */
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useTeamAttendancePhotoUrls } from './use-team-attendance-photo-urls';

const photo = {
  photoId: 1,
  imageUrl: 'https://storage.test/attendance/team/1',
  imageUrlExpiresAt: '2099-01-01T00:00:00Z',
};

it('이미지 실패 시 이전 주소를 숨기고 조회를 한 번 갱신한다', async () => {
  const refetch = vi
    .fn<() => Promise<{ isError: boolean }>>()
    .mockResolvedValue({ isError: false });
  const { result, rerender } = renderHook(
    ({ input }) => useTeamAttendancePhotoUrls([input], refetch),
    {
      initialProps: { input: photo },
    },
  );
  await act(async () => {
    result.current.onImageError(photo);
    await Promise.resolve();
  });
  act(() => result.current.onImageError(photo));
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(result.current.getImageUrl(photo)).toBeNull();
  const refreshed = { ...photo, imageUrl: `${photo.imageUrl}?fresh` };
  rerender({ input: refreshed });
  expect(result.current.getImageUrl(refreshed)).toBe(refreshed.imageUrl);
});

it('수동 재시도에서 조회가 성공하면 실패 주소를 다시 표시한다', async () => {
  const refetch = vi
    .fn<() => Promise<{ isError: boolean }>>()
    .mockResolvedValue({ isError: false });
  const { result } = renderHook(() => useTeamAttendancePhotoUrls([photo], refetch));
  act(() => result.current.onImageError(photo));
  expect(result.current.getImageUrl(photo)).toBeNull();
  await act(() => result.current.retryImages());
  expect(result.current.getImageUrl(photo)).toBe(photo.imageUrl);
});

it('안전하지 않은 사진 주소는 표시하지 않는다', () => {
  const refetch = vi.fn<() => Promise<{ isError: boolean }>>();
  const unsafePhoto = { ...photo, imageUrl: 'http://storage.test/photo' };
  const { result } = renderHook(() => useTeamAttendancePhotoUrls([unsafePhoto], refetch));
  expect(result.current.getImageUrl(unsafePhoto)).toBeNull();
  expect(refetch).not.toHaveBeenCalled();
});

it('같은 사진의 주소가 바뀌어도 자동 재조회는 한 번만 한다', () => {
  const refetch = vi
    .fn<() => Promise<{ isError: boolean }>>()
    .mockResolvedValue({ isError: false });
  const { result, rerender } = renderHook(
    ({ input }) => useTeamAttendancePhotoUrls([input], refetch),
    {
      initialProps: { input: photo },
    },
  );
  act(() => {
    result.current.onImageError(photo);
    result.current.onImageError(photo);
  });
  const refreshed = { ...photo, imageUrl: `${photo.imageUrl}?fresh` };
  rerender({ input: refreshed });
  expect(result.current.getImageUrl(refreshed)).toBe(refreshed.imageUrl);
  act(() => result.current.onImageError(refreshed));
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(result.current.getImageUrl(refreshed)).toBeNull();
  expect(result.current.imageRefreshFailed).toBe(true);
});

it('새 사진 로드 성공 뒤 다시 실패하면 자동으로 갱신한다', () => {
  const refetch = vi
    .fn<() => Promise<{ isError: boolean }>>()
    .mockResolvedValue({ isError: false });
  const { result, rerender } = renderHook(
    ({ input }) => useTeamAttendancePhotoUrls([input], refetch),
    {
      initialProps: { input: photo },
    },
  );
  act(() => result.current.onImageError(photo));
  const refreshed = { ...photo, imageUrl: `${photo.imageUrl}?fresh` };
  rerender({ input: refreshed });
  act(() => result.current.onImageLoad(refreshed));
  act(() => result.current.onImageError(refreshed));
  expect(refetch).toHaveBeenCalledTimes(2);
});

it('사진마다 실패를 구분하고 수동 재조회에 실패하면 실패 상태를 유지한다', async () => {
  const other = { ...photo, photoId: 2 };
  const refetch = vi.fn<() => Promise<{ isError: boolean }>>().mockResolvedValue({ isError: true });
  const { result } = renderHook(() => useTeamAttendancePhotoUrls([photo, other], refetch));
  act(() => result.current.onImageError(photo));
  expect(result.current.getImageUrl(photo)).toBeNull();
  expect(result.current.getImageUrl(other)).toBe(other.imageUrl);
  act(() => result.current.onImageError(other));
  expect(refetch).toHaveBeenCalledTimes(2);
  await act(() => result.current.retryImages());
  expect(result.current.getImageUrl(photo)).toBeNull();
  expect(result.current.getImageUrl(other)).toBeNull();
});
