/** 회식 목록·상세에서 사용하는 한국 날짜 기준 조사 마감 표시를 계산합니다. */
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';

/** 기한과 기준 시각은 epoch 밀리초입니다. 기한부터 마감이며, 남은 날짜는 한국 달력일로 셉니다. */
export function getDiningDeadline(surveyClosesAt: number, now: number) {
  if (now >= surveyClosesAt) {
    return { status: 'closed', label: '투표 마감' } as const;
  }

  // 남은 24시간 단위가 아니라 한국 날짜의 자정끼리 비교해 자정 직전에도 D-1을 유지합니다.
  const days =
    (koreanTimestamp(koreanDateString(surveyClosesAt)) - koreanTimestamp(koreanDateString(now))) /
    86_400_000;

  return { status: 'open', label: days === 0 ? 'D-day' : `D-${days}` } as const;
}

/** 시각은 화면 표시와 실제 노출이 각각 판정하는 시점에 맞춥니다. */
export function isDiningSurveyOpen(dining: { state: string; deadline: string }, now: number) {
  return dining.state === 'OPEN' && Date.parse(dining.deadline) > now;
}
