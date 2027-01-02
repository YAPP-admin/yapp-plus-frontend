/** 세션의 승인 사진을 서버 순서로 보여 주고 선택 사진과 전체보기 이력을 연결합니다. */
import { Suspense, useRef, type ReactNode } from 'react';
import { Box, HStack, Skeleton, VStack, VisuallyHidden } from '@seed-design/react';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { FallbackProps } from 'react-error-boundary';
import { ApiError } from '@yapp-plus/api';
import { read1Options } from '@yapp-plus/api/generated';
import { ResultSection } from '@yapp-plus/ui';
import { Image } from '@/app/navigation/image';
import { isAuthenticationError } from '@/features/auth';
import {
  useTeamAttendanceGalleryAccess,
  useTeamAttendancePhotoUrls,
} from '@/features/team-attendance';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { ErrorState } from '@/shared/ui/error-state';
import {
  ImageViewer,
  ImageViewerGroup,
  type ImageViewerNavigation,
} from '@/shared/ui/image-viewer';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import * as styles from './team-attendance-feed-page.css';

type Props = {
  sessionId: number;
  photoId?: number | undefined;
  navigation: ImageViewerNavigation;
  backButton: ReactNode;
};

const ERROR_TITLES: Readonly<Partial<Record<number, string>>> = {
  403: '팀 세션 인증을 볼 권한이 없어요',
  404: '팀 세션을 찾을 수 없어요',
};

/** 직접 진입과 목록에서 선택한 사진의 위치를 복원합니다. 뷰어 이력은 호출자가 소유합니다. */
export function TeamAttendanceFeedPage(props: Props) {
  const { apiOptions, canQuery } = useTeamAttendanceGalleryAccess();

  return (
    <VStack height="100%" minHeight="0" bg="bg.layerBasement">
      {canQuery ? (
        <LocalErrorBoundary
          key={props.sessionId}
          fallbackRender={(error) => renderFeedError(error, props.backButton)}
        >
          <Suspense
            fallback={
              <>
                <FeedHeader backButton={props.backButton} />
                <FeedSkeleton />
              </>
            }
          >
            <FeedContent {...props} apiOptions={apiOptions} />
          </Suspense>
        </LocalErrorBoundary>
      ) : (
        <FeedHeader backButton={props.backButton} />
      )}
    </VStack>
  );
}

function FeedSkeleton() {
  return (
    <VStack as="main" aria-busy="true" gap="x0_5">
      <VisuallyHidden asChild>
        <output>사진을 불러오는 중이에요.</output>
      </VisuallyHidden>
      {Array.from({ length: 2 }, (_, item) => (
        <VStack key={item} gap="x3" className={styles.card} aria-hidden="true">
          <HStack align="center" gap="x2_5">
            <Skeleton className={skeletonPlaceholder} width="36px" height="36px" radius="full" />
            <VStack gap="x1">
              <Skeleton className={skeletonPlaceholder} width="80px" height="lineHeight.t4" />
              <Skeleton className={skeletonPlaceholder} width="140px" height="lineHeight.t3" />
            </VStack>
          </HStack>
          <Skeleton className={`${skeletonPlaceholder} ${styles.skeletonPhoto}`} width="full" />
          <Skeleton className={skeletonPlaceholder} width="80px" height="lineHeight.t3" />
        </VStack>
      ))}
    </VStack>
  );
}

function FeedHeader({
  title = '팀 세션 인증',
  backButton,
}: {
  title?: string;
  backButton: ReactNode;
}) {
  return (
    <HStack as="header" align="center" justify="space-between" className={styles.header}>
      {backButton}
      <h1 className={styles.title}>{title}</h1>
      <span className={styles.spacer} />
    </HStack>
  );
}

function FeedError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const errorTitle =
    (error instanceof ApiError ? ERROR_TITLES[error.status] : undefined) ??
    '사진을 불러오지 못했어요';

  return <ErrorState variant="page" title={errorTitle} onRetry={onRetry} />;
}

function renderFeedError({ error, resetErrorBoundary }: FallbackProps, backButton: ReactNode) {
  return (
    <>
      <FeedHeader backButton={backButton} />
      <FeedError error={error} onRetry={resetErrorBoundary} />
    </>
  );
}

function FeedContent({
  sessionId,
  photoId,
  navigation,
  backButton,
  apiOptions,
}: Props & { apiOptions: ReturnType<typeof useTeamAttendanceGalleryAccess>['apiOptions'] }) {
  const query = useSuspenseQuery(read1Options({ ...apiOptions, path: { sessionId } }));

  // 캐시가 있는 재조회가 실패하면 사진을 지우고 열린 뷰어의 이력을 닫습니다.
  const photos = query.error ? [] : query.data.items;
  const { getImageUrl, onImageError, onImageLoad, retryImages, imageRefreshFailed } =
    useTeamAttendancePhotoUrls(photos, query.refetch);
  const scrolledRef = useRef(false);
  const visiblePhotos = photos.flatMap((photo) => {
    const src = getImageUrl(photo);

    return src ? [{ photo, src }] : [];
  });
  const items = visiblePhotos.map(({ photo, src }) => ({
    id: String(photo.photoId),
    src,
    alt: `${photo.teamName} 인증 사진`,
    onError: () => onImageError(photo),
  }));
  function scrollToSelectedPhoto(card: HTMLElement | null) {
    if (!card || scrolledRef.current) {
      return;
    }
    scrolledRef.current = true;
    card.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  if (query.error instanceof Error && isAuthenticationError(query.error)) {
    throw query.error;
  }

  const isEmpty = !query.error && items.length === 0 && !imageRefreshFailed;

  return (
    <ScreenPullToRefresh
      disabled={navigation.imageId !== null}
      onRefresh={async () => {
        await query.refetch();
      }}
      header={
        <FeedHeader
          title={query.error ? '팀 세션 인증' : query.data.sessionTitle}
          backButton={backButton}
        />
      }
    >
      <ImageViewerGroup>
        <VStack
          as="main"
          gap="x0_5"
          grow={isEmpty ? 1 : 0}
          data-analytics-private
          data-sentry-block
        >
          {query.error ? (
            <FeedError error={query.error} onRetry={() => void query.refetch()} />
          ) : (
            <>
              {/* ResultSection의 제목 아래 여백만큼 그림 위에도 여백을 둬 본문 중앙에 맞춥니다. */}
              {isEmpty && (
                <ResultSection
                  size="medium"
                  asset={
                    <Box asChild mt="x8" mb="x5">
                      <Image src="/images/notices/graphic-none.svg" alt="" width={90} height={74} />
                    </Box>
                  }
                  title="표시할 수 있는 사진이 없어요."
                />
              )}
              {imageRefreshFailed && (
                <div className={styles.message} role="alert">
                  사진을 불러오지 못했어요.{' '}
                  <button type="button" onClick={() => void retryImages()}>
                    다시 시도
                  </button>
                </div>
              )}
              {visiblePhotos.map(({ photo, src }, index) => (
                <VStack
                  asChild
                  key={photo.photoId}
                  gap="x3"
                  className={styles.card}
                  data-analytics-private
                  data-sentry-block
                >
                  <article ref={photo.photoId === photoId ? scrollToSelectedPhoto : undefined}>
                    <HStack align="center" gap="x2_5">
                      <img
                        className={styles.avatar}
                        src={getPositionProfileImage(photo.uploader?.position)}
                        alt=""
                      />
                      <div>
                        <h2 className={styles.team}>{photo.teamName}</h2>
                        <p className={styles.meta}>
                          {photo.uploader === null
                            ? '탈퇴한 회원'
                            : (photo.uploader.name ?? '이름 없음')}{' '}
                          · {photo.uploadedTime}
                        </p>
                      </div>
                    </HStack>
                    <button
                      type="button"
                      className={styles.photoButton}
                      aria-label={`${photo.teamName} 인증 사진 전체보기`}
                      onClick={() => navigation.onSelect(String(photo.photoId))}
                    >
                      <img
                        className={styles.photo}
                        src={src}
                        alt=""
                        loading={index === 0 ? 'eager' : 'lazy'}
                        referrerPolicy="no-referrer"
                        onError={() => onImageError(photo)}
                        onLoad={() => onImageLoad(photo)}
                      />
                    </button>
                    <p className={styles.count}>
                      참석 {photo.attendedCount} / {photo.teamMemberCount}명
                    </p>
                  </article>
                </VStack>
              ))}
            </>
          )}
        </VStack>
        <ImageViewer items={items} navigation={navigation} privateContent />
      </ImageViewerGroup>
    </ScreenPullToRefresh>
  );
}
