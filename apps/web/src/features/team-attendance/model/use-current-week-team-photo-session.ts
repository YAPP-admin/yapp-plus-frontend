/** 홈과 목록에서 시작된 이번 주 팀 세션을 판정합니다. */
import { useEffect, useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import {
  koreanDateString,
  koreanTimestamp,
  nextKoreanMidnight,
} from '@/shared/lib/korean-date-time';
import { currentWeekQueryOptions } from './current-week-query';
import { useTeamAttendanceGalleryAccess } from './team-attendance-gallery';

/** 활성 화면에서 현재 세션을 확인하고 시작·주간 경계에 판정을 갱신합니다. */
export function useCurrentWeekTeamPhotoSession() {
  const { apiOptions } = useTeamAttendanceGalleryAccess();
  const week = useSuspenseQuery(currentWeekQueryOptions(apiOptions));
  const [now, setNow] = useState(Date.now);
  const session = week.data.session;
  const weekEnd = week.data.weekEndDate;
  const startsAt =
    session?.type === 'TEAM' && session.date >= week.data.weekStartDate && session.date <= weekEnd
      ? koreanTimestamp(session.date, session.startTime)
      : null;

  useEffect(() => {
    if (startsAt === null || !weekEnd) {
      return undefined;
    }
    const nextChange = now < startsAt ? startsAt : nextKoreanMidnight(weekEnd);

    if (nextChange <= now) {
      return undefined;
    }
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, nextChange - Date.now()));

    return () => window.clearTimeout(timer);
  }, [now, startsAt, weekEnd]);

  const today = koreanDateString(now);

  if (
    week.isError ||
    !session ||
    startsAt === null ||
    today < week.data.weekStartDate ||
    today > week.data.weekEndDate ||
    now < startsAt
  ) {
    return { sessionId: undefined, error: week.error, refetch: week.refetch };
  }

  return { sessionId: session.sessionId, error: week.error, refetch: week.refetch };
}
