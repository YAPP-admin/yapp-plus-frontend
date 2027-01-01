'use client';

import { skeletonPlaceholder } from '@/shared/ui/skeleton.css';
import { staticContentEnabled } from '@/features/static-content';

/** 공지 목록의 인증·조회·탭 상태를 렌더링하는 페이지 UI다. */
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useQueryClient, useSuspenseInfiniteQuery } from '@tanstack/react-query';
import { ActionButton } from '@yapp-plus/ui';
import { HStack, ProgressCircle, Skeleton, VStack } from '@seed-design/react';
import { Suspense } from 'react';
import { useNativeAuthSession } from '@/features/auth';
import {
  memberNoticeCategoryLabel,
  memberNoticeDateLabel,
  memberNoticeDeadlineLabel,
  memberNoticeListInfiniteQueryOptions,
  type NoticeCategory,
} from '@/features/member-notice';
import { useLoadMoreObserver } from '@/shared/lib/use-load-more-observer';
import { list, srOnly } from './notices-page.css';
import { NoticeEmpty } from './notice-empty';
import { NoticeItem } from './notice-item';
import { NoticeListBoundary } from './notice-list-boundary';
import { NoticeTabs } from './notice-tabs';

export type NoticesPageProps = {
  /** Stackflow Tabs step이 소유한 URL 정규화된 공지 유형이다. */
  category?: NoticeCategory;

  /** 탭 선택을 부모 step으로 올려 URL과 browser back 상태를 함께 갱신한다. */
  onCategoryChange?: (category: NoticeCategory) => void;
};

const ignoreCategoryChange = () => {};

/** 인증된 회원의 공지 목록 상태와 탭 UI를 연결하는 페이지 경계다. */
export function NoticesPage({
  category = 'ALL',
  onCategoryChange = ignoreCategoryChange,
}: NoticesPageProps) {
  const { phase } = useNativeAuthSession();
  const canQuery =
    staticContentEnabled() ||
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');

  return (
    <VStack as="main" width="full" maxWidth="480px" mx="auto" bg="bg.layerDefault" height="100%">
      <h1 className={srOnly} data-analytics-public>
        게시판
      </h1>

      <VStack width="full" flexGrow={1} minHeight="0">
        {canQuery ? (
          <NoticeListBoundary>
            <VStack pt="x2_5" width="full" flexGrow={1} minHeight="0">
              {import.meta.env.DEV && (
                <VStack px="x5">
                  <a href="/dining" data-analytics-public>
                    뒤풀이
                  </a>
                </VStack>
              )}
              <Suspense fallback={<NoticeListLoading />}>
                <NoticeList category={category} onCategoryChange={onCategoryChange} />
              </Suspense>
            </VStack>
          </NoticeListBoundary>
        ) : (
          <output>게시판은 YAPP+ 앱에 로그인한 후 확인할 수 있어요.</output>
        )}
      </VStack>
    </VStack>
  );
}

function NoticeList({ category, onCategoryChange }: Required<NoticesPageProps>) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const options = memberNoticeListInfiniteQueryOptions(category, apiOptions);
  const notices = useSuspenseInfiniteQuery(options);
  useThrowQueryError(notices);
  const items = notices.data.pages.flatMap((page) => page.items);
  const isEmpty = items.length === 0 && !notices.hasNextPage;
  const loadMoreRef = useLoadMoreObserver(
    notices.hasNextPage && !notices.isFetching && !notices.isFetchNextPageError,
    () => {
      void notices.fetchNextPage({ cancelRefetch: false });
    },
  );
  const retryLoadMore = () => void notices.fetchNextPage({ cancelRefetch: false });

  const content = (
    <ScreenPullToRefresh
      disabled={staticContentEnabled()}
      onRefresh={() => client.invalidateQueries({ queryKey: options.queryKey, exact: true })}
    >
      {isEmpty ? (
        <NoticeEmpty />
      ) : (
        <VStack width="full" px="x5" pb="x10">
          <ul className={list} aria-label="공지사항 목록">
            {items.map((notice) => (
              <li key={notice.postId}>
                <NoticeItem
                  id={String(notice.postId)}
                  category={notice.type}
                  categoryLabel={memberNoticeCategoryLabel(notice.type)}
                  title={notice.title}
                  date={memberNoticeDateLabel(notice.createdDate)}
                  dDay={memberNoticeDeadlineLabel(notice.daysUntilDeadline)}
                />
              </li>
            ))}
          </ul>
          {notices.isFetchNextPageError && (
            <div role="alert">
              <p>다음 공지사항을 불러오지 못했어요.</p>
              <ActionButton
                variant="neutralWeak"
                size="medium"
                disabled={notices.isFetchingNextPage}
                onClick={retryLoadMore}
                data-analytics-public
              >
                다시 시도
              </ActionButton>
            </div>
          )}
          {notices.isFetchingNextPage && (
            <HStack justify="center" py="x4">
              <ProgressCircle.Root
                size="24"
                tone="neutral"
                aria-label="다음 공지사항을 불러오고 있어요"
              >
                <ProgressCircle.Track />
                <ProgressCircle.Range />
              </ProgressCircle.Root>
            </HStack>
          )}
          <div ref={loadMoreRef} aria-hidden="true" />
        </VStack>
      )}
    </ScreenPullToRefresh>
  );

  return (
    <NoticeTabs selected={category} onSelect={onCategoryChange}>
      {content}
    </NoticeTabs>
  );
}

function NoticeListLoading() {
  return (
    <VStack
      as="section"
      aria-busy="true"
      gap="x4"
      px="x5"
      pb="x10"
      aria-label="공지사항을 불러오고 있어요"
    >
      <Skeleton aria-hidden="true" className={skeletonPlaceholder} width="full" height="40px" />
      {Array.from({ length: 4 }, (_, index) => (
        <VStack key={index} gap="x2" py="x4">
          <Skeleton
            aria-hidden="true"
            className={skeletonPlaceholder}
            width="72px"
            height="20px"
            radius="8"
          />
          <Skeleton
            aria-hidden="true"
            className={skeletonPlaceholder}
            width="70%"
            height="lineHeight.t5"
          />
          <Skeleton
            aria-hidden="true"
            className={skeletonPlaceholder}
            width="30%"
            height="lineHeight.t3"
          />
        </VStack>
      ))}
    </VStack>
  );
}
