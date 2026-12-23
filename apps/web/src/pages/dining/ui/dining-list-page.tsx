/** 회식 목록의 상태 필터와 피그마 전용 탐색 모양을 렌더링합니다. */
'use client';

import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { IconCalendarFill } from '@karrotmarket/react-monochrome-icon';
import { ActivityLink } from '@/app/navigation/activity-link';
import { ActionButton, Badge, Text } from '@yapp-plus/ui';
import { PullToRefresh, HStack, Tabs } from '@seed-design/react';
import { useContext, useState, type ReactNode } from 'react';
import type { CommunityTab } from '@/app/navigation/tab';
import { getDiningDeadline } from '../model/dining-model';
import {
  infiniteQueryOptions,
  useQueryClient,
  useSuspenseInfiniteQuery,
} from '@tanstack/react-query';
import { list7InfiniteOptions } from '@yapp-plus/api/generated';
import { diningListSchema, useDiningAccess } from '../model/dining-query';
import { DiningQueryBoundary } from './dining-query-boundary';
import { DiningQueryState } from './dining-query-state';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import {
  calendarIcon,
  calendarMeta,
  cardMeta,
  communityHeader,
  communityTab,
  communityTabs,
  deadlineChip,
  deadlineChipClosed,
  diningCard,
  diningList,
  filterButton,
  filterButtonSelected,
  filterList,
  filterGroup,
  filterLegend,
  listContent,
  listPage,
  notificationDot,
  page,
  communityPanel,
  preparation,
} from './dining-list-page.css';

type ListFilter = 'ALL' | 'OPEN' | 'CLOSED';

const LIST_FILTERS: readonly { value: ListFilter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'OPEN', label: '진행 중' },
  { value: 'CLOSED', label: '투표 마감' },
];

/** 선택은 호출자가 소유하며 뒤풀이 패널은 첫 방문 이후 유지합니다. */
export function DiningListPage({
  selectedTab,
  onTabChange,
  moimContent,
}: {
  selectedTab: CommunityTab;
  onTabChange: (tab: CommunityTab) => void;
  /** 개발 검수 본문이 없으면 기존 준비 안내를 표시합니다. */
  moimContent?: ReactNode;
}) {
  const screenActive = useContext(ScreenActiveContext);
  return (
    <Tabs.Root
      className={[page, listPage].join(' ')}
      lazyMount
      unmountOnExit={false}
      value={selectedTab}
      onValueChange={(value) => {
        if (value === 'dining' || value === 'moim') {
          onTabChange(value);
        }
      }}
    >
      <main className={listPage}>
        <header className={communityHeader}>
          <Text as="h1" textStyle="t8Bold" data-analytics-public>
            커뮤니티
          </Text>
          <Tabs.List className={communityTabs} aria-label="커뮤니티 메뉴">
            <Tabs.Trigger className={communityTab} value="dining" data-analytics-public>
              뒤풀이
              <span className={notificationDot} aria-hidden="true" />
            </Tabs.Trigger>
            <Tabs.Trigger className={communityTab} value="moim">
              모임
            </Tabs.Trigger>
          </Tabs.List>
        </header>
        <Tabs.Content value="dining" className={communityPanel} inert={selectedTab !== 'dining'}>
          <ScreenActiveContext value={screenActive && selectedTab === 'dining'}>
            <DiningQueryBoundary>
              <DiningListContent />
            </DiningQueryBoundary>
          </ScreenActiveContext>
        </Tabs.Content>
        <Tabs.Content value="moim" className={communityPanel} inert={selectedTab !== 'moim'}>
          <ScreenActiveContext value={screenActive && selectedTab === 'moim'}>
            {moimContent ?? (
              <div className={preparation}>
                <img
                  src="/images/community/graphic-construction.png"
                  width="148"
                  height="104"
                  alt=""
                />
                <Text textStyle="t5Regular" color="fg.neutralSubtle">
                  아직 준비 중이에요
                </Text>
              </div>
            )}
          </ScreenActiveContext>
        </Tabs.Content>
      </main>
    </Tabs.Root>
  );
}

function DiningListContent() {
  const client = useQueryClient();
  const [filter, setFilter] = useState<ListFilter>('ALL');
  const { apiOptions } = useDiningAccess();
  const generated = list7InfiniteOptions({
    ...apiOptions,
    query: { filter },
    responseValidator: (data) => diningListSchema.parseAsync(data),
  });
  const query = useSuspenseInfiniteQuery(
    infiniteQueryOptions({
      ...generated,
      queryFn: typeof generated.queryFn === 'function' ? generated.queryFn : undefined,
      initialPageParam: {},
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      select: (data) => data.pages.flatMap((response) => diningListSchema.parse(response).items),
    }),
  );
  useThrowQueryError(query);
  const items = query.data;
  const refresh = () => client.invalidateQueries({ queryKey: generated.queryKey, exact: true });
  const content = (
    <section className={listContent} aria-label="뒤풀이 목록">
      <fieldset className={filterGroup}>
        <legend className={filterLegend}>뒤풀이 상태 필터</legend>
        <ul className={filterList} {...PullToRefresh.preventPull}>
          {LIST_FILTERS.map(({ value, label }) => (
            <li key={value}>
              <button
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={[filterButton, filter === value ? filterButtonSelected : ''].join(' ')}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </fieldset>
      {items.length === 0 && <DiningQueryState message="초대된 뒤풀이가 없어요." />}
      <ul className={diningList} aria-label="뒤풀이 목록">
        {items.map((dining) => (
          <li key={dining.afterpartyId}>
            <DiningCard dining={dining} now={query.dataUpdatedAt} />
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <ActionButton
          type="button"
          variant="neutralWeak"
          disabled={query.isFetching}
          onClick={() => {
            void query.fetchNextPage();
          }}
        >
          더 보기
        </ActionButton>
      )}
    </section>
  );
  return <ScreenPullToRefresh onRefresh={refresh}>{content}</ScreenPullToRefresh>;
}

function DiningCard({
  dining,
  now,
}: {
  now: number;
  dining: ReturnType<typeof diningListSchema.parse>['items'][number];
}) {
  const deadline =
    dining.state === 'OPEN'
      ? getDiningDeadline(Date.parse(dining.deadline), now)
      : { status: 'closed', label: dining.state === 'ENDED' ? '종료' : '투표 마감' };
  return (
    <ActivityLink
      activityName="DiningDetail"
      activityParams={{ diningId: String(dining.afterpartyId), source: 'community_list' }}
      className={diningCard}
    >
      <Badge
        variant="weak"
        tone={deadline.status === 'closed' ? 'neutral' : 'brand'}
        className={[deadlineChip, deadline.status === 'closed' ? deadlineChipClosed : ''].join(' ')}
      >
        {deadline.label}
      </Badge>
      <Text as="h2" textStyle="t5Bold">
        {dining.title}
      </Text>
      <HStack className={cardMeta}>
        <HStack className={calendarMeta}>
          <IconCalendarFill className={calendarIcon} aria-hidden="true" />
          <Text as="span" textStyle="t2Medium" color="fg.neutralSubtle">
            {dining.startsAtDisplay ?? formatDiningListDate(Date.parse(dining.startsAt))}
          </Text>
        </HStack>
        <Text as="span" textStyle="t2Medium" color="fg.neutralSubtle">
          {dining.respondedCount}명 참여
        </Text>
      </HStack>
    </ActivityLink>
  );
}

function formatDiningListDate(timestamp: number) {
  const formatter = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(timestamp);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  return `${part('month')}.${part('day')} (${part('weekday')}) ${part('hour')}:${part('minute')}`;
}
