/** 준비된 홈의 활성·전면 구간마다 노출을 기록한다. 조회 갱신은 새 노출로 세지 않는다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';

/** 세션 표시 상태와 한국 달력 날짜 차이만 반환한다. 세션이 없으면 유형·날짜는 생략한다. */
function getHomeViewedProperties(session: CurrentWeekSessionDetailResponse | null) {
  if (!session) {
    return { session_state: 'NO_SESSION' };
  }
  const sessionProperties = { session_state: session.attendanceStatus, session_type: session.type };
  try {
    return {
      ...sessionProperties,
      days_to_session:
        (koreanTimestamp(session.date) - koreanTimestamp(koreanDateString(Date.now()))) /
        86_400_000,
    };
  } catch {
    return sessionProperties;
  }
}

/** 실제 노출 시점에 홈 전용 속성을 계산하고 공통 화면 노출 정책을 사용한다. */
export function useHomeExposure(session: CurrentWeekSessionDetailResponse | null) {
  useScreenExposure(() => ({
    name: 'home_viewed',
    properties: getHomeViewedProperties(session),
  }));
}
