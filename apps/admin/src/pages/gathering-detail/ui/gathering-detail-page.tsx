/** 소모임 한 곳의 기본 정보와 주차별 인증 현황을 표시하고 종료·삭제를 제공합니다. */
import { Suspense, useRef, useState } from 'react';
import { Text, VStack } from '@seed-design/react';
import { CatchBoundary, Link, useNavigate } from '@tanstack/react-router';
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { read3Options, type AdminGatheringCertificationResponse } from '@yapp-plus/api/generated';
import { ActionButton, Badge, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { overlay } from 'overlay-kit';
import {
  formatParticipationTarget,
  GatheringCloseDialog,
  WEEK_STATUS,
  WeekStatus,
} from '~/features/gathering';
import { formatMemberName, formatPeriod, formatPostedAt } from '../model/gathering-display';
import type { GatheringDetailSearch } from '../model/gathering-search';
import { CertificationPanel } from './certification-panel';
import * as styles from './gathering-detail-page.css';
import { GatheringErrorNotice } from './gathering-error';

type WeekSelection = {
  /** URL에서 읽은 열린 주차입니다. 인증 글이 없는 주차이면 패널을 열지 않습니다. */
  week: number | undefined;
  onWeekChange: (week: number | undefined) => void;
};

type ListReturn = {
  /** 목록에서 들어온 탭과 검색어입니다. 돌아갈 때 같은 결과를 다시 보여 줍니다. */
  listSearch?: Pick<GatheringDetailSearch, 'tab' | 'q'>;
};

/** 소모임이 바뀌면 조회와 오류 경계를 초기화해 이전 소모임의 정보를 남기지 않습니다. */
export function GatheringDetailPage({
  gatheringId,
  listSearch,
  ...selection
}: { gatheringId: string } & ListReturn & WeekSelection) {
  return (
    <main className={styles.page}>
      <Link to="/gatherings" search={listSearch} className={styles.backLink}>
        <ChevronLeft aria-hidden="true" size={16} />
        소모임 목록
      </Link>
      <QueryErrorResetBoundary key={gatheringId}>
        <CatchBoundary getResetKey={() => gatheringId} errorComponent={GatheringError}>
          <Suspense fallback={<output>소모임 정보를 불러오는 중입니다.</output>}>
            <GatheringDetail gatheringId={gatheringId} listSearch={listSearch} {...selection} />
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
  listSearch,
  week: selectedWeek,
  onWeekChange,
}: { gatheringId: string } & ListReturn & WeekSelection) {
  const navigate = useNavigate();
  const snackbar = useSnackbarAdapter();
  const titleRef = useRef<HTMLHeadingElement>(null);

  // 종료 직후에는 기기 시계가 조금만 늦어도 운영 중으로 계산되므로 종료한 사실을 따로 기억합니다.
  const [hasEnded, setHasEnded] = useState(false);
  const { data: gathering, dataUpdatedAt } = useSuspenseQuery(
    read3Options({ path: { gatheringId } }),
  );
  const openWeek = gathering.weeks.find(({ week, post }) => week === selectedWeek && post !== null);

  // API가 상태를 주지 않아, 활동 종료 시각을 응답받은 시각과 비교합니다.
  const isEnded = hasEnded || Date.parse(gathering.activityEndsAt) <= dataUpdatedAt;
  const hasCertification = gathering.weeks.some(({ post }) => post !== null);

  function openCloseDialog() {
    // 삭제된 소모임의 상세로 뒤로가기하지 않도록 현재 기록을 목록으로 바꿉니다.
    const goToList = () => void navigate({ to: '/gatherings', search: listSearch, replace: true });

    overlay.open(({ unmount }) => (
      <GatheringCloseDialog
        gathering={{ id: gathering.gatheringId, title: gathering.title }}
        initialAction={hasCertification ? 'end' : 'delete'}
        onClose={unmount}
        onDone={(action) => {
          unmount();

          if (action === 'delete') {
            goToList();

            return;
          }

          setHasEnded(true);
          snackbar.create({
            render: () => <Snackbar variant="positive" message="소모임을 종료했어요." />,
          });
          titleRef.current?.focus();
        }}
        onMissing={() => {
          unmount();
          goToList();
        }}
      />
    ));
  }

  return (
    <>
      <header className={styles.header}>
        <VStack gap="x2" align="flex-start">
          <Badge variant="weak" tone={isEnded ? 'neutral' : 'positive'}>
            {isEnded ? '종료' : '운영 중'}
          </Badge>
          <Text as="h1" ref={titleRef} tabIndex={-1} textStyle="t8Bold" className={styles.title}>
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
        {!isEnded && (
          <ActionButton
            variant="neutralWeak"
            size="small"
            aria-haspopup="dialog"
            onClick={openCloseDialog}
          >
            {hasCertification ? '종료' : '삭제'}
          </ActionButton>
        )}
      </header>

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
