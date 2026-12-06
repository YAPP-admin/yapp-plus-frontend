/** 준비된 홈의 활성·전면 구간마다 노출을 기록한다. 조회 갱신은 새 노출로 세지 않는다. */
import { useEffect, useEffectEvent, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';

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

/** 준비된 홈의 활성 상태에 따라 전면 구독을 관리한다. 노출 여부는 렌더링에 사용하지 않는다. */
export function useHomeExposure(session: CurrentWeekSessionDetailResponse | null) {
  const queryClient = useQueryClient();
  const isHomeActive = useScreenActiveContext();
  const hasRecordedCurrentExposure = useRef(false);
  const handleAppForegroundChange = useEffectEvent((isAppForeground: boolean) => {
    if (!isAppForeground) {
      hasRecordedCurrentExposure.current = false;
      return;
    }
    if (hasRecordedCurrentExposure.current) {
      return;
    }
    hasRecordedCurrentExposure.current = true;
    captureAnalyticsEvent(queryClient, {
      name: 'home_viewed',
      properties: getHomeViewedProperties(session),
    });
  });

  useEffect(() => {
    if (!isHomeActive) {
      hasRecordedCurrentExposure.current = false;
      return undefined;
    }
    return observeAppForeground(handleAppForegroundChange);
  }, [isHomeActive]);
}
