/** 개발 앱의 활동 탭에서 모임별 인증 기록과 페이지 조회를 연결합니다. */
import { Box, VStack } from '@seed-design/react';
import {
  skipToken,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
} from '@tanstack/react-query';
import { useFlow } from '@stackflow/react';
import { ApiError } from '@yapp-plus/api';
import {
  read2InfiniteOptions,
  readPostQueryKey,
  zErrorResponse,
  type GatheringActivityResponse,
} from '@yapp-plus/api/generated';
import { ActionButton, ResultSection, Text } from '@yapp-plus/ui';
import { Suspense, useRef } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { useNativeAuthSession } from '@/features/auth';
import {
  StudyActivity,
  StudyActivityLoading,
  toStudyActivity,
  useStudyCertDelete,
} from '@/pages/study-detail';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { useLoadMoreObserver } from '@/shared/lib/use-load-more-observer';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';

type Props = { gatheringId: string; onBack: () => void };

const PREVIEW_VALIDITY_MS = 5 * 60 * 1000;

/** 인증된 상세의 활동 탭이 처음 마운트될 때 조회하고, 오류 복구는 탭 안에서 처리합니다. */
export function StudyActivityQuery({ gatheringId, onBack }: Props) {
  return (
    <LocalErrorBoundary
      resetKeys={[gatheringId]}
      fallbackRender={renderActivityError.bind(null, onBack)}
    >
      <Suspense fallback={<StudyActivityLoading />}>
        <StudyActivityContent key={gatheringId} gatheringId={gatheringId} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function isActivityNotStarted(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 409) {
    return false;
  }
  const parsed = zErrorResponse.safeParse(error.body);

  return parsed.success && parsed.data.code === 'GATHERING_ACTIVITY_NOT_STARTED';
}

function renderActivityError(onBack: () => void, { error, resetErrorBoundary }: FallbackProps) {
  if (isActivityNotStarted(error)) {
    return (
      <Box p="x5">
        <ResultSection
          size="medium"
          title="아직 활동이 시작되지 않았어요."
          primaryActionProps={{
            type: 'button',
            children: '다시 확인',
            onClick: resetErrorBoundary,
          }}
        />
      </Box>
    );
  }
  const status = error instanceof ApiError ? error.status : undefined;

  if (status === 400 || status === 404) {
    return (
      <ErrorState
        variant="section"
        title="소모임을 찾을 수 없어요"
        retryLabel="모임 목록으로"
        onRetry={onBack}
      />
    );
  }

  return (
    <ErrorState
      variant="section"
      title={status === 403 ? '활동 기록을 볼 권한이 없어요' : '활동 기록을 불러오지 못했어요'}
      onRetry={resetErrorBoundary}
    />
  );
}

/** 목록과 상세가 같은 모임의 첫 페이지 권한과 페이지 커서를 공유합니다. */
export function studyActivityOptions(
  gatheringId: string,
  apiOptions: ReturnType<typeof useNativeAuthSession>['apiOptions'],
) {
  const generated = read2InfiniteOptions({ ...apiOptions, path: { gatheringId } });

  return {
    ...generated,
    meta: { hideDataOnForbidden: true },
    queryFn: generated.queryFn === skipToken ? undefined : generated.queryFn,
    initialPageParam: { path: { gatheringId } },
    getNextPageParam: (page: GatheringActivityResponse) => page.nextCursor ?? undefined,
  };
}

function StudyActivityContent({ gatheringId }: Pick<Props, 'gatheringId'>) {
  const flow = useFlow();
  const { apiOptions, session } = useNativeAuthSession();
  const client = useQueryClient();
  const { isReset } = useQueryErrorResetBoundary();
  const active = useScreenActiveContext();
  const deletion = useStudyCertDelete(gatheringId);
  const options = studyActivityOptions(gatheringId, apiOptions);
  const query = useSuspenseInfiniteQuery(options);
  const nextPreviewRefreshRef = useRef(0);
  useThrowQueryError(query);
  const { error } = query;

  if (
    !query.isFetching &&
    !isReset() &&
    error instanceof ApiError &&
    (isActivityNotStarted(error) ||
      error.status === 403 ||
      error.status === 404 ||
      (error.status === 400 && !query.isFetchNextPageError))
  ) {
    throw error;
  }

  function loadMore() {
    void query.fetchNextPage({ cancelRefetch: false });
  }
  function refreshPreviews() {
    // 한 번 갱신하면 모든 글의 서명 주소가 함께 바뀌므로 같은 유효기간의 실패를 묶습니다.
    const now = Date.now();

    if (!active || now < nextPreviewRefreshRef.current) {
      return;
    }
    nextPreviewRefreshRef.current = now + PREVIEW_VALIDITY_MS;
    void query.refetch({ cancelRefetch: false });
  }
  const loadMoreRef = useLoadMoreObserver(
    query.hasNextPage && !query.isFetching && !query.isFetchNextPageError,
    loadMore,
  );
  const activity = (
    <StudyActivity
      onPreviewError={refreshPreviews}
      onCreateCertification={
        active && !query.isRefetchError
          ? () => flow.push('StudyCertCompose', { gatheringId })
          : undefined
      }
      onEditPost={
        active ? (postId) => flow.push('StudyCertEdit', { gatheringId, postId }) : undefined
      }
      onDeletePost={active ? deletion.onDeletePost : undefined}
      deletingPostId={deletion.deletingPostId}
      studyId={gatheringId}
      onOpenPost={(postId) => {
        client.removeQueries({ queryKey: readPostQueryKey({ path: { gatheringId, postId } }) });
        flow.push('StudyCertDetail', { gatheringId, postId });
      }}
      {...toStudyActivity(
        gatheringId,
        query.data.pages,
        query.isRefetchError ? undefined : session?.userId,
      )}
      pagination={
        query.hasNextPage && (
          <VStack px="x5" py="x3" gap="x2" align="center">
            {query.isFetchNextPageError && (
              <Text as="p" role="alert" textStyle="t4Regular">
                활동 인증을 더 불러오지 못했어요.
              </Text>
            )}
            <ActionButton
              type="button"
              variant="neutralWeak"
              disabled={query.isFetching}
              loading={query.isFetchingNextPage}
              onClick={() => {
                if (
                  query.isFetchNextPageError &&
                  error instanceof ApiError &&
                  error.status === 400
                ) {
                  void client.resetQueries({ queryKey: options.queryKey });
                } else {
                  loadMore();
                }
              }}
            >
              {query.isFetchNextPageError ? '다시 시도' : '활동 인증 더 보기'}
            </ActionButton>
            <Box ref={loadMoreRef} aria-hidden="true" />
          </VStack>
        )
      }
    />
  );

  return (
    <>
      {deletion.recovery}
      {query.isRefetchError && (
        <ActionButton
          type="button"
          variant="neutralWeak"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          활동 기록 다시 불러오기
        </ActionButton>
      )}
      {activity}
    </>
  );
}
