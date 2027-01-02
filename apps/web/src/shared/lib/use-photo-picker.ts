/** 사진 바이트는 소비 화면에만 전달하고 선택 상태와 안내 문구만 mutation에 보관합니다. */
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { isPhotoPickerSupported, pickAttendancePhoto, pickPhotos } from '@yapp-plus/app-bridge/web';
import type { PickPhotosInput, PickPhotosResult } from '@yapp-plus/app-bridge';

type PhotoPickerFailureCode = Extract<PickPhotosResult, { status: 'ERROR' }>['code'];
const FAILURE_TYPES = {
  PERMISSION_DENIED: 'permission_denied',
  BUSY: 'busy',
  TOO_LARGE: 'too_large',
  INVALID_IMAGE: 'invalid_image',
  INVALID_INPUT: 'invalid_input',
  PROCESSING_FAILED: 'processing_failed',
  UNSUPPORTED: 'unsupported',
} satisfies { [Code in PhotoPickerFailureCode]: Lowercase<Code> };

/** 실패 안내에 대응하는 고정 코드만 노출하며 사진 데이터는 포함하지 않는다. */
class PhotoPickerError extends Error {
  constructor(
    readonly code: PhotoPickerFailureCode,
    message: string,
  ) {
    super(message);
    this.name = 'PhotoPickerError';
  }
}

/** 화면 안내 원문 대신 검증된 브리지 실패 코드 또는 unknown만 반환한다. */
export function getPhotoPickerFailureType(
  error: unknown,
): Lowercase<PhotoPickerFailureCode> | 'unknown' {
  return error instanceof PhotoPickerError ? FAILURE_TYPES[error.code] : 'unknown';
}

function failureMessage(failure: Extract<PickPhotosResult, { status: 'ERROR' }>): string {
  switch (failure.code) {
    case 'PERMISSION_DENIED':
      return failure.canAskAgain
        ? '촬영하려면 카메라 접근을 허용해 주세요.'
        : '기기 설정에서 카메라 접근을 허용한 뒤 다시 시도해 주세요.';
    case 'BUSY':
      return '이전 사진 작업을 마친 뒤 다시 시도해 주세요.';
    case 'TOO_LARGE':
      return '변환한 사진이 10MiB를 넘어요. 다른 사진을 선택해 주세요.';
    case 'INVALID_IMAGE':
      return '사진을 읽을 수 없어요. 다른 사진을 선택해 주세요.';
    case 'INVALID_INPUT':
    case 'PROCESSING_FAILED':
    case 'UNSUPPORTED':
      break;
  }

  return '사진을 준비하지 못했어요. 다시 시도해 주세요.';
}

/** 구버전 앱의 단일 선택을 지원합니다. 취소·실패·unmount 이후 응답은 기존 사진을 바꾸지 않습니다. */
export function usePhotoPicker(onPrepared: (files: File[]) => Promise<void> | void) {
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);
  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: async (input: PickPhotosInput): Promise<string | null> => {
      let result: PickPhotosResult;

      if (!isPhotoPickerSupported() && input.maxFiles === 1) {
        const legacy = await pickAttendancePhoto({ source: input.source });
        result =
          legacy.status === 'SUCCESS'
            ? { status: 'SUCCESS', photos: [legacy.photo], failures: [] }
            : legacy;
      } else {
        result = await pickPhotos(input);
      }

      if (!mountedRef.current || result.status === 'CANCELLED') {
        return null;
      }

      if (result.status === 'ERROR') {
        throw new PhotoPickerError(result.code, failureMessage(result));
      }

      try {
        const files = result.photos.map((photo) => {
          const bytes = Uint8Array.from(atob(photo.base64), (char) => char.charCodeAt(0));

          return new File([bytes], photo.filename, { type: photo.contentType });
        });

        if (files.length) {
          await onPrepared(files);
        }
      } catch {
        // 원문 예외에 포함될 수 있는 사진 데이터·경로는 캐시에 남기지 않습니다.
        throw new PhotoPickerError(
          'PROCESSING_FAILED',
          '사진을 준비하지 못했어요. 다시 시도해 주세요.',
        );
      }
      const failure = result.failures[0];

      return failure
        ? `${result.failures.length}장의 사진을 추가하지 못했어요. ${failureMessage({ status: 'ERROR', code: failure })}`
        : null;
    },
  });

  return {
    isPending: mutation.isPending,
    error: mutation.error?.message ?? mutation.data ?? null,
    pick: mutation.mutate,
    reset: mutation.reset,
  };
}
