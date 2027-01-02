/** 이번 주 인증 현황과 기수별 승인 사진을 표시합니다. */
import { Suspense, type ComponentType, type ReactNode } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { Grid, HStack, PullToRefresh, Skeleton, VStack, VisuallyHidden } from '@seed-design/react';
import {
  useQuery,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  find7QueryKey,
  find8Options,
  find8QueryKey,
  find9Options,
  type Find9Response,
} from '@yapp-plus/api/generated';
import { BackButton } from '@/app/navigation/back-button';
import {
  currentWeekQueryOptions,
  useCurrentWeekTeamPhotoProgress,
  useCurrentWeekTeamPhotoSession,
  useTeamAttendanceGalleryAccess,
  useTeamAttendancePhotoUrls,
  isMissingTeamPhotoProgress,
} from '@/features/team-attendance';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { isAuthenticationError } from '@/features/auth';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import * as styles from './team-attendance-gallery-page.css';

export type TeamAttendanceFeedLinkProps = {
  sessionId: number;
  photoId?: number;
  className: string;
  children: ReactNode;
  'aria-label'?: string;
};

type Props = { FeedLink: ComponentType<TeamAttendanceFeedLinkProps> };

/** 이번 주 현황과 승인된 사진 아카이브를 별도 조회합니다. */
export function TeamAttendanceGalleryPage({ FeedLink }: Props) {
  const { apiOptions, canQuery } = useTeamAttendanceGalleryAccess();
  const client = useQueryClient();
  const generation = useQuery({ ...find9Options(apiOptions), enabled: canQuery });

  async function refreshArchive() {
    const result = await generation.refetch();
    const generationId = result.data?.generationId;

    if (
      result.isSuccess &&
      generationId &&
      Number.isSafeInteger(generationId) &&
      generationId > 0
    ) {
      await client.invalidateQueries({
        queryKey: find8QueryKey({ ...apiOptions, path: { generationId } }),
        exact: true,
      });
    }
  }

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({
        queryKey: currentWeekQueryOptions(apiOptions).queryKey,
        exact: true,
      }),
      client.invalidateQueries({ queryKey: find7QueryKey(apiOptions), exact: true }),
      refreshArchive(),
    ]);
  }

  return (
    <ScreenPullToRefresh
      onRefresh={refresh}
      disabled={!canQuery}
      header={
        <HStack as="header" align="center" justify="space-between" className={styles.header}>
          <BackButton
            fallbackActivityName="Tabs"
            fallbackActivityParams={{ initialTab: 'home' }}
            iconOnly
          />
          <h1 className={styles.heading} data-analytics-public>
            팀 세션 인증
          </h1>
          <span className={styles.headerSpacer} />
        </HStack>
      }
    >
      <VStack minHeight="100%" bg="bg.layerBasement">
        <VStack as="main" gap="x2" pb="x4" data-analytics-private data-sentry-block>
          {canQuery ? (
            <LocalErrorBoundary fallbackRender={renderAccessError}>
              <LocalErrorBoundary fallbackRender={renderProgressError}>
                <Suspense fallback={null}>
                  <ProgressGate />
                </Suspense>
              </LocalErrorBoundary>
              <LocalErrorBoundary fallbackRender={renderArchiveError}>
                <Suspense fallback={<GallerySkeleton />}>
                  <Gallery FeedLink={FeedLink} generation={generation} />
                </Suspense>
              </LocalErrorBoundary>
            </LocalErrorBoundary>
          ) : (
            <p className={styles.message}>팀 세션 인증을 확인할 수 없어요.</p>
          )}
        </VStack>
      </VStack>
    </ScreenPullToRefresh>
  );
}

function GallerySkeleton() {
  return (
    <VStack as="section" gap="x2" className={styles.session} aria-busy="true">
      <VisuallyHidden asChild>
        <output>목록을 불러오는 중이에요.</output>
      </VisuallyHidden>
      <Skeleton className={skeletonPlaceholder} width="140px" height="lineHeight.t5" />
      <Grid columns={3} gap="x0_5" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className={`${skeletonPlaceholder} ${styles.photo}`} width="full" />
        ))}
      </Grid>
    </VStack>
  );
}

/** 사진 열람이 거부되면 성공 캐시가 남아 있어도 모아보기 경계로 전달합니다. */
function useThrowGalleryAccessError({
  error,
  isFetching,
}: {
  error: unknown;
  isFetching: boolean;
}) {
  const { isReset } = useQueryErrorResetBoundary();

  if (
    !isFetching &&
    !isReset() &&
    (isAuthenticationError(error) || (error instanceof ApiError && error.status === 403))
  ) {
    throw error;
  }
}

function Gallery({
  FeedLink,
  generation,
}: Props & { generation: UseQueryResult<Find9Response, unknown> }) {
  useThrowGalleryAccessError(generation);

  if (generation.isPending) {
    return <GallerySkeleton />;
  }
  const generationId = generation.data?.generationId;

  if (generation.error instanceof ApiError && [401, 403].includes(generation.error.status)) {
    return null;
  }

  if (
    generation.error ||
    !generationId ||
    !Number.isSafeInteger(generationId) ||
    generationId <= 0
  ) {
    return (
      <div className={styles.message} role="alert">
        목록을 불러오지 못했어요.{' '}
        <button type="button" onClick={() => void generation.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }

  return <Archive generationId={generationId} FeedLink={FeedLink} />;
}

function Archive({ generationId, FeedLink }: Props & { generationId: number }) {
  const { apiOptions } = useTeamAttendanceGalleryAccess();
  const gallery = useSuspenseQuery(find8Options({ ...apiOptions, path: { generationId } }));
  useThrowGalleryAccessError(gallery);
  const accessDenied =
    gallery.error instanceof ApiError && [401, 403].includes(gallery.error.status);
  const photos = gallery.error ? [] : gallery.data.sessions.flatMap((session) => session.photos);
  const { getImageUrl, onImageError, onImageLoad, retryImages, imageRefreshFailed } =
    useTeamAttendancePhotoUrls(photos, gallery.refetch);

  const firstVisiblePhotoId = photos.find((photo) => getImageUrl(photo))?.photoId;

  // 재조회 중 권한 오류가 남아 있으면 이전 사진을 그리지 않습니다.
  if (accessDenied) {
    return null;
  }

  if (gallery.error) {
    return (
      <div className={styles.message} role="alert">
        목록을 불러오지 못했어요.{' '}
        <button type="button" onClick={() => void gallery.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <>
      {imageRefreshFailed && (
        <div className={styles.message} role="alert">
          사진을 불러오지 못했어요.{' '}
          <button type="button" onClick={() => void retryImages()}>
            다시 시도
          </button>
        </div>
      )}
      {gallery.data.sessions.length === 0 && (
        <p className={styles.message}>아직 팀 세션이 없어요.</p>
      )}
      {gallery.data.sessions.map((session) => (
        <section key={session.sessionId} className={styles.session}>
          <h2>
            <FeedLink className={styles.sessionTitle} sessionId={session.sessionId}>
              {session.title}
              <img src="/images/settlement/chevron-right.svg" width={18} height={18} alt="" />
            </FeedLink>
          </h2>
          <Grid columns={3} gap="x0_5">
            {session.photos.map((photo) => {
              const url = getImageUrl(photo);

              return url ? (
                <FeedLink
                  key={photo.photoId}
                  className={styles.photo}
                  sessionId={session.sessionId}
                  photoId={photo.photoId}
                  aria-label={`${photo.teamName} 인증 사진 보기`}
                >
                  <img
                    src={url}
                    alt=""
                    loading={photo.photoId === firstVisiblePhotoId ? 'eager' : 'lazy'}
                    referrerPolicy="no-referrer"
                    onError={() => onImageError(photo)}
                    onLoad={() => onImageLoad(photo)}
                  />
                  <span>{photo.teamName}</span>
                </FeedLink>
              ) : null;
            })}
          </Grid>
        </section>
      ))}
    </>
  );
}

function renderArchiveError({ error, resetErrorBoundary }: FallbackProps) {
  if (error instanceof ApiError && [401, 403].includes(error.status)) {
    throw error;
  }

  return (
    <div className={styles.message} role="alert">
      목록을 불러오지 못했어요.{' '}
      <button type="button" onClick={resetErrorBoundary}>
        다시 시도
      </button>
    </div>
  );
}

function renderAccessError({ error, resetErrorBoundary }: FallbackProps) {
  return <AccessError error={error} onReset={resetErrorBoundary} />;
}

function AccessError({ error, onReset }: { error: unknown; onReset: () => void }) {
  const client = useQueryClient();
  const message =
    error instanceof ApiError && error.status === 403
      ? '팀 세션 인증을 볼 권한이 없어요.'
      : '인증 현황을 불러오지 못했어요.';
  async function retryAccess() {
    await client.resetQueries({ predicate: (query) => query.state.error === error });
    onReset();
  }

  return (
    <div className={styles.message} role="alert">
      {message}{' '}
      <button type="button" onClick={() => void retryAccess()}>
        다시 시도
      </button>
    </div>
  );
}

function renderProgressError({ error, resetErrorBoundary }: FallbackProps) {
  if (error instanceof ApiError && [401, 403].includes(error.status)) {
    throw error;
  }

  return (
    <div className={styles.message} role="alert">
      이번 주 현황을 불러오지 못했어요.{' '}
      <button type="button" onClick={resetErrorBoundary}>
        다시 시도
      </button>
    </div>
  );
}

function renderPhotoProgressError(props: FallbackProps) {
  return isMissingTeamPhotoProgress(props.error) ? null : renderProgressError(props);
}

function ProgressGate() {
  const week = useCurrentWeekTeamPhotoSession();

  if (week.error instanceof ApiError && [401, 403].includes(week.error.status)) {
    throw week.error;
  }

  if (week.error) {
    return (
      <div className={styles.message} role="alert">
        이번 주 세션을 불러오지 못했어요.{' '}
        <button type="button" onClick={() => void week.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }

  if (week.sessionId === undefined) {
    return null;
  }

  return (
    <LocalErrorBoundary
      fallbackRender={renderPhotoProgressError}
      shouldReport={(error) => !isMissingTeamPhotoProgress(error)}
    >
      <Suspense fallback={null}>
        <Progress sessionId={week.sessionId} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function Progress({ sessionId }: { sessionId: number }) {
  const progress = useCurrentWeekTeamPhotoProgress();

  if (isMissingTeamPhotoProgress(progress.error)) {
    return null;
  }

  if (progress.error instanceof ApiError && [401, 403].includes(progress.error.status)) {
    throw progress.error;
  }

  if (progress.error) {
    return (
      <div className={styles.message} role="alert">
        이번 주 현황을 불러오지 못했어요.{' '}
        <button type="button" onClick={() => void progress.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }
  const data = progress.data;

  if (!data || data.sessionId !== sessionId) {
    return null;
  }

  return (
    <section className={styles.progressSection} aria-label="이번 주 인증 현황">
      <HStack align="center" justify="space-between" gap="x2" className={styles.progressHeader}>
        <h2>{data.sessionName} 인증 현황</h2>
        <span>
          {data.approvedTeamCount} / {data.totalTeamCount}팀 완료
        </span>
      </HStack>
      <progress
        className={styles.progress}
        max={data.totalTeamCount || 1}
        value={data.approvedTeamCount}
        aria-label="팀 인증 진행률"
      />
      <HStack as="ul" gap="x4" className={styles.teams} {...PullToRefresh.preventPull}>
        {data.teams.map((team) => (
          <VStack as="li" key={team.teamId} align="center" gap="x1_5" className={styles.team}>
            <span className={styles.avatarWrap}>
              <img
                className={styles.avatar}
                src={
                  team.approved
                    ? getPositionProfileImage(team.uploaderPosition)
                    : '/images/team-attendance/avatar-blank.png'
                }
                alt=""
              />
              {team.approved && (
                <span className={styles.check} aria-hidden="true">
                  ✓
                </span>
              )}
            </span>
            <span>{team.teamName}</span>
            <span className={styles.srOnly}>{team.approved ? ' 완료' : ' 미완료'}</span>
          </VStack>
        ))}
      </HStack>
    </section>
  );
}
