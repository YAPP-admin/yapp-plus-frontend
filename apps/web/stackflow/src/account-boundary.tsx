import { activityGuardPlugin, redirect } from '@stackflow/plugin-activity-guard';
import { useFlow, type StackflowReactPlugin } from '@stackflow/react';
import { QueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, type ReactNode } from 'react';
import {
  AuthErrorBoundary,
  isAuthenticationRequiredResult,
  isNativeWebView,
  nativeSessionQueryOptions,
  NativeSessionRecovery,
  useNativeAuthSession,
} from '@/features/auth';

const publicActivities = new Set([
  'Login',
  'LoginError',
  'Error',
  'Signup',
  'SignupStatus',
  'SignupUnregistered',
  'NotFound',
]);

const developmentPublicActivities = new Set([
  'MoimPreview',
  'StudyDetailPreview',
  'StudyCertComposePreview',
  'StudyCertDetailPreview',
  'StudyCertEditPreview',

  'DevRoutes',
  'DiningSettlementPreview',
  'HomeDiningPreview',
]);

/** 개발 전용 경로는 WebView 인증 상태와 무관하게 fixture 화면을 확인할 수 있다. */
export const isPublicActivity = (name: string): boolean =>
  publicActivities.has(name) || (import.meta.env.DEV && developmentPublicActivities.has(name));

/** 첫 탐색에서 앱의 인증 캐시에 연결하고 이후 탐색마다 최신 세션을 확인합니다. */
export function nativeEntryGuard(
  client: QueryClient | 'initial-context',
  activities: readonly { name: string }[],
): StackflowReactPlugin {
  return () => {
    let queryClient = client === 'initial-context' ? undefined : client;
    const guard = activityGuardPlugin({
      guards: Object.fromEntries(
        activities
          .filter(({ name }) => !isPublicActivity(name))
          .map(({ name }) => [
            name,
            () => {
              const result = queryClient?.getQueryData(nativeSessionQueryOptions(true).queryKey);
              const signedOut =
                result?.status === 'SIGNED_OUT' ||
                result?.status === 'WITHDRAWN' ||
                result?.status === 'SIGNUP_REQUIRED' ||
                isAuthenticationRequiredResult(result);

              if (isNativeWebView() && result?.status === 'REVIEW_REQUIRED') {
                return redirect(result.reviewStatus === 'PENDING' ? 'SignupStatus' : 'Error', {});
              }

              return isNativeWebView() && signedOut ? redirect('Login', {}) : true;
            },
          ]),
      ),
    })();

    return {
      ...guard,
      overrideInitialEvents(args) {
        if (client === 'initial-context') {
          const context: unknown = args.initialContext;

          if (
            typeof context !== 'object' ||
            context === null ||
            !('queryClient' in context) ||
            !(context.queryClient instanceof QueryClient)
          ) {
            throw new Error('Stackflow 인증 가드에 앱의 QueryClient가 필요합니다.');
          }
          queryClient = context.queryClient;
        }

        return guard.overrideInitialEvents?.(args) ?? args.initialEvents;
      },
    };
  };
}

/** 공식 가드가 실행되지 않는 pop 복원과 조회 불가 상태에서도 보호 내용을 숨깁니다. */
export function accountBoundaryPlugin(): StackflowReactPlugin {
  return () => ({
    key: 'account-boundary',
    wrapActivity: ({ activity }) => (
      <AccountScreen activity={activity}>{activity.render()}</AccountScreen>
    ),
  });
}

function AccountScreen({
  activity,
  children,
}: {
  activity: { name: string; isTop: boolean };
  children: ReactNode;
}) {
  const { isNative, phase, reviewStatus, reviewTransition, session } = useNativeAuthSession();
  const protectedScreen = !isPublicActivity(activity.name);
  const invalidStatusScreen =
    isNative &&
    activity.name === 'SignupStatus' &&
    !(phase === 'REVIEW_REQUIRED' && reviewStatus === 'PENDING');
  const blocked = invalidStatusScreen || (isNative && protectedScreen && phase !== 'SIGNED_IN');
  const flow = useFlow();

  useEffect(() => {
    if (!blocked || !activity.isTop) {
      return;
    }

    // 직접 URL·history 복원에서도 실제 대기 상태만 대기 화면을 볼 수 있습니다.
    if (invalidStatusScreen) {
      if (phase === 'LOADING') {
        return;
      }

      if (phase === 'SIGNED_IN') {
        if (reviewTransition === 'PENDING_TO_APPROVED') {
          flow.replace('SignupComplete', {});
        } else {
          flow.replace('Tabs', { initialTab: 'home' });
        }
      } else {
        flow.replace(phase === 'REVIEW_REQUIRED' ? 'Error' : 'Login', {});
      }

      return;
    }

    if (phase === 'REVIEW_REQUIRED') {
      flow.replace(reviewStatus === 'PENDING' ? 'SignupStatus' : 'Error', {});

      return;
    }

    if (phase === 'SIGNED_OUT' || phase === 'AUTH_REQUIRED') {
      flow.replace('Login', {});
    }
  }, [blocked, invalidStatusScreen, activity.isTop, phase, reviewStatus, reviewTransition, flow]);

  if (isNative && phase === 'UNAVAILABLE' && protectedScreen) {
    return activity.isTop ? (
      <NativeSessionRecovery onGoToLogin={() => flow.replace('Login', {})} />
    ) : null;
  }

  if (blocked) {
    return null;
  }

  // 직접 진입의 부모 Login은 현재 화면의 로그인 버튼과 중복 노출하지 않습니다.
  if (isNative && activity.name === 'Login' && !activity.isTop) {
    return null;
  }

  // Stack은 유지하고 계정이 바뀐 보호 화면의 로컬 상태만 초기화합니다.
  return protectedScreen ? (
    <Fragment key={JSON.stringify([session?.userId, session?.sessionId])}>
      <AuthErrorBoundary>{children}</AuthErrorBoundary>
    </Fragment>
  ) : (
    children
  );
}
