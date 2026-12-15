'use client';

import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { staticContentEnabled } from '@/features/static-content';

import { useThrowQueryError } from '@/shared/lib/query-error-policy';
import { useRefetchOnScreenReturn } from '@/shared/lib/screen-activity';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Suspense } from 'react';
import { List, VStack } from '@seed-design/react';
import { useNativeAuthSession } from '@/features/auth';
import { formatKoreanTime, koreanTimestamp } from '@/shared/lib/korean-date-time';
import { scheduleQueryOptions } from '../model/schedule-query';
import { getScheduleTiming } from '../model/schedule-timing';
import { list, srOnly } from './schedule-page.css';
import { ScheduleEmpty } from './schedule-empty';
import { ScheduleItem } from './schedule-item';
import { ScheduleErrorBoundary } from './schedule-error-boundary';
import { ScheduleLoading } from './schedule-loading';

const KOREAN_WEEKDAY = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  weekday: 'short',
});

export function SchedulePage() {
  const { phase } = useNativeAuthSession();
  const canQuery =
    staticContentEnabled() ||
    phase === 'SIGNED_IN' ||
    (phase === 'BROWSER' && import.meta.env.DEV && import.meta.env.VITE_API_MOCKING === 'true');
  return (
    <VStack as="main" width="full" maxWidth="480px" mx="auto" minHeight="100%" bg="bg.layerDefault">
      <h1 className={srOnly} data-analytics-public>
        일정
      </h1>
      <VStack width="full" flexGrow={1}>
        {canQuery ? (
          <ScheduleErrorBoundary>
            <VStack width="full" pt="x2_5" px="x5" pb="x10">
              <Suspense fallback={<ScheduleLoading />}>
                <ScheduleList />
              </Suspense>
            </VStack>
          </ScheduleErrorBoundary>
        ) : (
          <output>일정은 YAPP+ 앱에 로그인한 후 확인할 수 있어요.</output>
        )}
      </VStack>
    </VStack>
  );
}

function ScheduleList() {
  const { apiOptions } = useNativeAuthSession();
  const query = useSuspenseQuery(scheduleQueryOptions(apiOptions));

  useRefetchOnScreenReturn(query);
  useThrowQueryError(query);
  const { data, dataUpdatedAt } = query;
  useScreenExposure({ name: 'schedule_tab_viewed' });
  return (
    <>
      {data.sessions.length ? (
        <List.Root className={list} aria-label="세션 일정 목록">
          {data.sessions.map((session) => {
            const timing = getScheduleTiming(session);
            const endDateLabel = formatScheduleEndDate(session.date, timing);
            return (
              <li key={String(session.sessionId)}>
                <ScheduleItem
                  title={session.name}
                  date={`${Number(session.date.slice(5, 7))}.${Number(session.date.slice(8))} (${KOREAN_WEEKDAY.format(koreanTimestamp(session.date))})`}
                  location={session.location ?? '-'}
                  time={`${formatKoreanTime(session.startTime)} ~ ${endDateLabel}${formatKoreanTime(session.endTime)}`}
                  chipText={session.type === 'REGULAR' ? '정규 세션' : undefined}
                  isPast={timing.endsAt <= dataUpdatedAt}
                />
              </li>
            );
          })}
        </List.Root>
      ) : (
        <ScheduleEmpty />
      )}
    </>
  );
}

function formatScheduleEndDate(
  startDate: string,
  { endDate, endsNextDay }: ReturnType<typeof getScheduleTiming>,
) {
  if (endDate === startDate) {
    return '';
  }
  return endsNextDay ? '다음 날 ' : `${Number(endDate.slice(5, 7))}.${Number(endDate.slice(8))} `;
}
