/** Stackflow의 실제 최초 목적지와 화면에서 렌더링한 핵심 콘텐츠를 시작 계측에 연결합니다. */
import { useStack, type StackflowReactPlugin } from '@stackflow/react';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useNativeAuthSession } from '@/features/auth';
import { staticContentEnabled } from '@/features/static-content';
import { useScreenReady } from '@/shared/lib/monitoring/use-screen-ready';
import {
  StartupContentPublisherContext,
  type StartupContent,
} from '@/shared/lib/monitoring/startup-content';

import { isPublicActivity } from './account-boundary';

type Content = { activityId: string; status: StartupContent };
const StartupContentContext = createContext<((content: Content) => () => void) | null>(null);

/** 현재 최상위 화면의 콘텐츠만 계측에 연결합니다. */
export function StartupContentScope({
  activityId,
  active,
  children,
}: {
  activityId: string;
  active: boolean;
  children: ReactNode;
}) {
  const publish = useContext(StartupContentContext);
  const publishContent = useCallback(
    (status: StartupContent) => publish?.({ activityId, status }) ?? (() => {}),
    [activityId, publish],
  );

  return (
    <StartupContentPublisherContext value={active && publish ? publishContent : undefined}>
      {children}
    </StartupContentPublisherContext>
  );
}

/** 인증 Provider 안의 Stack 수명 동안 문서당 하나의 준비 신호만 허용합니다. */
export function startupScreenPlugin(): StackflowReactPlugin {
  return () => ({
    key: 'startup-screen',
    wrapStack: ({ stack }) => <StartupScreen>{stack.render()}</StartupScreen>,
  });
}

function StartupScreen({ children }: { children: ReactNode }) {
  const { isNative } = useNativeAuthSession();

  return isNative && 'ReactNativeWebView' in window ? (
    <NativeStartupScreen>{children}</NativeStartupScreen>
  ) : (
    children
  );
}

function NativeStartupScreen({ children }: { children: ReactNode }) {
  const { startupRestore, phase, isRecovering } = useNativeAuthSession();
  const { activities, globalTransitionState } = useStack();
  const top = activities.find((activity) => activity.isTop);
  const [content, setContent] = useState<Content | null>(null);
  const { destination, hadFailure } = startupRestore;
  const step = top?.steps.filter((item) => item.id !== top.id).at(-1);
  const tab = step?.params.initialTab ?? top?.params.initialTab ?? 'home';
  const home = top?.name === 'Tabs' && tab === 'home' && !top.params.imageId;
  const login = top?.name === 'Login' && top.params.error !== 'true';
  const demo =
    home &&
    (staticContentEnabled() ||
      (import.meta.env.DEV &&
        import.meta.env.VITE_API_MOCKING === 'true' &&
        (top.params.session != null || top.params.attendance != null)));
  const redirectsAfterRestore =
    top &&
    (top.name === 'SignupStatus' ||
      (destination === 'home' && top.name === 'Login') ||
      (destination === 'login' && !isPublicActivity(top.name)));
  const otherDestination =
    !!top &&
    !redirectsAfterRestore &&
    ((destination === 'home' && !home) || (destination === 'login' && !login));
  const excluded = demo || otherDestination || destination === 'excluded';

  let screen: 'home' | 'login' | null = null;

  if (destination === 'home' && phase === 'SIGNED_IN' && home) {
    screen = 'home';
  } else if (destination === 'login' && phase === 'SIGNED_OUT' && login) {
    screen = 'login';
  }
  let outcome: 'cancelled' | 'excluded' | undefined;

  if (destination === 'cancelled') {
    outcome = 'cancelled';
  } else if (excluded) {
    outcome = 'excluded';
  }
  const settled =
    top?.isActive &&
    top.transitionState === 'enter-done' &&
    globalTransitionState === 'idle' &&
    !isRecovering;
  const status = content?.activityId === top?.id ? content?.status : undefined;
  useScreenReady({
    screen: settled && status === 'ready' ? screen : null,
    issueStage:
      screen ?? (destination === 'home' || destination === 'login' ? destination : 'auth'),
    authFailed: hadFailure,
    contentFailed: screen === 'home' && status === 'failed',
    outcome,
  });

  const [publish] = useState(() => (next: Content) => {
    setContent(next);

    return () => setContent((current) => (current === next ? null : current));
  });

  return <StartupContentContext value={publish}>{children}</StartupContentContext>;
}
