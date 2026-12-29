/** 소모임 한 곳의 기본 정보와 주차별 인증 현황을 읽기 전용으로 표시합니다. */
import { Suspense } from 'react';
import { Text, VStack } from '@seed-design/react';
import { CatchBoundary, Link } from '@tanstack/react-router';
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { read3Options, type AdminGatheringCertificationResponse } from '@yapp-plus/api/generated';
import { Badge } from '@yapp-plus/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatMemberName,
  formatParticipationTarget,
  formatPeriod,
  formatPostedAt,
  WEEK_STATUS,
} from '../model/gathering-display';
import type { GatheringDetailSearch } from '../model/gathering-search';
import { CertificationPanel } from './certification-panel';
import * as styles from './gathering-detail-page.css';
import { GatheringErrorNotice } from './gathering-error';

type WeekSelection = {
  /** URL에서 읽은 열린 주차입니다. 인증 글이 없는 주차이면 패널을 열지 않습니다. */
  week: number | undefined;
  onWeekChange: (week: number | undefined) => void;
};

/** 소모임이 바뀌면 조회와 오류 경계를 초기화해 이전 소모임의 정보를 남기지 않습니다. */
export function GatheringDetailPage({
  gatheringId,
  listSearch,
  ...selection
}: {
  gatheringId: string;

  /** 목록에서 들어온 탭과 검색어입니다. 돌아갈 때 같은 결과를 다시 보여 줍니다. */
  listSearch?: Pick<GatheringDetailSearch, 'tab' | 'q'>;
} & WeekSelection) {
  return (
    <main className={styles.page}>
      <Link to="/gatherings" search={listSearch} className={styles.backLink}>
        <ChevronLeft aria-hidden="true" size={16} />
        소모임 목록
      </Link>
      <QueryErrorResetBoundary key={gatheringId}>
        <CatchBoundary getResetKey={() => gatheringId} errorComponent={GatheringError}>
          <Suspense fallback={<output>소모임 정보를 불러오는 중입니다.</output>}>
            <GatheringDetail gatheringId={gatheringId} {...selection} />
          </Suspense>
        </CatchBoundary>
      </QueryErrorResetBoundary>
    </main>
  );
}

function GatheringError({ error, reset }: { error: unknown; reset: () => void }) {
  const query = useQueryErrorResetBoundary();

  return (
    <GatheringErrorNotice
      error={error}
      retryMessage="소모임 정보를 불러오지 못했어요."
      onRetry={() => {
        query.reset();
        reset();
      }}
    />
  );
}

function GatheringDetail({
  gatheringId,
  week: selectedWeek,
  onWeekChange,
}: { gatheringId: string } & WeekSelection) {
  const { data: gathering, dataUpdatedAt } = useSuspenseQuery(
    read3Options({ path: { gatheringId } }),
  );
  const openWeek = gathering.weeks.find(({ week, post }) => week === selectedWeek && post !== null);

  // API가 상태를 주지 않아, 활동 종료 시각을 응답받은 시각과 비교합니다.
  const isEnded = Date.parse(gathering.activityEndsAt) <= dataUpdatedAt;

  return (
    <>
      <VStack as="header" gap="x2" align="flex-start">
        <Badge variant="weak" tone={isEnded ? 'neutral' : 'positive'}>
          {isEnded ? '종료' : '운영 중'}
        </Badge>
        <Text as="h1" textStyle="t8Bold" className={styles.title}>
          {gathering.title}
        </Text>
        <Text as="p" textStyle="t2Regular" color="fg.neutralMuted">
          {[
            formatPeriod(gathering.activityStartedAt, gathering.activityEndsAt),
            '주 1회 인증(월~일)',
            `참여 대상 ${formatParticipationTarget(gathering.participationTarget)}`,
            `모임장 ${formatMemberName(gathering.leaderName)}`,
            `멤버 ${gathering.participantCount}명`,
          ].join(' · ')}
        </Text>
      </VStack>

      <dl className={styles.summary}>
        <SummaryItem
          label="완료한 주차"
          value={`${gathering.completedWeekCount} / ${gathering.countedWeekCount}`}
        />
        <SummaryItem
          label={isEnded ? '마지막 주' : '이번 주'}
          value={WEEK_STATUS[gathering.currentWeekStatus].label}
        />
        <SummaryItem label="멤버" value={`${gathering.participantCount}명`} />
      </dl>

      <VStack as="section" gap="x3" aria-labelledby="gathering-weeks-title">
        <Text as="h2" id="gathering-weeks-title" textStyle="t4Bold">
          주차별 인증
        </Text>
        <WeekTable
          weeks={gathering.weeks}
          isEnded={isEnded}
          openWeek={openWeek?.week}
          onOpen={onWeekChange}
        />
      </VStack>

      {openWeek && (
        <CertificationPanel
          key={openWeek.week}
          gatheringId={gatheringId}
          gatheringTitle={gathering.title}
          week={openWeek.week}
          onClose={() => onWeekChange(undefined)}
        />
      )}
    </>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.summaryItem}>
      <dt className={styles.summaryLabel}>{label}</dt>
      <dd className={styles.summaryValue}>{value}</dd>
    </div>
  );
}

function WeekStatus({ status }: { status: keyof typeof WEEK_STATUS }) {
  const { label, tone } = WEEK_STATUS[status];

  return tone === null ? (
    label
  ) : (
    <Badge variant="weak" tone={tone}>
      {label}
    </Badge>
  );
}

function WeekTable({
  weeks,
  isEnded,
  openWeek,
  onOpen,
}: {
  weeks: AdminGatheringCertificationResponse['weeks'];
  isEnded: boolean;
  openWeek: number | undefined;
  onOpen: (week: number) => void;
}) {
  // 좁은 화면에서 표를 키보드로도 가로 스크롤할 수 있게 tabIndex를 둡니다.
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <section className={styles.tableRegion} aria-label="주차별 인증 표" tabIndex={0}>
      <table className={styles.table} aria-labelledby="gathering-weeks-title">
        <thead>
          <tr>
            {['주차', '기간', '인증', '올린 멤버', '올린 시각'].map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map(({ week, startsAt, endsAt, status, post }, index) => (
            <tr
              key={week}
              className={post === null ? undefined : styles.openableRow}
              data-open={week === openWeek || undefined}
            >
              <th scope="row">
                {post === null ? (
                  formatWeek(week, index === 0 && !isEnded)
                ) : (
                  <button
                    type="button"
                    className={styles.openButton}
                    aria-haspopup="dialog"
                    onClick={() => onOpen(week)}
                  >
                    {formatWeek(week, index === 0 && !isEnded)}
                    <span className={styles.visuallyHidden}> 인증 글 보기</span>
                  </button>
                )}
              </th>
              <td>{formatPeriod(startsAt, endsAt)}</td>
              <td>
                <WeekStatus status={status} />
              </td>
              <td>{post === null ? '–' : formatMemberName(post.authorName)}</td>
              <td>
                {post === null ? (
                  '–'
                ) : (
                  <span className={styles.postedAt}>
                    {formatPostedAt(post.createdAt)}
                    <ChevronRight aria-hidden="true" size={16} />
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** 서버가 최신순으로 주므로 활동 중에는 첫 행이 이번 주입니다. */
function formatWeek(week: number, isCurrentWeek: boolean) {
  return isCurrentWeek ? `${week}주차 (이번 주)` : `${week}주차`;
}
