/** 개발 앱 인증 상세에서 글별 댓글 조회와 추가 페이지 복구를 담당합니다. */
import { Box, VStack } from '@seed-design/react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { readInfiniteOptions } from '@yapp-plus/api/generated';
import { ActionButton, Text } from '@yapp-plus/ui';
import type { FallbackProps } from 'react-error-boundary';
import { useNativeAuthSession } from '@/features/auth';
import { MoimPostComments } from '@/features/moim-post';
import { toCertificationComments } from '@/pages/study-detail';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';
import { useLoadMoreObserver } from '@/shared/lib/use-load-more-observer';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';

type Props = {
  gatheringId: string;
  postId: string;
  totalCount: number;
  highlightedCommentId?: string;
};

/** 열람이 확인된 글에만 연결하며 삭제된 글의 복귀 안내는 상위 상세에 맡깁니다. */
export function StudyCertComments(props: Props) {
  return (
    <LocalErrorBoundary
      resetKeys={[props.gatheringId, props.postId]}
      fallbackRender={renderCommentsError}
    >
      <CommentList {...props} />
    </LocalErrorBoundary>
  );
}

function renderCommentsError({ error, resetErrorBoundary }: FallbackProps) {
  if (error instanceof ApiError && error.status === 404) {
    throw error;
  }
  return (
    <ErrorState
      variant="section"
      title={
        error instanceof ApiError && error.status === 403
          ? '댓글을 볼 권한이 없어요'
          : '댓글을 불러오지 못했어요'
      }
      onRetry={resetErrorBoundary}
    />
  );
}

function CommentList({ gatheringId, postId, totalCount, highlightedCommentId }: Props) {
  const { apiOptions, session } = useNativeAuthSession();
  const client = useQueryClient();
  const path = { gatheringId, postId };
  const generated = readInfiniteOptions({ ...apiOptions, path });
  const query = useInfiniteQuery({
    ...generated,
    initialPageParam: { path },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    // 재진입 시 이전 권한이 남은 댓글을 먼저 표시하지 않습니다.
    gcTime: 0,
  });
  useRefetchOnScreenReturn(query);
  useThrowQueryError(query);
  const { data, error, isFetching, isFetchNextPageError } = query;
  if (!isFetching && error instanceof ApiError && error.status === 404) {
    throw error;
  }

  function loadMore() {
    void query.fetchNextPage({ cancelRefetch: false });
  }
  const loadMoreRef = useLoadMoreObserver(
    query.hasNextPage && !isFetching && !isFetchNextPageError,
    loadMore,
  );
  if (!data) {
    return (
      <VStack as="output" p="x5">
        댓글을 불러오고 있어요.
      </VStack>
    );
  }
  return (
    <>
      <MoimPostComments
        comments={toCertificationComments(postId, session?.userId, data.pages)}
        totalCount={totalCount}
        highlightedCommentId={highlightedCommentId}
      />
      {query.hasNextPage && (
        <VStack px="x5" py="x3" gap="x2" align="center">
          {isFetchNextPageError && (
            <Text as="p" role="alert" textStyle="t4Regular">
              이전 댓글을 불러오지 못했어요.
            </Text>
          )}
          <ActionButton
            type="button"
            variant="neutralWeak"
            disabled={isFetching}
            loading={query.isFetchingNextPage}
            onClick={() => {
              if (isFetchNextPageError && error instanceof ApiError && error.status === 400) {
                void client.resetQueries({ queryKey: generated.queryKey, exact: true });
              } else {
                loadMore();
              }
            }}
          >
            {isFetchNextPageError ? '다시 시도' : '이전 댓글 더 보기'}
          </ActionButton>
          <Box ref={loadMoreRef} aria-hidden="true" />
        </VStack>
      )}
    </>
  );
}
