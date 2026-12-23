/** 서버가 제공한 KST 종료 날짜를 일정 표시와 종료 판정에서 공유합니다. */
import type { CurrentGenerationSessionItemResponse } from '@yapp-plus/api/generated';
import { koreanTimestamp, nextKoreanMidnight } from '@/shared/lib/korean-date-time';

/** 시간의 대소 관계로 날짜를 추정하지 않고 응답의 실제 종료일을 사용합니다. */
export function getScheduleTiming(
  session: Pick<CurrentGenerationSessionItemResponse, 'date' | 'endDate' | 'endTime'>,
) {
  const endDate = session.endDate;
  const endsNextDay = koreanTimestamp(endDate) === nextKoreanMidnight(session.date);

  return { endsNextDay, endDate, endsAt: koreanTimestamp(endDate, session.endTime) };
}
