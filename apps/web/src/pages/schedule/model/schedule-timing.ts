/** 종료 날짜가 없는 회원 일정의 임시 날짜 계산을 표시와 종료 판정에서 공유합니다. */
import type { CurrentGenerationSessionItemResponse } from '@yapp-plus/api/generated';
import {
  koreanDateString,
  koreanTimestamp,
  nextKoreanMidnight,
} from '@/shared/lib/korean-date-time';

/** 검증·정규화된 KST 일정만 받습니다. 실제 endDate 계약 도입 시 다음 날 추정을 제거합니다. */
export function getScheduleTiming(
  session: Pick<CurrentGenerationSessionItemResponse, 'date' | 'startTime' | 'endTime'>,
) {
  const startsAt = koreanTimestamp(session.date, session.startTime);
  const sameDayEnd = koreanTimestamp(session.date, session.endTime);
  const endsNextDay = sameDayEnd < startsAt;
  const endDate = endsNextDay ? koreanDateString(nextKoreanMidnight(session.date)) : session.date;
  return { endsNextDay, endDate, endsAt: koreanTimestamp(endDate, session.endTime) };
}
