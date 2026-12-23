/** 브라우저 기본 핀치 확대 여부를 구독합니다. */
import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', onChange);

  return () => viewport?.removeEventListener('resize', onChange);
}

/** 배율이 기본값을 넘을 때만 갱신하고 높이·위치 변화는 상태에 반영하지 않습니다. */
export function useVisualViewportZoomed() {
  return useSyncExternalStore(
    subscribe,
    () => (window.visualViewport?.scale ?? 1) > 1.01,
    () => false,
  );
}
