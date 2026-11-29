/** 사진 RPC 입력·응답을 검증하고 한 번에 하나의 OS 사진 작업만 허용한다. */
import {
  pickAttendancePhotoInputSchema,
  pickPhotosInputSchema,
  pickPhotosResultSchema,
  type PickPhotosInput,
  type PickPhotosResult,
  type PickAttendancePhotoResult,
} from '@yapp-plus/app-bridge';

/** OS 선택·변환·정리를 하나의 작업으로 주입한다. 반환값은 RPC 경계에서 검증한다. */
export type PhotoRuntime = {
  prepare: (input: PickPhotosInput) => Promise<unknown>;
};

/** 앱에서 한 번 생성한다. 웹 timeout 이후에도 OS 작업이 끝날 때까지 잠금을 유지한다. */
export const createPhotoActions = (runtime: PhotoRuntime) => {
  let isPhotoOperationInProgress = false;
  /** 기존 출석 RPC도 이 함수를 거쳐 같은 잠금을 사용합니다. */
  async function pickPhotos(this: void, input: unknown): Promise<PickPhotosResult> {
    const parsed = pickPhotosInputSchema.safeParse(input);
    if (!parsed.success) {
      return { status: 'ERROR', code: 'INVALID_INPUT' };
    }
    // 사진 선택을 대기열에 쌓으면 이전 선택 직후 다시 열리므로 추가 호출은 즉시 거절한다.
    // 첫 await 전에 상태를 바꿔 같은 실행 구간의 추가 호출도 거절한다.
    if (isPhotoOperationInProgress) {
      return { status: 'ERROR', code: 'BUSY' };
    }
    isPhotoOperationInProgress = true;
    try {
      const result = pickPhotosResultSchema.parse(await runtime.prepare(parsed.data));
      if (
        result.status === 'SUCCESS' &&
        result.photos.length + result.failures.length > parsed.data.maxFiles
      ) {
        return { status: 'ERROR', code: 'PROCESSING_FAILED' };
      }
      return result;
    } catch {
      // OS 예외·잘못된 응답 모두 정규화한다. 원문 오류에는 사진 데이터나 경로가 포함될 수 있다.
      return { status: 'ERROR', code: 'PROCESSING_FAILED' };
    } finally {
      isPhotoOperationInProgress = false;
    }
  }
  return {
    pickPhotos,
    /** 구버전 웹의 단일 사진·파일명·오류 계약으로 변환합니다. */
    async pickAttendancePhoto(this: void, input: unknown): Promise<PickAttendancePhotoResult> {
      const parsed = pickAttendancePhotoInputSchema.safeParse(input);
      if (!parsed.success) {
        return { status: 'ERROR', code: 'INVALID_INPUT' };
      }
      const result = await pickPhotos({ source: parsed.data.source, maxFiles: 1 });
      if (result.status === 'SUCCESS') {
        const photo = result.photos[0];
        return photo
          ? { status: 'SUCCESS', photo: { ...photo, filename: 'team-attendance.jpg' } }
          : { status: 'ERROR', code: result.failures[0] ?? 'PROCESSING_FAILED' };
      }
      if (result.status === 'ERROR' && result.code === 'UNSUPPORTED') {
        return { status: 'ERROR', code: 'PROCESSING_FAILED' };
      }
      return result;
    },
  };
};
