/** 홈의 주간 달력과 정규 세션 결과를 같은 판정으로 표시한다. */
import { HStack, VisuallyHidden, VStack } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import type { ReactNode } from 'react';
import { Image } from '@/app/navigation/image';
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';
import type { WeeklyAttendanceSession } from '../model/weekly-attendance';
import * as styles from './home-page.css';

const resultStyles = {
  present: {
    label: '출석',
    button: '출석했어요!',
    badge: styles.calendarDateBadgeCompleted,
    strip: styles.calendarAttendanceLabel,
  },
  late: {
    label: '지각',
    button: '지각했어요',
    badge: styles.calendarDateBadgeLate,
    strip: styles.calendarLateLabel,
  },
  absent: {
    label: '결석',
    button: '결석했어요',
    badge: styles.calendarDateBadgeAbsent,
    strip: styles.calendarAbsenceLabel,
  },
};

const weekday = new Intl.DateTimeFormat('ko-KR', { weekday: 'short', timeZone: 'Asia/Seoul' });

function getDateClass(isToday: boolean, scheduled: boolean) {
  if (isToday) {
    return styles.calendarDateBadgeActive;
  }

  return scheduled ? styles.calendarDateBadgeScheduled : styles.calendarDateBadge;
}

/** 팀 사진과 정규 출석 전 동작은 부모가 제공하며, 정규 세션 결과가 있으면 재진입을 막는다. */
export function WeeklyAttendance({
  weekStartDate,
  today,
  session,
  children,
}: {
  weekStartDate: string;
  today: string;
  session: WeeklyAttendanceSession | null;
  children?: ReactNode;
}) {
  const start = koreanTimestamp(weekStartDate);
  const result = session?.result;

  return (
    <>
      <HStack className={styles.calendarWeek} aria-label="주간 일정" data-result={result}>
        {Array.from({ length: 7 }, (_, index) => {
          const timestamp = start + index * 86_400_000;
          const date = koreanDateString(timestamp);
          const scheduled = date === session?.date;
          const status = scheduled && result ? resultStyles[result] : null;
          const completed = scheduled && result === 'present';
          const label = completed ? '출석 완료' : (status?.label ?? '세션 예정');
          const dateLabel = scheduled ? `${date} ${label}` : date;

          return (
            <VStack key={date} className={styles.calendarDayItemWithStatus}>
              <span className={styles.calendarDayLabel}>{weekday.format(timestamp)}</span>
              <HStack align="center" justify="center" className={styles.calendarDateSlot}>
                <time
                  dateTime={date}
                  aria-current={date === today ? 'date' : undefined}
                  aria-label={dateLabel}
                  className={status?.badge ?? getDateClass(date === today, scheduled)}
                >
                  {completed ? (
                    <Image
                      src="/images/home/calendar-attendance-complete.svg"
                      alt=""
                      className={styles.calendarDateBadgeImage}
                    />
                  ) : null}
                  <span aria-hidden={status ? true : undefined}>{Number(date.slice(8))}</span>
                  {status ? <VisuallyHidden>{dateLabel}</VisuallyHidden> : null}
                </time>
              </HStack>
              <div className={styles.calendarAttendanceSlot} aria-hidden="true">
                {status ? (
                  <span className={status.strip} data-analytics-public={completed || undefined}>
                    {status.label}
                  </span>
                ) : null}
              </div>
            </VStack>
          );
        })}
      </HStack>
      {session?.type === 'REGULAR' && result ? (
        <ActionButton
          variant="neutralSolid"
          size="medium"
          className={styles.regularSessionButton}
          disabled
        >
          {resultStyles[result].button}
        </ActionButton>
      ) : (
        children
      )}
    </>
  );
}
