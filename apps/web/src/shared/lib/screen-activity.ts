/** 화면 활성 상태만 전달해 조회 코드가 Stackflow 구현에 의존하지 않게 합니다. */
import type { QueryObserverResult } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useEffectEvent, useRef } from 'react';

/** 화면 셸이 제공하는 활성 상태입니다. 셸 밖의 단독 화면은 활성 상태로 취급합니다. */
export const ScreenActiveContext = createContext(true);

/** 앱 셸에서 제공하는 전면 상태입니다. 단독 화면은 웹 기본 활성 정책을 유지합니다. */
export const AppForegroundContext = createContext(true);

/** 분석용 화면 노출 판단입니다. 기존 조회 갱신 정책과 별도로 전면 상태를 합성합니다. */
export function useScreenForeground(): boolean {
  const active = useContext(ScreenActiveContext);
  const foreground = useContext(AppForegroundContext);
  return active && foreground;
}

/** 화면 셸의 활성 상태를 읽는다. Provider 밖에서는 활성 상태를 반환한다. */
export function useScreenActiveContext() {
  return useContext(ScreenActiveContext);
}

/**
 * 마운트가 유지된 탭·상세 탐색에서 돌아오면 stale 조회를 갱신합니다.
 * 최초 진입은 React Query에 맡기며, 복귀 요청은 진행 중인 조회와 공유합니다.
 * always를 지정한 화면은 캐시 신선도와 관계없이 복귀 때 갱신합니다.
 */
export function useRefetchOnScreenReturn(
  query: Pick<QueryObserverResult<unknown, unknown>, 'isStale' | 'refetch'>,
  mode: 'stale' | 'always' = 'stale',
) {
  const active = useScreenActiveContext();
  const wasActive = useRef(active);
  const refetchOnReturn = useEffectEvent(() => {
    if (mode === 'always' || query.isStale) {
      void query.refetch({ cancelRefetch: false });
    }
  });

  useEffect(() => {
    const returned = active && !wasActive.current;
    wasActive.current = active;
    if (returned) {
      refetchOnReturn();
    }
  }, [active]);
}
