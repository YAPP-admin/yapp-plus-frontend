/** 코드 입력 DOM의 수명에 노출 추적을 연결합니다. 분석 때문에 React 상태를 갱신하지 않습니다. */
import { useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { CurrentWeekSessionDetailResponse } from '@yapp-plus/api/generated';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { createAttendanceCodeOpenedEvent } from './attendance-analytics';

/** 준비된 입력 폼의 ref로 사용합니다. 닫힐 때 제출 횟수를 초기화하고 detach 시 구독을 해제합니다. */
export function useAttendanceCodeExposure(
  session: CurrentWeekSessionDetailResponse | null,
  open: boolean,
  onClosed: () => void,
) {
  const client = useQueryClient();
  const screenActive = useScreenActiveContext();
  const recordedRef = useRef(false);

  return useCallback(
    (node: HTMLElement | null) => {
      if (!open) {
        recordedRef.current = false;
        onClosed();

        return () => {};
      }

      if (!node || !session || !screenActive) {
        return () => {};
      }

      return observeAppForeground((foreground) => {
        if (!foreground || recordedRef.current) {
          return;
        }
        recordedRef.current = true;
        captureAnalyticsEvent(client, createAttendanceCodeOpenedEvent(session, Date.now()));
      });
    },
    [client, onClosed, open, screenActive, session],
  );
}
