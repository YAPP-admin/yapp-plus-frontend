/** 뒤풀이 상세의 서버 정보를 표시하며 입력과 탐색은 호출자가 소유합니다. */
import { Grid, VStack } from '@seed-design/react';
import { Badge, Text } from '@yapp-plus/ui';
import type { ReactNode } from 'react';
import { koreanDateString } from '@/shared/lib/korean-date-time';
import { getDiningDeadline } from '../model/dining-model';
import type { useDiningDetail } from '../model/dining-query';
import {
  deadlineChip,
  deadlineChipClosed,
  description,
  detailHeader,
  detailInformation,
  detailTitle,
  informationRows,
  informationValue,
} from './dining-page.css';

/** 좌우 같은 너비의 열을 확보하고 제목을 일반 배치 흐름에서 가운데 표시합니다. */
export function DiningHeader({
  title,
  backButton,
  action,
}: {
  title: string;
  backButton: ReactNode;

  /** 제목 가운데 정렬을 유지하는 우측 탐색 액션입니다. */
  action?: ReactNode;
}) {
  return (
    <Grid as="header" columns="40px 1fr 40px" alignItems="center" className={detailHeader}>
      {backButton}
      <Text as="h1" textStyle="t6Bold" className={detailTitle}>
        {title}
      </Text>
      {action}
    </Grid>
  );
}

/** 서버 원본과 조회 완료 시각으로 뒤풀이 정보·마감 기한을 표시합니다. */
export function DiningPageFrame({
  dining,
  backButton,
  now,
  children,
  navigationTitle,
  showDeadlineBadge,
  settlementOpen = false,
  action,
  deadlineLabel = '조사 기한',
}: {
  /** 정산 개시 화면은 본문 바탕을 회색으로 유지합니다. */
  settlementOpen?: boolean;
  navigationTitle: string;
  showDeadlineBadge: boolean;
  dining: ReturnType<typeof useDiningDetail>['data'];
  backButton: ReactNode;
  now: number;
  children: ReactNode;

  /** 상세 화면 우측의 수정 진입점을 표시합니다. */
  action?: ReactNode;

  /** 배지 노출 여부와 독립적인 날짜 항목 이름입니다. */
  deadlineLabel?: string;
}) {
  const deadline = getDiningDeadline(Date.parse(dining.deadline), now);

  return (
    <VStack
      flexGrow={1}
      minHeight="full"
      width="full"
      bg={settlementOpen ? 'bg.layerBasement' : 'bg.layerDefault'}
    >
      <DiningHeader title={navigationTitle} backButton={backButton} action={action} />
      <VStack
        as="section"
        align="flex-start"
        gap="x2"
        className={detailInformation}
        aria-labelledby="dining-title"
      >
        {showDeadlineBadge && (
          <Badge
            variant="weak"
            tone="brand"
            className={[deadlineChip, deadline.status === 'closed' ? deadlineChipClosed : ''].join(
              ' ',
            )}
          >
            {deadline.label}
          </Badge>
        )}
        <Text as="h2" id="dining-title" textStyle="t8Bold">
          {dining.title}
        </Text>
        <Text as="p" textStyle={settlementOpen ? 't4Medium' : 't4Regular'} className={description}>
          {dining.content}
        </Text>
        <Grid as="dl" columns="80px 1fr" gap="x2" className={informationRows}>
          <Text as="dt" textStyle="t4Medium" color="fg.neutralSubtle">
            뒤풀이 날짜
          </Text>
          <Text as="dd" textStyle="t4Medium" className={informationValue}>
            {formatDiningDate(Date.parse(dining.startsAt))}
          </Text>
          <Text as="dt" textStyle="t4Medium" color="fg.neutralSubtle">
            {deadlineLabel}
          </Text>
          <Text as="dd" textStyle="t4Medium" className={informationValue}>
            {formatDiningDate(Date.parse(dining.deadline))}
          </Text>
        </Grid>
      </VStack>
      {children}
    </VStack>
  );
}

function formatDiningDate(timestamp: number) {
  return `${koreanDateString(timestamp).replaceAll('-', '.')} (${koreanWeekday(timestamp)}) ${koreanTime(timestamp)}`;
}

function koreanWeekday(timestamp: number) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(
    timestamp,
  );
}

function koreanTime(timestamp: number) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(timestamp);
}
