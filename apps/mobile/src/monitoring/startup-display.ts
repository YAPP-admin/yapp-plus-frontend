/** 최초 표시 준비 결과를 보관하고 화면에 변경을 알립니다. */

/** 준비 값은 한 번만 true로 전환되며 이후 연결된 화면에서도 읽을 수 있습니다. */
export function createStartupDisplayStore() {
  let ready = false;
  const listeners = new Set<() => void>();

  return {
    /** 구독 알림에 앞서 준비 값을 확정합니다. */
    markReady: () => {
      if (ready) {
        return;
      }
      ready = true;
      for (const listener of listeners) {
        listener();
      }
    },
    /** 현재 준비 값을 반환합니다. */
    getSnapshot: () => ready,
    /** 값이 변경되면 알리고 구독 해제 함수를 반환합니다. */
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** WebView가 다시 마운트돼도 동일한 RN 실행의 준비 값을 유지합니다. */
export const startupDisplay = createStartupDisplayStore();
