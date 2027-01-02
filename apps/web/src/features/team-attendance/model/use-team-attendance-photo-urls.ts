/** 사진 로드 실패와 화면 복귀 시 목록 또는 피드 조회를 갱신합니다. */
import { useRef, useState } from 'react';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';

type TeamPhotoUrl = {
  photoId: number;
  imageUrl: string | null;
};

function isPhotoUrl(value: string) {
  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' ||
      (import.meta.env.DEV &&
        import.meta.env.VITE_API_MOCKING === 'true' &&
        url.origin === window.location.origin &&
        url.pathname === '/images/home/team-session-sample-photo.png')
    );
  } catch {
    return false;
  }
}

/** 실패한 주소는 숨기고 새 주소가 발급되면 다시 표시합니다. */
export function useTeamAttendancePhotoUrls(
  photos: readonly TeamPhotoUrl[],
  refetch: (options?: { cancelRefetch?: boolean }) => Promise<{ isError: boolean }>,
) {
  const active = useScreenActiveContext();
  const failedRef = useRef(new Map<number, string>());
  const attemptedRef = useRef(new Set<number>());
  const [failedUrls, setFailedUrls] = useState<ReadonlyMap<number, string>>(() => new Map());

  function getImageUrl(photo: TeamPhotoUrl) {
    return photo.imageUrl &&
      isPhotoUrl(photo.imageUrl) &&
      failedUrls.get(photo.photoId) !== photo.imageUrl
      ? photo.imageUrl
      : null;
  }

  async function retryImages() {
    const previous = new Map(failedRef.current);
    const { isError } = await refetch({ cancelRefetch: false });

    if (!isError) {
      for (const [id, url] of previous) {
        if (failedRef.current.get(id) === url) {
          failedRef.current.delete(id);
          attemptedRef.current.delete(id);
        }
      }
      setFailedUrls(new Map(failedRef.current));
    }
  }

  function onImageError(photo: TeamPhotoUrl) {
    if (!active || !photo.imageUrl || failedRef.current.get(photo.photoId) === photo.imageUrl) {
      return;
    }
    failedRef.current.set(photo.photoId, photo.imageUrl);
    setFailedUrls(new Map(failedRef.current));

    if (!attemptedRef.current.has(photo.photoId)) {
      attemptedRef.current.add(photo.photoId);
      void refetch({ cancelRefetch: false });
    }
  }

  function onImageLoad(photo: TeamPhotoUrl) {
    if (
      photos.some(
        (current) => current.photoId === photo.photoId && current.imageUrl === photo.imageUrl,
      )
    ) {
      attemptedRef.current.delete(photo.photoId);
    }
  }

  const imageRefreshFailed = photos.some(
    ({ photoId, imageUrl }) => imageUrl !== null && failedUrls.get(photoId) === imageUrl,
  );

  return { getImageUrl, onImageError, onImageLoad, retryImages, imageRefreshFailed };
}
