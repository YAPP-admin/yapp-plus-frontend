/** 세션 복구 뒤 연결된 브리지와 웹 visibility를 합성해 분석용 전면 상태를 제공합니다. */
import { appLifecycleStateSchema } from '@yapp-plus/app-bridge';
import { getAppBridge } from '@yapp-plus/app-bridge/web';
import { useSyncExternalStore, type ReactNode } from 'react';
import { useNativeAuthSession } from '@/features/auth';
import { AppForegroundContext } from '@/shared/lib/screen-activity';

const subscribeVisibility = (notify: () => void) => {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
};
const readVisibility = () => document.visibilityState === 'visible';
const readServerVisibility = () => false;

/** NativeAuthSessionProvider 안에서 사용해 초기 브리지 hydration 이후 저장소를 구독합니다. */
export function AppForegroundProvider({ children }: { children: ReactNode }) {
  const { isNative } = useNativeAuthSession();
  const visible = useSyncExternalStore(subscribeVisibility, readVisibility, readServerVisibility);
  const bridge = getAppBridge();
  const state = useSyncExternalStore(
    bridge.store.subscribe,
    bridge.store.getState,
    bridge.store.getState,
  );
  const lifecycle = isNative
    ? appLifecycleStateSchema.safeParse(state.appLifecycleState).data
    : undefined;
  const foreground = visible && lifecycle !== 'inactive' && lifecycle !== 'background';
  return <AppForegroundContext value={foreground}>{children}</AppForegroundContext>;
}
