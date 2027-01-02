/** 준비된 홈의 활성·전면 구간마다 노출을 기록한다. 조회 갱신은 새 노출로 세지 않는다. */
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';

type HomeExposureInput = Pick<
  CurrentWeekSessionDetailResponse,
  'attendanceStatus' | 'type' | 'date'
>;
type HomeViewedEvent = {
  name: 'home_viewed';
  properties:
    | { session_state: 'NO_SESSION'; session_type?: never; days_to_session?: never }
    | {
        session_state: HomeExposureInput['attendanceStatus'];
        session_type: HomeExposureInput['type'];
        days_to_session?: number;
      };
};

/** 노출 시점의 한국 달력 날짜를 기준으로 계산하며 세션이 없으면 유형과 날짜를 생략합니다. */
export function createHomeViewedEvent(
  session: HomeExposureInput | null,
  now: number,
): HomeViewedEvent {
  if (!session) {
    return { name: 'home_viewed', properties: { session_state: 'NO_SESSION' } };
  }
  const properties = { session_state: session.attendanceStatus, session_type: session.type };

  try {
    const days =
      (koreanTimestamp(session.date) - koreanTimestamp(koreanDateString(now))) / 86_400_000;

    return {
      name: 'home_viewed',
      properties: { ...properties, days_to_session: days },
    };
  } catch {
    return { name: 'home_viewed', properties };
  }
}

/** 실제 노출 시점에 홈 전용 속성을 계산하고 공통 화면 노출 정책을 사용한다. */
export function useHomeExposure(session: HomeExposureInput | null) {
  useScreenExposure(() => createHomeViewedEvent(session, Date.now()));
}
