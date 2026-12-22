/** 공개 설정과 인증 세션을 확인하고 홈과 목록에서 이번 주 인증 현황을 공유합니다. */
import { useSuspenseQuery } from '@tanstack/react-query';
import { find7Options } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';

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
