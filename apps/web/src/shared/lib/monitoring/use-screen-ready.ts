/** React commit의 준비 조건을 문서 수명의 계측 트래커에 연결합니다. */
import { useLayoutEffect, useRef } from 'react';
import { createScreenReadyTracker, type ScreenReadyCandidate } from './screen-ready-tracker';

/** 화면 준비 조건을 commit마다 갱신하고 언마운트 시 예약을 폐기합니다. */
export function useScreenReady({
  screen,
  issueStage,
  authFailed,
  contentFailed,
  outcome,
}: ScreenReadyCandidate) {
  const tracker = useRef<ReturnType<typeof createScreenReadyTracker> | null>(null);
  useLayoutEffect(() => {
    const observation = createScreenReadyTracker();
    tracker.current = observation;
    return () => {
      observation.close();
      tracker.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    tracker.current?.update({ screen, issueStage, authFailed, contentFailed, outcome });
  }, [screen, issueStage, authFailed, contentFailed, outcome]);
}
