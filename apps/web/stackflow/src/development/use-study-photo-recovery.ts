/** 인증 사진의 읽기 주소가 만료되면 글을 다시 조회해 사진을 교체합니다. */
import { useRef, useState } from 'react';
import { useMutation, type RefetchOptions } from '@tanstack/react-query';

/** 실패한 사진이 모두 로드될 때까지 한 번만 자동 갱신하고 이후에는 수동 재시도를 제공합니다. */
export function useStudyPhotoRecovery(refetch: (options: RefetchOptions) => Promise<unknown>) {
  const attemptedRef = useRef(false);
  const failedPhotosRef = useRef(new Set<number>());
  const [hasRepeatedFailure, setHasRepeatedFailure] = useState(false);
  const [version, setVersion] = useState(0);
  const refresh = useMutation({
    mutationFn: () => refetch({ cancelRefetch: false, throwOnError: true }),
    onSuccess: () => setVersion((value) => value + 1),
  });

  function retry() {
    attemptedRef.current = true;
    setHasRepeatedFailure(false);
    refresh.mutate();
  }

  function onPhotoError(index: number) {
    failedPhotosRef.current.add(index);

    if (refresh.isPending) {
      return;
    }

    if (attemptedRef.current) {
      setHasRepeatedFailure(true);

      return;
    }
    retry();
  }

  function onPhotoLoad(index: number) {
    if (failedPhotosRef.current.delete(index) && failedPhotosRef.current.size === 0) {
      attemptedRef.current = false;
    }
  }

  return {
    version,
    isPending: refresh.isPending,
    isError: refresh.isError || hasRepeatedFailure,
    onPhotoError,
    onPhotoLoad,
    retry,
  };
}
