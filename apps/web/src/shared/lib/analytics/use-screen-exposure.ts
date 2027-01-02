/** 준비된 화면의 활성·전면 구간마다 허용된 이벤트를 기록한다. 데이터 갱신은 노출로 세지 않는다. */
import { useEffect, useEffectEvent, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useScreenActiveContext } from '../screen-activity';
import { captureAnalyticsEvent, type AnalyticsEvent } from './capture';
import { observeAppForeground } from './foreground';

/**
 * event가 null이면 준비되지 않은 화면이다. 함수로 전달하면 실제 노출 시점에 이벤트를 생성한다.
 * preserveOnNotReady는 재조회 오류 중에도 같은 활성·전면 구간의 기록을 유지한다.
 * 최신 입력을 사용하되 입력 갱신만으로 구독을 재연결하지 않으며 해제 시 구독을 정리한다.
 */
export function useScreenExposure(
  event: AnalyticsEvent | (() => AnalyticsEvent) | null,
  { preserveOnNotReady = false }: { preserveOnNotReady?: boolean } = {},
) {
  const queryClient = useQueryClient();
  const isScreenActive = useScreenActiveContext();
  const isReady = event !== null;
  const hasRecordedCurrentExposureRef = useRef(false);
  const handleAppForegroundChange = useEffectEvent((isAppForeground: boolean) => {
    if (!isAppForeground) {
      hasRecordedCurrentExposureRef.current = false;

      return;
    }

    if (!event || hasRecordedCurrentExposureRef.current) {
      return;
    }
    hasRecordedCurrentExposureRef.current = true;
    captureAnalyticsEvent(queryClient, typeof event === 'function' ? event() : event);
  });
  useEffect(() => {
    if (!isScreenActive || (!isReady && !preserveOnNotReady)) {
      hasRecordedCurrentExposureRef.current = false;

      return undefined;
    }

    return observeAppForeground(handleAppForegroundChange);
  }, [isScreenActive, isReady, preserveOnNotReady]);
}
