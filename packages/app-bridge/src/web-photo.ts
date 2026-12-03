/** 사진 RPC의 웹 경계다. 응답을 검증하고 사진 바이트를 캐시하거나 기록하지 않는다. */
import type { AppBridgeState } from './index';
import {
  pickAttendancePhotoInputSchema,
  pickAttendancePhotoResultSchema,
  pickPhotosInputSchema,
  pickPhotosResultSchema,
  type PickPhotosInput,
  type PickPhotosResult,
  type PickAttendancePhotoInput,
  type PickAttendancePhotoResult,
} from './photo';

/** 브리지는 호출 시 연결한다. 일반 브라우저의 사진 입력은 화면이 별도로 담당한다. */
export const createWebPhotoActions = (
  getBridge: () => Pick<AppBridgeState, 'pickAttendancePhoto' | 'pickPhotos'> & {
    isNativeMethodAvailable: (method: 'pickPhotos') => boolean;
  },
) => {
  /** 호출 시 지원 여부를 다시 확인합니다. 구버전 앱·브라우저에서는 사진 RPC를 보내지 않습니다. */
  const isPhotoPickerSupported = (): boolean => {
    if (typeof window === 'undefined' || !('ReactNativeWebView' in window)) {
      return false;
    }
    return getBridge().isNativeMethodAvailable('pickPhotos');
  };
  return {
    isPhotoPickerSupported,
    /** 정상 사진은 선택 순서대로 반환하고 개별 실패도 보존합니다. 미지원 시 파일 입력은 호출 화면이 제공합니다. */
    async pickPhotos(this: void, input: PickPhotosInput): Promise<PickPhotosResult> {
      const parsed = pickPhotosInputSchema.safeParse(input);
      if (!parsed.success) {
        return { status: 'ERROR', code: 'INVALID_INPUT' };
      }
      try {
        if (!isPhotoPickerSupported()) {
          return { status: 'ERROR', code: 'UNSUPPORTED' };
        }
        const result = pickPhotosResultSchema.parse(await getBridge().pickPhotos(parsed.data));
        if (
          result.status === 'SUCCESS' &&
          result.photos.length + result.failures.length > parsed.data.maxFiles
        ) {
          return { status: 'ERROR', code: 'PROCESSING_FAILED' };
        }
        return result;
      } catch {
        return { status: 'ERROR', code: 'PROCESSING_FAILED' };
      }
    },
    /** 화면 이탈 후 응답을 무시하고 취소 시 기존 선택을 유지하는 책임은 호출자에게 있다. */
    async pickAttendancePhoto(
      this: void,
      input: PickAttendancePhotoInput,
    ): Promise<PickAttendancePhotoResult> {
      const parsed = pickAttendancePhotoInputSchema.safeParse(input);
      if (!parsed.success) {
        return { status: 'ERROR', code: 'INVALID_INPUT' };
      }
      const failure = { status: 'ERROR', code: 'PROCESSING_FAILED' } as const;
      if (typeof window === 'undefined' || !('ReactNativeWebView' in window)) {
        return failure;
      }
      try {
        const result = pickAttendancePhotoResultSchema.safeParse(
          await getBridge().pickAttendancePhoto(parsed.data),
        );
        return result.success ? result.data : failure;
      } catch {
        return failure;
      }
    },
  };
};
