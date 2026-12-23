/** 개발 앱에서 인증된 회원의 모임 목록을 조회합니다. */
import { Suspense, useEffect, useState, type ComponentProps } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { useFlow } from '@stackflow/react';
import { Box, VStack } from '@seed-design/react';
import {
  infiniteQueryOptions,
  useQueryClient,
  useSuspenseInfiniteQuery,
} from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { list6InfiniteOptions, type GatheringCardResponse } from '@yapp-plus/api/generated';
import { ActionButton, Snackbar, SnackbarProvider, Text, useSnackbarAdapter } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import {
  FlashPreparation,
  MoimListLoading,
  MoimListPage,
  type MoimFilter,
  type MoimListItem,
} from '@/pages/moim-list';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { useLoadMoreObserver } from '@/shared/lib/use-load-more-observer';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { moimThumbnailUrl } from './moim-thumbnail';

/** 개발 앱의 실데이터 목록에서만 보호된 상세로 이동합니다. */
export function CommunityMoim() {
  return (
    <SnackbarProvider
      regionStyle={{
        ...SNACKBAR_REGION_STYLE,
        bottom: 'calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + 150px)',
      }}
    >
      <CommunityMoimContent />
    </SnackbarProvider>
  );
}

function CommunityMoimContent() {
  const [filter, setFilter] = useState<MoimFilter>('all');
  const active = useScreenActiveContext();
  const [visited, setVisited] = useState(active);

  if (active && !visited) {
    setVisited(true);
  }
  const { phase } = useNativeAuthSession();
  const snackbar = useSnackbarAdapter();
  const flow = useFlow();

  useEffect(() => {
    if (!active) {
      snackbar.dismiss();
    }
  }, [active, snackbar]);

  function showNotice(message: string) {
    snackbar.dismiss();
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
    });
  }

  const props = {
    filter,
    onFilterChange: setFilter,
    onSelect: ({ type, id }: Pick<MoimListItem, 'type' | 'id'>) => {
      if (type === 'study') {
        flow.push('StudyDetail', { gatheringId: id });
      } else {
        showNotice('번개 상세는 아직 준비 중이에요');
      }
    },
    onCreateFlash: () => showNotice('번개 만들기는 아직 준비 중이에요'),
    hasBottomNavigation: true,
  };

  if (filter === 'flash') {
    return <MoimListPage {...props} items={[]} content={<FlashPreparation />} />;
  }

  if (phase !== 'SIGNED_IN') {
    return (
      <MoimListPage
        {...props}
        items={[]}
        content={
          <Text as="p" textStyle="t4Regular">
            YAPP+ 앱에 로그인한 후 모임을 확인할 수 있어요.
          </Text>
        }
      />
    );
  }
  const loading = (
    <MoimListPage {...props} items={[]} content={<MoimListLoading filter={filter} />} />
  );

  if (!active && !visited) {
    return loading;
  }

  return (
    <LocalErrorBoundary resetKeys={[filter]} fallbackRender={renderMoimError.bind(null, props)}>
      <Suspense fallback={loading}>
        <CommunityMoimList {...props} filter={filter} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function renderMoimError(
  props: Omit<ComponentProps<typeof MoimListPage>, 'items'>,
  { resetErrorBoundary }: FallbackProps,
) {
  return (
    <MoimListPage
      {...props}
      items={[]}
      content={<ErrorState variant="section" onRetry={resetErrorBoundary} />}
    />
  );
}

function toMoimItem(card: GatheringCardResponse): MoimListItem {
  const date = new Date(card.recruitmentClosesAt);
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return {
    type: 'study',
    id: String(card.id),
    title: card.title,
    description: card.subtitle,
    imageUrl: moimThumbnailUrl(card.thumbnailReference),
    dateLabel: `${value('month')}.${value('day')} (${value('weekday')})`,
    time: `${value('hour')}:${value('minute')}`,
    recruitment: card.recruitmentStatus === 'RECRUITING' ? 'open' : 'closed',
    participantCount: card.participantCount,
    capacity: card.capacity,
  };
}

function CommunityMoimList(props: {
  filter: Exclude<MoimFilter, 'flash'>;
  onFilterChange: (filter: MoimFilter) => void;
  onSelect: ComponentProps<typeof MoimListPage>['onSelect'];
  onCreateFlash: () => void;
  hasBottomNavigation: boolean;
}) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const generated = list6InfiniteOptions({
    ...apiOptions,
    query: { filter: props.filter === 'all' ? 'ALL' : 'GATHERING' },
  });
  const query = useSuspenseInfiniteQuery(
    infiniteQueryOptions({
      ...generated,
      queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
      initialPageParam: {},
      getNextPageParam: (page) => page.nextCursor ?? undefined,
    }),
  );
  useThrowQueryError(query);
  const loadMoreRef = useLoadMoreObserver(
    query.hasNextPage && !query.isFetching && !query.isFetchNextPageError,
    () => {
      void query.fetchNextPage({ cancelRefetch: false });
    },
  );
  const items = query.data.pages.flatMap((page) => page.items.map(toMoimItem));
  const list = (
    <MoimListPage
      {...props}
      items={items}
      footer={
        <>
          {query.isFetchingNextPage && <MoimListLoading filter={props.filter} more />}
          {query.isFetchNextPageError && (
            <VStack role="alert" gap="x2">
              <Text as="p" textStyle="t4Regular">
                모임을 더 불러오지 못했어요.
              </Text>
              <ActionButton
                variant="neutralWeak"
                onClick={() => {
                  if (query.error instanceof ApiError && query.error.status === 400) {
                    void client.resetQueries({ queryKey: generated.queryKey, exact: true });
                  } else {
                    void query.fetchNextPage({ cancelRefetch: false });
                  }
                }}
              >
                다시 시도
              </ActionButton>
            </VStack>
          )}
          <Box ref={loadMoreRef} aria-hidden="true" />
        </>
      }
    />
  );

  return (
    <ScreenPullToRefresh
      onRefresh={() => client.invalidateQueries({ queryKey: generated.queryKey, exact: true })}
    >
      {list}
    </ScreenPullToRefresh>
  );
}
