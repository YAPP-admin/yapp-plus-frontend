/** 홈의 선택 세션과 회원 프로필로 이번 주 모아보기 배너 표시 여부를 확인합니다. */
import { Suspense, useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { find3Options, find9Options } from '@yapp-plus/api/generated';
import { Text } from '@yapp-plus/ui';
import { ActivityLink } from '@/app/navigation/activity-link';
import {
  currentWeekQueryOptions,
  useTeamAttendanceGalleryAccess,
} from '@/features/team-attendance';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { teamAttendanceBanner, diningBannerAction, diningBannerTitle } from './home-page.css';

/** 인증된 활성 홈에서만 조회하고 배너 실패가 다른 홈 콘텐츠에 영향을 주지 않도록 합니다. */
export function HomeTeamAttendanceBanner() {
  const active = useScreenActiveContext();
  const { canQuery } = useTeamAttendanceGalleryAccess();
  return active && canQuery ? (
    <LocalErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <ScheduledBanner />
      </Suspense>
    </LocalErrorBoundary>
  ) : null;
}

function ScheduledBanner() {
  const [openedAt] = useState(Date.now);
  const { apiOptions } = useTeamAttendanceGalleryAccess();
  const { data, dataUpdatedAt } = useSuspenseQuery(currentWeekQueryOptions(apiOptions));
  // 팀 세션이 토요일에 열리는 운영 일정을 전제로 홈의 선택 세션을 공유합니다.
  // 다음 주 이후의 예정 세션이나 지난주 캐시가 선택된 경우는 제외합니다.
  const { session, weekStartDate, weekEndDate } = data;
  const today = koreanDateString(Math.max(openedAt, dataUpdatedAt));
  const isTeamSessionThisWeek =
    session?.type === 'TEAM' && session.date >= weekStartDate && session.date <= weekEndDate;
  const isCurrentWeek = today >= weekStartDate && today <= weekEndDate;
  if (!isTeamSessionThisWeek || !isCurrentWeek) {
    return null;
  }
  return <MemberBanner />;
}

function MemberBanner() {
  const { apiOptions } = useTeamAttendanceGalleryAccess();
  const { data } = useSuspenseQuery(find3Options(apiOptions));
  if (
    (data.membershipStatus !== 'PLAYER' && data.membershipStatus !== 'STAFF') ||
    typeof data.generationId !== 'number' ||
    !Number.isSafeInteger(data.generationId) ||
    data.generationId <= 0
  ) {
    return null;
  }
  return <CurrentGenerationBanner generationId={data.generationId} />;
}

function CurrentGenerationBanner({ generationId }: { generationId: number }) {
  const { apiOptions } = useTeamAttendanceGalleryAccess();
  const { data } = useSuspenseQuery(find9Options(apiOptions));
  if (data.generationId !== generationId) {
    return null;
  }
  return (
    <ActivityLink
      activityName="TeamAttendanceGallery"
      activityParams={{}}
      className={teamAttendanceBanner}
    >
      <Text textStyle="t3Bold" className={diningBannerTitle}>
        이번 주 팀별 인증 모아보기
      </Text>
      <Text textStyle="t2Regular" className={diningBannerAction}>
        확인하기
      </Text>
    </ActivityLink>
  );
}
