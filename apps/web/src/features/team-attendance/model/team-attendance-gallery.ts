/** 공개 설정과 인증 세션을 확인하고 홈과 목록에서 이번 주 인증 현황을 공유합니다. */
import { useSuspenseQuery } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { find7Options, find7QueryKey } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';

/** 이번 주에 대상 세션이 없는 서버 응답만 정상 부재로 취급합니다. */
export function isMissingTeamPhotoProgress(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status === 404 &&
    typeof error.body === 'object' &&
    error.body !== null &&
    'code' in error.body &&
    error.body.code === 'TEAM_PHOTO_NOT_FOUND'
  );
}

/** 같은 오류 코드라도 다른 API의 오류 보고에는 영향을 주지 않습니다. */
export function isMissingTeamPhotoProgressQuery(error: unknown, queryKey: readonly unknown[]) {
  const key = queryKey[0];
  return (
    isMissingTeamPhotoProgress(error) &&
    typeof key === 'object' &&
    key !== null &&
    Reflect.get(key, '_id') === Reflect.get(find7QueryKey()[0], '_id')
  );
}

/** 운영 공지 이후 설정을 활성화하며 정적 화면에서는 조회나 공개 안내를 사용하지 않습니다. */
export function isTeamAttendanceGalleryEnabled() {
  return (
    import.meta.env.VITE_TEAM_ATTENDANCE_GALLERY === 'true' &&
    import.meta.env.VITE_STATIC_CONTENT !== 'true'
  );
}

/** 본인 출석 권한과 독립적으로 인증 세션을 확인합니다. 세션의 열람 권한은 서버가 검증합니다. */
export function useTeamAttendanceGalleryAccess() {
  const { phase, apiOptions } = useNativeAuthSession();
  return {
    apiOptions,
    canQuery:
      isTeamAttendanceGalleryEnabled() &&
      (phase === 'SIGNED_IN' ||
        (phase === 'BROWSER' &&
          import.meta.env.DEV &&
          import.meta.env.VITE_API_MOCKING === 'true')),
  };
}

/** 인증과 화면 활성 상태를 확인한 컴포넌트에서만 호출합니다. */
export function useCurrentWeekTeamPhotoProgress() {
  const { apiOptions } = useTeamAttendanceGalleryAccess();
  return useSuspenseQuery(find7Options(apiOptions));
}
