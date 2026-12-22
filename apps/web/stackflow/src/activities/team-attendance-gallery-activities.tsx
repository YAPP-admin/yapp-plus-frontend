/** 모아보기 화면의 출시·인증 경계와 사진 전체보기 탐색을 연결합니다. */
import { useActivity, useActivityParams, useStepFlow } from '@stackflow/react';
import { PageShell } from '@/app/layouts/page-shell';
import { ActivityLink } from '@/app/navigation/activity-link';
import { BackButton } from '@/app/navigation/back-button';
import { useTeamAttendanceGalleryAccess } from '@/features/team-attendance';
import {
  TeamAttendanceGalleryPage,
  type TeamAttendanceFeedLinkProps,
} from '@/pages/team-attendance-gallery';
import { TeamAttendanceFeedPage } from '@/pages/team-attendance-feed';
import { NotFoundPage } from '@/pages/not-found';
import { ActivityScreen } from './activity-screen';

function parseId(value: string | undefined) {
  if (!value || !/^[1-9]\d*$/.test(value)) {
    return undefined;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : undefined;
}

function GalleryUnavailable() {
  return (
    <ActivityScreen title="페이지를 찾을 수 없어요">
      <PageShell>
        <NotFoundPage />
      </PageShell>
    </ActivityScreen>
  );
}

function FeedLink({ sessionId, photoId, children, ...props }: TeamAttendanceFeedLinkProps) {
  return (
    <ActivityLink
      {...props}
      activityName="TeamAttendanceFeed"
      activityParams={{
        sessionId: String(sessionId),
        ...(photoId && { photoId: String(photoId) }),
      }}
    >
      {children}
    </ActivityLink>
  );
}

/** 설정과 인증을 통과한 경우에만 목록 조회를 시작합니다. */
export function TeamAttendanceGalleryActivity() {
  const { canQuery } = useTeamAttendanceGalleryAccess();
  if (!canQuery) {
    return <GalleryUnavailable />;
  }
  return (
    <ActivityScreen title="팀 세션 인증" snackbarPosition="safeArea">
      <TeamAttendanceGalleryPage FeedLink={FeedLink} />
    </ActivityScreen>
  );
}

/** 세션 ID만으로 조회하며 선택 사진과 뷰어 이력을 별도 단계에 유지합니다. */
export function TeamAttendanceFeedActivity() {
  const { canQuery } = useTeamAttendanceGalleryAccess();
  const activity = useActivity();
  const params = useActivityParams<'TeamAttendanceFeed'>();
  const step = useStepFlow('TeamAttendanceFeed');
  const sessionId = parseId(params.sessionId);
  const imageId = parseId(params.imageId) ? params.imageId : undefined;
  if (!canQuery || sessionId === undefined) {
    return <GalleryUnavailable />;
  }
  const activityTarget = { targetActivityId: activity.id };
  return (
    <ActivityScreen
      title="팀 세션 인증 상세"
      scrollLocked={imageId !== undefined}
      preventSwipeBack={imageId !== undefined}
      snackbarPosition="safeArea"
    >
      <TeamAttendanceFeedPage
        key={sessionId}
        sessionId={sessionId}
        photoId={parseId(params.photoId)}
        backButton={
          <BackButton
            fallbackActivityName="TeamAttendanceGallery"
            fallbackActivityParams={{}}
            iconOnly
          />
        }
        navigation={{
          imageId: activity.isActive ? (imageId ?? null) : null,
          onSelect: (selected) => {
            const next = { ...params, imageId: selected };
            if (imageId) {
              step.replaceStep(next, activityTarget);
            } else {
              step.pushStep(next, activityTarget);
            }
          },
          onClose: () => {
            if (imageId) {
              step.popStep(activityTarget);
            }
          },
        }}
      />
    </ActivityScreen>
  );
}
