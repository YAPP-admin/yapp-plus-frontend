/** 개발 앱의 인증 글 단건 조회와 활동 탭 복귀를 담당합니다. */
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { VStack } from '@seed-design/react';
import { useActivity, useActivityParams, useFlow } from '@stackflow/react';
import { useSuspenseInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  read2InfiniteQueryKey,
  readPostQueryKey,
  readInfiniteQueryKey,
} from '@yapp-plus/api/generated';
import { ActionButton, SnackbarProvider } from '@yapp-plus/ui';
import { isAuthenticationError, useNativeAuthSession } from '@/features/auth';
import { MoimPost, MoimPostReactions } from '@/features/moim-post';
import {
  StudyCertLoading,
  StudyCertHeader,
  toCertificationPost,
  useStudyCertDelete,
} from '@/pages/study-detail';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { useSnackbarMessage } from '@/shared/ui/use-snackbar-message';
import { ActivityScreen } from '../activities/activity-screen';
import { studyActivityOptions } from './study-activity-query';
import { StudyCertCommentSection } from './study-cert-comment-section';
import { useStudyCertPost } from './use-study-cert-post';
import { useStudyPhotoRecovery } from './use-study-photo-recovery';
import { useStudyPostLike } from './use-study-post-like';

/** 인증 전 사용자의 요청을 막고, 직접 진입 시에도 부모 화면을 복원합니다. */
export function StudyCertDetailActivity() {
  const { gatheringId, postId } = useActivityParams<'StudyCertDetail'>();
  const { phase } = useNativeAuthSession();
  const flow = useFlow();
  const { isRoot, isActive } = useActivity();
  const [removed, setRemoved] = useState(false);
  const deletion = useStudyCertDelete(gatheringId, () => {
    // 전환 애니메이션 중에는 제거한 상세 Query를 다시 구독하지 않습니다.
    setRemoved(true);

    if (isActive) {
      back();
    }
  });
  function back() {
    if (isRoot) {
      flow.replace('StudyDetail', { gatheringId, tab: 'activity' });
    } else {
      flow.pop();
    }
  }

  if (removed) {
    return <ActivityScreen title="활동 인증">{null}</ActivityScreen>;
  }

  return (
    <ActivityScreen title="활동 인증">
      {phase === 'SIGNED_IN' ? (
        <LocalErrorBoundary
          resetKeys={[gatheringId, postId]}
          fallbackRender={renderPostError.bind(null, gatheringId, back)}
        >
          <Suspense fallback={<StudyCertLoading onBack={back} />}>
            <PostWithSnackbar
              key={JSON.stringify([gatheringId, postId])}
              deletion={deletion}
              gatheringId={gatheringId}
              postId={postId}
              onBack={back}
            />
          </Suspense>
        </LocalErrorBoundary>
      ) : (
        <>
          <StudyCertHeader onBack={back} />
          <VStack p="x5">YAPP+ 앱에 로그인한 후 활동 인증을 확인할 수 있어요.</VStack>
        </>
      )}
    </ActivityScreen>
  );
}

type Props = { gatheringId: string; onBack: () => void };

function MissingPost({ gatheringId, onBack, deleted }: Props & { deleted?: boolean }) {
  const client = useQueryClient();

  // 삭제를 확인한 글의 활동 목록은 무효화하며 조회는 직접 갱신과 기본 재조회에 맡깁니다.
  useEffect(() => {
    if (deleted) {
      void client.invalidateQueries({
        queryKey: read2InfiniteQueryKey({ path: { gatheringId } }),
        refetchType: 'none',
      });
    }
  }, [client, deleted, gatheringId]);

  return (
    <ErrorState
      variant="page"
      title="인증 글을 찾을 수 없어요"
      description="활동 목록에서 다시 확인해 주세요."
      retryLabel="활동 목록으로"
      onRetry={onBack}
    />
  );
}

function renderPostError(
  gatheringId: string,
  onBack: () => void,
  { error, resetErrorBoundary }: FallbackProps,
) {
  const status = error instanceof ApiError ? error.status : undefined;

  if (status === 400 || status === 404) {
    return <MissingPost gatheringId={gatheringId} onBack={onBack} deleted={status === 404} />;
  }

  return (
    <>
      <StudyCertHeader onBack={onBack} />
      <ErrorState
        variant="page"
        title={status === 403 ? '활동 인증을 볼 권한이 없어요' : '활동 인증을 불러오지 못했어요'}
        description={status === 403 ? '가입 승인 상태를 확인해 주세요.' : undefined}
        onRetry={resetErrorBoundary}
      />
    </>
  );
}

function PostWithActivityPermission({
  gatheringId,
  render,
}: Pick<Props, 'gatheringId'> & { render: (canWrite: boolean) => ReactNode }) {
  const { apiOptions } = useNativeAuthSession();
  const activity = useSuspenseInfiniteQuery(studyActivityOptions(gatheringId, apiOptions));

  // 재조회 실패 시 남은 캐시만으로 수정·삭제 권한을 부여하지 않습니다.
  return render(!activity.isError && (activity.data.pages[0]?.canWrite ?? false));
}

function PostWithSnackbar(
  props: Props & { postId: string; deletion: ReturnType<typeof useStudyCertDelete> },
) {
  const [bottom, setBottom] = useState<number>();

  return (
    <SnackbarProvider regionStyle={{ ...SNACKBAR_REGION_STYLE, bottom }}>
      <PostContent {...props} onHeightChange={setBottom} />
    </SnackbarProvider>
  );
}

function renderPhotoFallback(photos: ReturnType<typeof useStudyPhotoRecovery>) {
  if (photos.isPending) {
    return <StudyCertLoading />;
  }

  if (photos.isError) {
    return <ErrorState variant="page" title="사진을 불러오지 못했어요" onRetry={photos.retry} />;
  }

  return null;
}

function PostContent({
  gatheringId,
  postId,
  onBack,
  deletion,
  onHeightChange,
}: Props & {
  postId: string;
  deletion: ReturnType<typeof useStudyCertDelete>;
  onHeightChange: (height: number) => void;
}) {
  const { session, apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const flow = useFlow();
  const query = useStudyCertPost(gatheringId, postId);
  const { data } = query;
  const photos = useStudyPhotoRecovery(query.refetch);
  const like = useStudyPostLike(gatheringId, postId, data.likedByMe);
  const notify = useSnackbarMessage();

  function toggleLike() {
    like.toggle((error) => {
      if (isAuthenticationError(error) || (error instanceof ApiError && error.status === 404)) {
        return;
      }
      const message =
        error instanceof ApiError && error.status === 409
          ? '현재 좋아요를 변경할 수 없는 소모임이에요.'
          : '좋아요 요청 중 문제가 발생했어요. 현재 상태를 확인해 주세요.';
      notify(message);
    });
  }

  if (String(data.id) !== postId) {
    return <MissingPost gatheringId={gatheringId} onBack={onBack} />;
  }
  const retryRead = like.needsConfirmation && query.isRefetchError;
  const post = (
    <MoimPost
      variant="detail"
      key={photos.version}
      post={toCertificationPost(gatheringId, data, session?.userId, false)}
      onPhotoError={photos.onPhotoError}
      onPhotoLoad={photos.onPhotoLoad}
      reactions={
        <>
          <MoimPostReactions
            postId={postId}
            liked={data.likedByMe}
            likeCount={data.likeCount}
            commentCount={data.commentCount}
            canLike={!like.pending && !retryRead}
            onToggleLike={toggleLike}
          />
          {retryRead && (
            <ActionButton
              type="button"
              size="small"
              variant="neutralWeak"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              좋아요 상태 다시 확인
            </ActionButton>
          )}
        </>
      }
    />
  );
  const renderHeader = (canWrite: boolean) => (
    <StudyCertHeader
      onEditPost={() => flow.push('StudyCertEdit', { gatheringId, postId })}
      onDeletePost={deletion.onDeletePost}
      deletingPostId={deletion.deletingPostId}
      post={toCertificationPost(gatheringId, data, session?.userId, !query.isError && canWrite)}
      onBack={onBack}
    />
  );

  const isAuthor = session?.userId === data.authorId;
  async function refreshPost() {
    const options = { ...apiOptions, path: { gatheringId, postId } };
    await Promise.all([
      client.invalidateQueries({ queryKey: readPostQueryKey(options), exact: true }),
      client.invalidateQueries({ queryKey: readInfiniteQueryKey(options), exact: true }),
      isAuthor &&
        client.invalidateQueries({
          queryKey: studyActivityOptions(gatheringId, apiOptions).queryKey,
          exact: true,
        }),
    ]);
  }

  const header = isAuthor ? (
    <LocalErrorBoundary
      resetKeys={[gatheringId, postId]}
      fallbackRender={() => renderHeader(false)}
    >
      <Suspense fallback={renderHeader(false)}>
        <PostWithActivityPermission gatheringId={gatheringId} render={renderHeader} />
      </Suspense>
    </LocalErrorBoundary>
  ) : (
    renderHeader(false)
  );
  const photoFallback = renderPhotoFallback(photos);

  return (
    <ScreenPullToRefresh
      header={photoFallback ? <StudyCertHeader onBack={onBack} /> : header}
      onRefresh={refreshPost}
      disabled={photoFallback !== null || deletion.deletingPostId !== undefined || like.pending}
    >
      <VStack minHeight="100%" gap="x0">
        {deletion.recovery}
        {photoFallback ?? post}
        <StudyCertCommentSection
          gatheringId={gatheringId}
          postId={postId}
          totalCount={data.commentCount}
          hidden={!!photoFallback}
          onHeightChange={onHeightChange}
        />
      </VStack>
    </ScreenPullToRefresh>
  );
}
