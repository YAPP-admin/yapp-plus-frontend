/** React 상태 없이 네이티브·웹 전면 변화를 구독합니다. 화면 활성 여부는 호출자가 합성합니다. */
import { appLifecycleStateSchema } from '@yapp-plus/app-bridge';
import { getAppBridge } from '@yapp-plus/app-bridge/web';

/** 세션 복구 이후 호출하며 최초 값과 변경된 값만 알립니다. 반환 함수는 모든 구독을 해제합니다. */
export function observeAppForeground(notify: (foreground: boolean) => void): () => void {
  const native = typeof window !== 'undefined' && 'ReactNativeWebView' in window;
  const store = native ? getAppBridge().store : undefined;
  let previous: boolean | undefined;
  const update = () => {
    const lifecycle = appLifecycleStateSchema.safeParse(store?.getState().appLifecycleState).data;
    const foreground =
      document.visibilityState === 'visible' &&
      lifecycle !== 'inactive' &&
      lifecycle !== 'background';

    if (previous !== foreground) {
      previous = foreground;
      notify(foreground);
    }
  };
  document.addEventListener('visibilitychange', update);
  const unsubscribe = store?.subscribe(update);
  update();

  return () => {
    document.removeEventListener('visibilitychange', update);
    unsubscribe?.();
  };
}
