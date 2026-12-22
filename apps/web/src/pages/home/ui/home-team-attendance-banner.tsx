/** 이번 주 팀 세션이 있을 때 모아보기 진입을 홈의 다른 조회와 독립해 표시합니다. */
import { Suspense } from 'react';
import { Text } from '@yapp-plus/ui';
import { ActivityLink } from '@/app/navigation/activity-link';
import { isAuthenticationError } from '@/features/auth';
import {
  useCurrentWeekTeamPhotoProgress,
  useCurrentWeekTeamPhotoSession,
  useTeamAttendanceGalleryAccess,
  isMissingTeamPhotoProgress,
} from '@/features/team-attendance';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { diningBanner, diningBannerAction, diningBannerTitle } from './home-page.css';

export function HomeTeamAttendanceBanner() {
  const active = useScreenActiveContext();
  const { canQuery } = useTeamAttendanceGalleryAccess();
  return active && canQuery ? (
    <LocalErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <EligibleBanner />
      </Suspense>
    </LocalErrorBoundary>
  ) : null;
}

function EligibleBanner() {
  const { sessionId, error } = useCurrentWeekTeamPhotoSession();
  if (error instanceof Error && isAuthenticationError(error)) {
    throw error;
  }
  if (error || sessionId === undefined) {
    return null;
  }
  return (
    <LocalErrorBoundary
      fallback={null}
      shouldReport={(queryError) => !isMissingTeamPhotoProgress(queryError)}
    >
      <Suspense fallback={null}>
        <Banner sessionId={sessionId} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function Banner({ sessionId }: { sessionId: number }) {
  const query = useCurrentWeekTeamPhotoProgress();
  if (query.error instanceof Error && isAuthenticationError(query.error)) {
    throw query.error;
  }
  if (query.error || !query.data || query.data.sessionId !== sessionId) {
    return null;
  }

  return (
    <ActivityLink activityName="TeamAttendanceGallery" activityParams={{}} className={diningBanner}>
      <Text textStyle="t3Bold" className={diningBannerTitle}>
        이번 주 팀별 인증 모아보기
      </Text>
      <Text textStyle="t2Regular" className={diningBannerAction}>
        확인하기
      </Text>
    </ActivityLink>
  );
}
