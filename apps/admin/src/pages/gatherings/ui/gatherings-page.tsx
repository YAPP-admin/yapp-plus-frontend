/** 선택한 기수의 소모임을 운영 상태와 이름으로 찾아 상세로 이동하는 목록 화면입니다. */
import { useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { ApiError } from '@yapp-plus/api';
import type { AdminGatheringRowResponse } from '@yapp-plus/api/generated';
import { ActionButton, Badge, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { ChevronRight, Plus } from 'lucide-react';
import { overlay } from 'overlay-kit';
import { useAdminGeneration } from '~/features/admin-generation';
import { formatParticipationTarget, GatheringCloseDialog, WeekStatus } from '~/features/gathering';
import { LogoutButton } from '~/shared/ui/logout-button';
import { PageHeader } from '~/shared/ui/page-header';
import type { GatheringListSearch } from '../model/gathering-list-search';
import { useGatheringListQuery } from '../model/use-gathering-list-query';
import { GatheringCreateDialog } from './gathering-create-dialog';
import { GatheringSearchField } from './gathering-search-field';
import * as styles from './gatherings-page.css';

const TABS = [
  { tab: 'OPERATING', label: '운영 중', count: 'operatingCount' },
  { tab: 'ENDED', label: '종료', count: 'endedCount' },
] as const;

/**
 * 현황 API는 활동을 시작한 소모임만 응답하므로 hasDetail인 상태만 상세로 연결합니다. 종료·삭제는
 * 상세에서 하고, 상세가 없는 상태만 목록에서 삭제합니다.
 */
const STATUS = {
  SCHEDULED: { label: '시작 전', tone: 'neutral', hasDetail: false },
  ACTIVE: { label: '운영 중', tone: 'positive', hasDetail: true },
  ENDED: { label: '종료', tone: 'neutral', hasDetail: true },
  RECRUITING: { label: '모집 중', tone: 'neutral', hasDetail: false },
  REJECTED: { label: '반려', tone: 'neutral', hasDetail: false },
} as const satisfies Record<
  AdminGatheringRowResponse['status'],
  { label: string; tone: string; hasDetail: boolean }
>;

type GatheringsPageProps = {
  search: GatheringListSearch;
  onTabChange: (tab: GatheringListSearch['tab']) => void;
  onSearch: (query: string) => void;
};

/** 탭과 검색어는 URL이 소유하며, 건수는 불러온 행 수가 아닌 서버 집계를 표시합니다. */
export function GatheringsPage({ search, onTabChange, onSearch }: GatheringsPageProps) {
  const { currentGeneration, generations } = useAdminGeneration();
  const query = useGatheringListQuery(currentGeneration.generationId, search);
  const counts = query.data?.pages.at(-1);
  const snackbar = useSnackbarAdapter();
  const tabsRef = useRef<HTMLElement>(null);

  function openDeleteDialog({ id, title }: AdminGatheringRowResponse) {
    overlay.open(({ unmount }) => {
      // 누른 버튼이 행과 함께 사라지므로 초점을 목록 위 탭으로 옮깁니다.
      const finish = (variant: 'positive' | 'critical', message: string) => {
        unmount();
        snackbar.create({ render: () => <Snackbar variant={variant} message={message} /> });
        tabsRef.current?.focus();
      };

      return (
        <GatheringCloseDialog
          gathering={{ id, title }}
          initialAction="delete"
          onClose={unmount}
          onDone={(action) =>
            finish(
              'positive',
              action === 'delete' ? '소모임을 삭제했어요.' : '소모임을 종료했어요.',
            )
          }
          onMissing={() => {
            finish('critical', '이미 삭제된 소모임이에요. 목록을 새로고침했어요.');
            void query.refetch();
          }}
        />
      );
    });
  }

  return (
    <main className={styles.page}>
      <PageHeader
        eyebrow="GATHERING"
        title="소모임"
        description="어드민에서 소모임을 만들면 멤버가 앱에서 주차별 활동을 인증해요."
      >
        <ActionButton
          aria-haspopup="dialog"
          onClick={() => {
            overlay.open(({ unmount }) => (
              <GatheringCreateDialog
                generations={generations}
                currentGenerationId={currentGeneration.generationId}
                onClose={unmount}
              />
            ));
          }}
        >
          <Plus size={16} aria-hidden="true" />
          소모임 만들기
        </ActionButton>
      </PageHeader>
      <div className={styles.toolbar}>
        <nav ref={tabsRef} tabIndex={-1} className={styles.tabs} aria-label="소모임 상태">
          {TABS.map(({ tab, label, count }) => (
            <button
              key={tab}
              type="button"
              className={styles.tab}
              aria-pressed={search.tab === tab}
              onClick={() => onTabChange(tab)}
            >
              {label} {counts?.[count] ?? '-'}
            </button>
          ))}
        </nav>
        <GatheringSearchField query={search.q} onSearch={onSearch} />
      </div>
      <GatheringList query={query} search={search} onDelete={openDeleteDialog} />
    </main>
  );
}

function GatheringList({
  query,
  search,
  onDelete,
}: {
  query: ReturnType<typeof useGatheringListQuery>;
  search: GatheringListSearch;
  onDelete: (gathering: AdminGatheringRowResponse) => void;
}) {
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  // 이전 검색 결과가 비어 있었다면 새 결과가 오기 전에 빈 목록으로 단정하지 않습니다.
  if (query.isPending || (query.isPlaceholderData && items.length === 0)) {
    return <output className={styles.message}>소모임 목록을 불러오는 중입니다.</output>;
  }

  return (
    <>
      {items.length > 0 && <GatheringTable items={items} search={search} onDelete={onDelete} />}
      {items.length === 0 && !query.isError && (
        <p className={styles.message}>{getEmptyMessage(search)}</p>
      )}
      {query.isError && (
        <ListError
          error={query.error}
          isRetrying={query.isFetching}
          onRetry={() =>
            void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
          }
        />
      )}
      {query.hasNextPage && !query.isError && (
        <ActionButton
          variant="neutralWeak"
          className={styles.more}
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          더 보기
        </ActionButton>
      )}
    </>
  );
}

function getEmptyMessage({ tab, q }: GatheringListSearch) {
  if (q.trim() !== '') {
    return '검색 결과가 없어요.';
  }

  return tab === 'OPERATING' ? '운영 중인 소모임이 없어요.' : '종료된 소모임이 없어요.';
}

function ListError({
  error,
  isRetrying,
  onRetry,
}: {
  error: unknown;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const isExpired = error instanceof ApiError && error.status === 401;

  return (
    <div role="alert" className={styles.message}>
      <p>
        {isExpired
          ? '로그인이 만료되었어요. 다시 로그인해 주세요.'
          : '소모임 목록을 불러오지 못했어요.'}
      </p>
      {isExpired ? (
        <LogoutButton />
      ) : (
        <ActionButton variant="neutralWeak" loading={isRetrying} onClick={onRetry}>
          다시 시도
        </ActionButton>
      )}
    </div>
  );
}

function GatheringTable({
  items,
  search,
  onDelete,
}: {
  items: readonly AdminGatheringRowResponse[];
  search: GatheringListSearch;
  onDelete: (gathering: AdminGatheringRowResponse) => void;
}) {
  // 좁은 화면에서 표를 키보드로도 가로 스크롤할 수 있게 tabIndex를 둡니다.
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <section className={styles.tableRegion} aria-label="소모임 목록 표" tabIndex={0}>
      <table className={styles.table} aria-label="소모임 목록">
        <thead>
          <tr>
            {['상태', '소모임', '참여 대상', '모임장', '멤버', '이번 주 인증'].map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
            <th scope="col">
              <span className={styles.visuallyHidden}>관리</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((gathering) => {
            const {
              id,
              title,
              status,
              participationTarget,
              leaderName,
              participantCount,
              currentWeekStatus,
            } = gathering;

            return (
              <tr key={id} className={STATUS[status].hasDetail ? styles.linkRow : undefined}>
                <td>
                  <Badge variant="weak" tone={STATUS[status].tone}>
                    {STATUS[status].label}
                  </Badge>
                </td>
                <th scope="row">
                  {STATUS[status].hasDetail ? (
                    <Link
                      to="/gatherings/$gatheringId"
                      params={{ gatheringId: String(id) }}
                      search={{
                        tab: search.tab === 'ENDED' ? 'ENDED' : undefined,
                        q: search.q || undefined,
                      }}
                      className={styles.rowLink}
                    >
                      {title}
                    </Link>
                  ) : (
                    title
                  )}
                </th>
                <td>{formatParticipationTarget(participationTarget)}</td>
                <td>{leaderName ?? '탈퇴 사용자'}</td>
                <td>{participantCount}명</td>
                <td>
                  {currentWeekStatus === null ? '–' : <WeekStatus status={currentWeekStatus} />}
                </td>
                <td className={styles.lastCell}>
                  {STATUS[status].hasDetail ? (
                    <ChevronRight aria-hidden="true" size={16} />
                  ) : (
                    <ActionButton
                      variant="neutralWeak"
                      size="xsmall"
                      aria-label={`${title} 삭제`}
                      aria-haspopup="dialog"
                      onClick={() => onDelete(gathering)}
                    >
                      삭제
                    </ActionButton>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
