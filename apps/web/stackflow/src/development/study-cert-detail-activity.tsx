/** 개발 앱의 인증 글 단건 조회와 활동 탭 복귀를 담당합니다. */
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { VStack } from '@seed-design/react';
import { useActivity, useActivityParams, useFlow } from '@stackflow/react';
import {
  useMutation,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
  useQueryClient,
  useQueryErrorResetBoundary,
} from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { read1InfiniteQueryKey, readPostOptions } from '@yapp-plus/api/generated';
import { ActionButton, Snackbar, SnackbarProvider, useSnackbarAdapter } from '@yapp-plus/ui';
import { isAuthenticationError, useNativeAuthSession } from '@/features/auth';
import { MoimPostReactions } from '@/features/moim-post';
import {
  StudyCertLoading,
  StudyCertDetail,
  StudyCertHeader,
  toCertificationPost,
  useStudyCertDelete,
} from '@/pages/study-detail';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { studyActivityOptions } from './study-activity-query';
import { StudyCertComments } from './study-cert-comments';
import { ActivityScreen } from '../activities/activity-screen';
import { useStudyPostLike } from './use-study-post-like';
import { StudyCertCommentInput } from './study-cert-comment-input';
import { useStudyCommentSubmission } from './use-study-comment-submission';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';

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
  // 브라우저 뒤로가기로 복귀해도 활동 탭에서 삭제된 글과 주차 요약을 다시 확인합니다.
  useEffect(() => {
    if (deleted) {
      void client.invalidateQueries({
        queryKey: read1InfiniteQueryKey({ path: { gatheringId } }),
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
  // 재조회 실패 시 남은 캐시만으로 삭제 권한을 부여하지 않습니다.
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
  const { apiOptions, session } = useNativeAuthSession();
  const commentSubmission = useStudyCommentSubmission(gatheringId, postId);
  const snackbar = useSnackbarAdapter();
  function toggleLike() {
    like.toggle((error) => {
      if (isAuthenticationError(error) || (error instanceof ApiError && error.status === 404)) {
        return;
      }
      const message =
        error instanceof ApiError && error.status === 409
          ? '현재 좋아요를 변경할 수 없는 소모임이에요.'
          : '좋아요 요청 중 문제가 발생했어요. 현재 상태를 확인해 주세요.';
      snackbar.dismiss();
      snackbar.create({
        render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
      });
    });
  }
  const attempted = useRef(false);
  const failedPhotos = useRef(new Set<number>());
  const [hasRepeatedPhotoFailure, setHasRepeatedPhotoFailure] = useState(false);
  const [version, setVersion] = useState(0);
  const { isReset } = useQueryErrorResetBoundary();
  const query = useSuspenseQuery({
    ...readPostOptions({ ...apiOptions, path: { gatheringId, postId } }),
    // 재진입 시 권한과 읽기 주소를 다시 확인합니다.
    gcTime: 0,
    refetchOnMount: true,
  });
  const photoRefresh = useMutation({
    mutationFn: () => query.refetch({ cancelRefetch: false, throwOnError: true }),
    onSuccess: () => setVersion((value) => value + 1),
  });
  useRefetchOnScreenReturn(query, 'always');
  const like = useStudyPostLike(gatheringId, postId, query.data?.likedByMe ?? false);
  useThrowQueryError(query);
  const { data, error } = query;
  if (
    !isReset() &&
    !query.isFetching &&
    error instanceof ApiError &&
    [400, 404].includes(error.status)
  ) {
    throw error;
  }
  function refreshPhotos() {
    if (photoRefresh.isPending) {
      return;
    }
    if (attempted.current) {
      setHasRepeatedPhotoFailure(true);
      return;
    }
    attempted.current = true;
    photoRefresh.mutate();
  }
  if (photoRefresh.isPending) {
    return <StudyCertLoading onBack={onBack} />;
  }
  if (photoRefresh.isError || hasRepeatedPhotoFailure) {
    return (
      <>
        <StudyCertHeader onBack={onBack} />
        <ErrorState
          variant="page"
          title="사진을 불러오지 못했어요"
          onRetry={() => {
            attempted.current = false;
            setHasRepeatedPhotoFailure(false);
            refreshPhotos();
          }}
        />
      </>
    );
  }
  if (String(data.id) !== postId) {
    return <MissingPost gatheringId={gatheringId} onBack={onBack} />;
  }
  const retryRead = like.needsConfirmation && query.isRefetchError;
  const renderDetail = (canWrite: boolean) => (
    <StudyCertDetail
      onDeletePost={deletion.onDeletePost}
      deletingPostId={deletion.deletingPostId}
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
      key={version}
      post={toCertificationPost(gatheringId, data, session?.userId, !query.isError && canWrite)}
      onBack={onBack}
      onPhotoError={(index) => {
        failedPhotos.current.add(index);
        refreshPhotos();
      }}
      onPhotoLoad={(index) => {
        if (failedPhotos.current.delete(index) && failedPhotos.current.size === 0) {
          attempted.current = false;
        }
      }}
    />
  );
  return (
    <>
      {deletion.recovery}
      {session?.userId === data.authorId ? (
        <LocalErrorBoundary
          resetKeys={[gatheringId, postId]}
          fallbackRender={() => renderDetail(false)}
        >
          <Suspense fallback={renderDetail(false)}>
            <PostWithActivityPermission gatheringId={gatheringId} render={renderDetail} />
          </Suspense>
        </LocalErrorBoundary>
      ) : (
        renderDetail(false)
      )}
      <StudyCertComments
        gatheringId={gatheringId}
        postId={postId}
        totalCount={data.commentCount}
        highlightedCommentId={commentSubmission.highlightedCommentId}
      />
      <StudyCertCommentInput
        postId={postId}
        draft={commentSubmission.draft}
        onDraftChange={commentSubmission.setDraft}
        closed={commentSubmission.closed}
        submitting={commentSubmission.submitting}
        onSubmit={commentSubmission.submitComment}
        onHeightChange={onHeightChange}
      />
    </>
  );
}
