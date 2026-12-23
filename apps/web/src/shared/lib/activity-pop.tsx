/** Stackflow가 화면을 실제로 pop할 때만 해당 화면의 구독자에게 알립니다. */
import { useActivity, type StackflowReactPlugin } from '@stackflow/react';
import { createContext, useContext, useEffect, useEffectEvent } from 'react';

type Subscribe = (id: string, listener: () => void) => () => void;
const ActivityPopContext = createContext<Subscribe | null>(null);

/** 단계 이동과 화면 교체를 제외하고 헤더와 WebView 뒤로가기를 같은 경계에서 처리합니다. */
export function activityPopPlugin(): StackflowReactPlugin {
  return () => {
    const listeners = new Map<string, () => void>();
    const subscribe: Subscribe = (id, listener) => {
      listeners.set(id, listener);

      return () => listeners.delete(id);
    };

    return {
      key: 'activity-pop',
      wrapStack: ({ stack }) => (
        <ActivityPopContext value={subscribe}>{stack.render()}</ActivityPopContext>
      ),
      onPopped: ({ effect: { activity } }) => {
        if (activity.exitedBy?.name === 'Popped') {
          listeners.get(activity.id)?.();
        }
      },
    };
  };
}

/** 화면마다 하나의 종료 처리를 연결합니다. 단순 unmount는 구독만 해제합니다. */
export function useActivityPop(onPop: () => void) {
  const subscribe = useContext(ActivityPopContext);
  const id = useActivity()?.id;
  const notify = useEffectEvent(onPop);
  useEffect(() => (id ? subscribe?.(id, () => notify()) : undefined), [id, subscribe]);
}
