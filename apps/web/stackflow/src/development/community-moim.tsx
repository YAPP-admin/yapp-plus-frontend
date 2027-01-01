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
import { list6InfiniteOptions, type AppGatheringCard } from '@yapp-plus/api/generated';
import { ActionButton, Snackbar, SnackbarProvider, Text, useSnackbarAdapter } from '@yapp-plus/ui';
import { useNativeAuthSession } from '@/features/auth';
import {
  MoimListLoading,
  MoimListPage,
  type MoimFilter,
  type MoimListItem,
} from '@/pages/moim-list';
import {
  koreanDateString,
  koreanTimestamp,
  nextKoreanMidnight,
} from '@/shared/lib/korean-date-time';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { useLoadMoreObserver } from '@/shared/lib/use-load-more-observer';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import { ErrorState } from '@/shared/ui/error-state';
import { SNACKBAR_REGION_STYLE } from '@/shared/ui/snackbar-region';
import { moimThumbnailUrl } from './moim-thumbnail';

const SERVER_FILTER = { all: 'ALL', study: 'GATHERING', flash: 'IMPROMPTU' } as const;

function isForbidden(error: unknown) {
  return error instanceof ApiError && error.status === 403;
}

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
        flow.push('FlashDetail', { impromptuId: id });
      }
    },
    onCreateFlash: () => showNotice('번개 만들기는 아직 준비 중이에요'),
    hasBottomNavigation: true,
  };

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
        <CommunityMoimList {...props} />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function renderMoimError(
  props: Omit<ComponentProps<typeof MoimListPage>, 'items'>,
  { error, resetErrorBoundary }: FallbackProps,
) {
  const forbidden = isForbidden(error);

  return (
    <MoimListPage
      {...props}
      items={[]}
      content={
        <ErrorState
          variant="section"
          title={forbidden ? '모임을 볼 권한이 없어요' : undefined}
          description={forbidden ? '가입 승인 상태를 확인해 주세요.' : undefined}
          onRetry={resetErrorBoundary}
        />
      }
    />
  );
}

const cardDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function toMoimItem(card: AppGatheringCard): MoimListItem {
  const flash = card.type === 'IMPROMPTU';
  const date = flash ? koreanTimestamp(card.startsDate) : Date.parse(card.recruitmentClosesAt);
  const parts = cardDate.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return {
    type: flash ? 'flash' : 'study',
    id: String(card.id),
    title: card.title,
    description: flash ? card.body : card.subtitle,
    imageUrl: moimThumbnailUrl(flash ? (card.thumbnailUrl ?? '') : card.thumbnailReference),
    dateLabel: `${value('month')}.${value('day')} (${value('weekday')})`,
    time: flash ? card.startsTime : `${value('hour')}:${value('minute')}`,
    recruitment: card.recruitmentStatus === 'RECRUITING' ? 'open' : 'closed',
    participantCount: card.participantCount,
    capacity: card.capacity,
  };
}

function CommunityMoimList(props: {
  filter: MoimFilter;
  onFilterChange: (filter: MoimFilter) => void;
  onSelect: ComponentProps<typeof MoimListPage>['onSelect'];
  onCreateFlash: () => void;
  hasBottomNavigation: boolean;
}) {
  const { apiOptions } = useNativeAuthSession();
  const client = useQueryClient();
  const generated = list6InfiniteOptions({
    ...apiOptions,
    query: { filter: SERVER_FILTER[props.filter] },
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

  // 서버는 오늘 시작 전 번개도 반환할 수 있어 한국 자정마다 캐시된 목록에도 COM-04를 적용합니다.
  const [today, setToday] = useState(() => koreanDateString(Date.now()));
  useEffect(() => {
    const timer = window.setTimeout(
      () => setToday(koreanDateString(Date.now())),
      Math.max(0, nextKoreanMidnight(today) - Date.now()),
    );

    return () => window.clearTimeout(timer);
  }, [today]);

  const items = query.data.pages.flatMap((page) =>
    page.items
      .filter((card) => card.type === 'GATHERING' || card.startsDate > today)
      .map(toMoimItem),
  );
  const waitingForVisibleItems =
    items.length === 0 && query.hasNextPage && !query.isFetchNextPageError;
  const list = (
    <MoimListPage
      {...props}
      items={items}
      content={waitingForVisibleItems ? <MoimListLoading filter={props.filter} /> : undefined}
      footer={
        <>
          {query.isFetchingNextPage && items.length > 0 && (
            <MoimListLoading filter={props.filter} more />
          )}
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
