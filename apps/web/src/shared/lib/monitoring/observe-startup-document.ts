/** 브리지 저장소와 웹 가시성 변화를 계측 트래커에 전달합니다. */
import { appLifecycleStateSchema, notificationOpenSchema } from '@yapp-plus/app-bridge';
import { getAppBridge } from '@yapp-plus/app-bridge/web';

type DocumentSnapshot = Readonly<{
  id: string | null;
  foreground: boolean;
  pendingPush: boolean;
}>;

/** 저장소를 읽을 수 없거나 문서가 떠나면 계측 구독을 폐기합니다. */
export function observeStartupDocument(
  receive: (snapshot: DocumentSnapshot) => void,
  close: () => void,
): () => void {
  let unsubscribe: (() => void) | undefined;
  const stop = () => {
    document.removeEventListener('visibilitychange', update);
    window.removeEventListener('pagehide', stopObservation);
    unsubscribe?.();
    unsubscribe = undefined;
  };
  function stopObservation() {
    stop();
    close();
  }
  function update() {
    try {
      const snapshot = getAppBridge().store.getState();
      const id = snapshot.startupDocumentId;
      receive({
        id: typeof id === 'string' && id.trim() ? id : null,
        foreground:
          document.visibilityState === 'visible' &&
          appLifecycleStateSchema.safeParse(snapshot.appLifecycleState).data === 'active',
        pendingPush: notificationOpenSchema.safeParse(snapshot.notificationOpen).success,
      });
    } catch {
      stopObservation();
    }
  }

  try {
    unsubscribe = getAppBridge().store.subscribe(update);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pagehide', stopObservation);
    update();
  } catch {
    stopObservation();
  }

  return stop;
}
