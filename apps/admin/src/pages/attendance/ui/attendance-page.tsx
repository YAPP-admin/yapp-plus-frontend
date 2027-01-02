import { useQuery } from '@tanstack/react-query';
import { Field, TextField } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import { FilterSelect } from '~/shared/ui/filter-select';
import { Link } from '@tanstack/react-router';
import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { useAdminGeneration } from '~/features/admin-generation';
import {
  AttendanceQueryBoundary,
  memberScoreDetailQueryOptions,
  useMemberScoresQuery,
  useSessionsQuery,
  type MemberScoreViewModel,
} from '~/features/session-management';
import {
  attendancePartSchema,
  attendanceSessionPartSchema,
  partLabels,
  sessionAttendanceSearchDefaults,
  type AttendancePart,
  type AttendanceSessionPart,
  type SessionAttendanceSearch,
  type SessionAttendanceSearchChange,
} from '../model/attendance-search';
import { hasSessionAttendanceSearch } from '../model/session-attendance-filter';
import * as styles from './attendance-page.css';
import { SessionAttendanceContent } from './session-attendance-content';

type FilterProps<T extends AttendanceSessionPart> = { part: T; onPartChange: (part: T) => void };

function PartFilter<T extends AttendanceSessionPart>({
  part,
  onPartChange,
  options,
  allLabel = '모든 직군',
}: FilterProps<T> & { options: readonly T[]; allLabel?: string }) {
  const labels = { ...partLabels, all: allLabel };

  return (
    <FilterSelect
      className={styles.filter}
      label="직군"
      value={part}
      options={options}
      labels={labels}
      onChange={onPartChange}
    />
  );
}

function AttendanceLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.description}>{description}</p>
      {children}
    </main>
  );
}

export function AttendanceSessionsPage(props: FilterProps<AttendanceSessionPart>) {
  return (
    <AttendanceLayout title="출석부" description="출석을 확인할 세션을 선택합니다.">
      <PartFilter
        {...props}
        options={['all', ...attendanceSessionPartSchema.options.filter((part) => part !== 'all')]}
        allLabel="모든 세션"
      />
      <AttendanceQueryBoundary
        fallback={<output>세션 목록을 불러오는 중입니다.</output>}
        errorMessage="세션 목록을 불러오지 못했습니다."
        resetKey="attendance-sessions"
      >
        <AttendanceSessionsData />
      </AttendanceQueryBoundary>
    </AttendanceLayout>
  );
}

/**
 * 세션별 출석부 화면입니다. 검색 조건은 URL이 소유하며, 바뀐 항목만 `onSearchChange`로 전달합니다.
 * 이름 입력처럼 연속으로 바뀌는 값은 `replace`로 브라우저 기록을 교체하도록 요청합니다.
 */
export function SessionAttendancePage({
  sessionId,
  search,
  onSearchChange,
}: {
  sessionId: string;
  search: SessionAttendanceSearch;
  onSearchChange: SessionAttendanceSearchChange;
}) {
  return (
    <AttendanceLayout title="세션별 출석부" description="선택한 세션의 직군별 출석을 확인합니다.">
      <p className={styles.description}>세션 ID: {sessionId}</p>
      <Link className={styles.backLink} to="/attendance" search={{}}>
        세션 목록으로 돌아가기
      </Link>
      <search className={styles.memberFilters} aria-label="회원 검색">
        <Field.Root>
          <Field.Header>
            <Field.Label>이름 검색</Field.Label>
          </Field.Header>
          <TextField.Root
            value={search.q}
            onValueChange={(q) => onSearchChange({ q }, { replace: true })}
          >
            <TextField.Input type="search" name="q" autoComplete="off" />
          </TextField.Root>
        </Field.Root>
        <FilterSelect
          label="직군"
          value={search.part}
          options={attendancePartSchema.options}
          labels={partLabels}
          onChange={(part) => onSearchChange({ part })}
        />
        {hasSessionAttendanceSearch(search) && (
          <ActionButton
            className={styles.resetButton}
            variant="neutralWeak"
            type="button"
            onClick={() => onSearchChange(sessionAttendanceSearchDefaults)}
          >
            검색 조건 초기화
          </ActionButton>
        )}
      </search>
      <SessionAttendanceContent
        sessionId={sessionId}
        search={search}
        onSearchChange={onSearchChange}
      />
    </AttendanceLayout>
  );
}

export function AttendanceScoresPage(props: FilterProps<AttendancePart>) {
  const labels = { ...partLabels, all: '모든 직군' };

  return (
    <AttendanceLayout title="출석 총점" description="직군별 출석 총점을 확인합니다.">
      <PartFilter {...props} options={attendancePartSchema.options} />
      <AttendanceQueryBoundary
        fallback={<output>회원 점수를 불러오는 중입니다.</output>}
        errorMessage="회원 점수를 불러오지 못했습니다."
        resetKey="attendance-member-scores"
      >
        <AttendanceScoresData part={props.part} emptyLabel={labels[props.part]} />
      </AttendanceQueryBoundary>
    </AttendanceLayout>
  );
}

function AttendanceSessionsData() {
  const { currentGeneration } = useAdminGeneration();
  const { data: sessions } = useSessionsQuery(currentGeneration.generationId);

  if (sessions.length === 0) {
    return <p className={styles.placeholder}>등록된 세션이 없습니다.</p>;
  }

  return (
    <ul className={styles.sessionList} aria-label="출석 세션 목록">
      {sessions.map((session) => (
        <li key={session.id}>
          <Link
            className={styles.sessionLink}
            to="/attendance/$sessionId"
            params={{ sessionId: session.id }}
            search={{ part: 'all' }}
          >
            <strong>{session.name}</strong>
            <span>
              {session.type === 'regular' ? '정규 세션' : '팀 세션'} ·{' '}
              {session.startDate.replaceAll('-', '.')} · {session.startTime}
            </span>
            <span>
              출석 {session.attendance.present}명 · 미정 {session.attendance.pending}명
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AttendanceScoresData({ part, emptyLabel }: { part: AttendancePart; emptyLabel: string }) {
  const { currentGeneration } = useAdminGeneration();
  const { data: scoresData } = useMemberScoresQuery(currentGeneration.generationId);
  const scores = filterMemberScores(scoresData, part);

  if (scores.length === 0) {
    return <p className={styles.placeholder}>{emptyLabel} 직군의 회원이 없습니다.</p>;
  }

  return (
    <div className={styles.scoreTableWrap}>
      <table className={styles.scoreTable} aria-label="회원 누적 점수">
        <thead>
          <tr>
            <th className={styles.scoreHeader} scope="col">
              회원
            </th>
            <th className={styles.scoreHeader} scope="col">
              직군
            </th>
            <th className={styles.scoreHeader} scope="col">
              총점
            </th>
            <th className={styles.scoreHeader} scope="col">
              근거
            </th>
          </tr>
        </thead>
        <tbody>
          {scores.map((score) => (
            <ScoreRow
              key={score.membershipId}
              score={score}
              generationId={currentGeneration.generationId}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function filterMemberScores(scores: readonly MemberScoreViewModel[], part: AttendancePart) {
  return scores.filter((score) => part === 'all' || score.part === part);
}

export function ScoreRow({
  score,
  generationId,
}: {
  score: MemberScoreViewModel;
  generationId?: number;
}) {
  if (generationId === undefined) {
    return <ScoreRowContent score={score} />;
  }

  return <ApiScoreRow score={score} generationId={generationId} />;
}

function ApiScoreRow({
  score,
  generationId,
}: {
  score: MemberScoreViewModel;
  generationId: number;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const detailQuery = useQuery({
    ...memberScoreDetailQueryOptions(generationId, score.membershipId),
    enabled: isOpen,
  });

  return (
    <ScoreRowContent
      score={score}
      detail={detailQuery.data}
      isLoading={isOpen && detailQuery.isPending}
      isError={isOpen && detailQuery.isError}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    />
  );
}

function ScoreRowContent({
  score,
  detail,
  isLoading = false,
  isError = false,
  onToggle,
}: {
  score: MemberScoreViewModel;
  detail?: Pick<MemberScoreViewModel, 'attendanceEntries' | 'adjustmentEntries' | 'totalScore'>;
  isLoading?: boolean;
  isError?: boolean;
  onToggle?: (event: SyntheticEvent<HTMLDetailsElement>) => void;
}) {
  const attendanceEntries = detail?.attendanceEntries ?? score.attendanceEntries;
  const adjustmentEntries = detail?.adjustmentEntries ?? score.adjustmentEntries;

  return (
    <tr>
      <th className={styles.scoreCell} scope="row">
        {score.name}
      </th>
      <td className={styles.scoreCell}>{score.part ?? '미지정'}</td>
      <td className={`${styles.scoreCell} ${score.warning ? styles.scoreWarning : ''}`}>
        <span className={styles.scoreValue}>
          {score.totalScore === null ? '계산 대기' : `${score.totalScore}점`}
        </span>
        {score.warning && <span> · 40점 미만</span>}
      </td>
      <td className={styles.scoreCell}>
        <details
          className={styles.scoreDetail}
          aria-label={`${score.name} 점수 근거`}
          onToggle={onToggle}
        >
          <summary className={styles.scoreDetailSummary}>상세 보기</summary>
          <ul className={styles.scoreDetailList}>
            {isLoading && (
              <li className={styles.scoreDetailItem}>상세 점수를 불러오는 중입니다.</li>
            )}
            {isError && (
              <li className={styles.scoreDetailItem} role="alert">
                상세 점수를 불러오지 못했습니다.
              </li>
            )}
            {!isLoading &&
              !isError &&
              attendanceEntries.map((entry) => (
                <li className={styles.scoreDetailItem} key={entry.sessionId}>
                  <span>{entry.title}</span>
                  <span>{entry.score.delta === null ? '확인 필요' : `${entry.score.delta}점`}</span>
                </li>
              ))}
            {!isLoading &&
              !isError &&
              adjustmentEntries.map((entry) => (
                <li className={styles.scoreDetailItem} key={entry.id}>
                  <span>{entry.description}</span>
                  <span>{entry.delta}점</span>
                </li>
              ))}
          </ul>
        </details>
      </td>
    </tr>
  );
}
