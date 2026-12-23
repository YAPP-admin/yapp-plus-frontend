/** 읽기 전용 목록 UI입니다. 데이터·탭·필터 수명은 공급부와 Activity가 소유합니다. */
import type { ReactNode } from 'react';
import { ActivityLink } from '@/app/navigation/activity-link';
import { ScreenPullToRefresh } from '@/shared/ui/screen-pull-to-refresh';
import { Box, Tabs, Grid, PullToRefresh } from '@seed-design/react';
import { ActionButton, Badge, Text } from '@yapp-plus/ui';
import { BackButton } from '@/app/navigation/back-button';
import {
  getSettlementListRows,
  type SettlementListEntry,
  type SettlementListSelection,
} from '../model/settlement-list';
import * as styles from './settlement-list-page.css';
import { header, page } from './settlement-roster.css';

/** 사용자 ID로 분류하고 보낼 돈 상세로 이동합니다. 받을 돈은 정산별 현황으로 이동합니다. */
export function SettlementListPage({
  entries,
  userId,
  selection,
  onSelectionChange,
  onRefresh,
  emptyMessage,
  errorFallback,
  children,
}: {
  /** 서버 목록을 조회한 뒤에만 선택한 탭의 갱신 함수를 전달합니다. */
  onRefresh?: () => Promise<void>;
  emptyMessage?: string;

  /** 초기 조회 실패 시 목록·빈 결과 대신 표시하며 헤더·탭·필터는 유지합니다. */
  errorFallback?: ReactNode;
  children?: ReactNode;
  entries: readonly SettlementListEntry[];
  userId: number;
  selection: SettlementListSelection;
  onSelectionChange: (selection: SettlementListSelection) => void;
}) {
  const rows = getSettlementListRows(entries, userId, selection.tab);
  const filter = selection.tab === 'send' ? selection.sendFilter : selection.receiveFilter;
  const labels =
    selection.tab === 'send' ? ['전체', '미송금', '송금 완료'] : ['전체', '정산 중', '정산 완료'];
  const filtered = rows.filter(
    (row) => filter === 'all' || row.completed === (filter === 'completed'),
  );
  const hasUnpaid = getSettlementListRows(entries, userId, 'send').some((row) => !row.completed);
  const pendingTone = selection.tab === 'send' ? 'critical' : 'brand';
  const completedTone = selection.tab === 'send' ? 'positive' : 'neutral';

  return (
    <Box as="main" className={`${page} ${styles.page}`}>
      <Grid as="header" className={header}>
        <BackButton
          fallbackActivityName="Tabs"
          fallbackActivityParams={{ initialTab: 'my' }}
          iconOnly
        />
        <Text as="h1" textStyle="t6Bold">
          뒤풀이 정산
        </Text>
      </Grid>
      <Tabs.Root
        className={styles.tabsRoot}
        value={selection.tab}
        onValueChange={(tab) => {
          if (tab === 'send' || tab === 'receive') {
            onSelectionChange({ ...selection, tab });
          }
        }}
      >
        <Tabs.List className={styles.tabs} aria-label="정산 종류">
          <Tabs.Trigger value="send" className={styles.tab}>
            <Text as="span" className={styles.tabLabel}>
              보낼 돈
              {hasUnpaid && (
                <img
                  src="/images/settlement/notification.svg"
                  className={styles.dot}
                  width={6}
                  height={6}
                  alt="미송금 있음"
                />
              )}
            </Text>
          </Tabs.Trigger>
          <Tabs.Trigger value="receive" className={styles.tab}>
            받을 돈
          </Tabs.Trigger>
        </Tabs.List>
        <SettlementListPanel tab={selection.tab} onRefresh={onRefresh}>
          <Box className={errorFallback ? styles.errorContent : styles.content}>
            <fieldset
              className={errorFallback ? styles.errorFilters : styles.filters}
              aria-label="정산 상태"
              {...PullToRefresh.preventPull}
            >
              {(['all', 'pending', 'completed'] as const).map((value, index) => (
                <ActionButton
                  variant={filter === value ? 'neutralSolid' : 'neutralWeak'}
                  size="small"
                  type="button"
                  key={value}
                  className={styles.filter}
                  aria-pressed={filter === value}
                  onClick={() =>
                    onSelectionChange({
                      ...selection,
                      [selection.tab === 'send' ? 'sendFilter' : 'receiveFilter']: value,
                    })
                  }
                >
                  {labels[index]}
                </ActionButton>
              ))}
            </fieldset>
            {errorFallback ??
              (filtered.length === 0 ? (
                <Text as="p" className={styles.empty} color="fg.neutralSubtle">
                  {emptyMessage ?? '해당하는 정산이 없어요.'}
                </Text>
              ) : (
                <ul
                  className={styles.list}
                  aria-label={selection.tab === 'send' ? '보낼 돈 목록' : '받을 돈 목록'}
                >
                  {filtered.map((row) => (
                    <li key={row.key} className={styles.row}>
                      <Badge tone={row.completed ? completedTone : pendingTone} variant="weak">
                        {labels[row.completed ? 2 : 1]}
                      </Badge>
                      <Text as="h2" textStyle="t5Bold">
                        {selection.tab === 'send' ? (
                          <ActivityLink
                            className={styles.titleLink}
                            activityName="SettlementSend"
                            activityParams={{ diningId: String(row.diningId) }}
                          >
                            {row.title}
                          </ActivityLink>
                        ) : (
                          <ActivityLink
                            className={styles.titleLink}
                            activityName="SettlementStatus"
                            activityParams={{
                              diningId: String(row.diningId),
                              settlementId: String(row.settlementId),
                            }}
                          >
                            {row.title}
                          </ActivityLink>
                        )}
                      </Text>
                      <Box className={styles.meta}>
                        <Text as="span" textStyle="t2Regular" className={styles.date}>
                          <img
                            src="/images/settlement/calendar.svg"
                            width={14}
                            height={14}
                            alt=""
                          />
                          {row.dateLabel}
                        </Text>
                        <Text as="span" textStyle="t2Regular">
                          {row.detail}
                        </Text>
                      </Box>
                    </li>
                  ))}
                </ul>
              ))}
            {!errorFallback && children}
          </Box>
        </SettlementListPanel>
      </Tabs.Root>
    </Box>
  );
}

function SettlementListPanel({
  tab,
  onRefresh,
  children,
}: {
  tab: SettlementListSelection['tab'];
  onRefresh?: () => Promise<void>;
  children: ReactNode;
}) {
  return (
    <Tabs.Content value={tab} className={styles.tabsContent}>
      {onRefresh ? (
        <ScreenPullToRefresh onRefresh={onRefresh}>{children}</ScreenPullToRefresh>
      ) : (
        children
      )}
    </Tabs.Content>
  );
}
