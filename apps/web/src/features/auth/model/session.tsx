/** WebView의 native 세션을 초기화하고 화면별 인증 결과를 공유하는 provider입니다. */

import type { AuthResult, AuthSession } from '@yapp-plus/app-bridge';
import { queryOptions, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { getNativeSession, isNativeWebView } from './native-auth';
import { nativeAuthClientOptions } from './native-auth-client';
import {
  getStartupAuthRestore,
  nativeSessionQueryKey,
  restoreNativeSession,
  subscribeStartupAuthRestore,
  type StartupAuthRestore,
} from './operations';
import { isAuthenticationRequiredResult } from './auth-error';
import { applyAccountBoundary } from './account';

export { nativeSessionQueryKey } from './operations';

export type NativeAuthSessionPhase =
  | 'BROWSER'
  | 'LOADING'
  | 'SIGNED_OUT'
  | 'SIGNED_IN'
  | 'REVIEW_REQUIRED'
  | 'AUTH_REQUIRED'
  | 'UNAVAILABLE';

type NativeAuthSessionContextValue = Readonly<{
  isNative: boolean;
  phase: NativeAuthSessionPhase;
  session?: AuthSession;
  reviewStatus?: 'PENDING' | 'REJECTED' | null;
  reviewTransition?: 'NONE' | 'PENDING_TO_APPROVED';
  apiOptions: ReturnType<typeof nativeAuthClientOptions>;
  unsupported: boolean;
  canRetry: boolean;
  isRecovering: boolean;

  /** 사용자가 시작한 인증이나 뒤늦은 복원 응답을 제외한 최초 실행 정보입니다. */
  startupRestore: StartupAuthRestore;
  retry: () => void;
}>;

const browserContext: NativeAuthSessionContextValue = {
  isNative: false,
  phase: 'BROWSER',
  apiOptions: nativeAuthClientOptions(),
  unsupported: false,
  canRetry: false,
  isRecovering: false,
  startupRestore: { destination: 'excluded', hadFailure: false },
  retry: () => {},
};

const NativeAuthSessionContext = createContext<NativeAuthSessionContextValue>(browserContext);

/** 로그인·가입 대기와 미지원에는 수동 재시도도 표시하지 않습니다. */
const canRecover = (result: AuthResult | undefined): boolean =>
  (result?.status === 'UNAVAILABLE' || result?.status === 'ERROR') &&
  result.code !== 'UNSUPPORTED' &&
  result.retryable;

/** 최초 세션 조회 뒤에는 사용자가 요청할 때만 다시 조회합니다.
 * 브라우저 여부는 provider 수명 동안 고정되며 인증 작업이 이 공용 키를 공유합니다.
 */
export const nativeSessionQueryOptions = (isNative: boolean) =>
  // oxlint-disable-next-line query/exhaustive-deps
  queryOptions<AuthResult>({
    queryKey: nativeSessionQueryKey,
    queryFn: async ({ client, signal }) => {
      if (!isNative) {
        return { status: 'SIGNED_OUT' } satisfies AuthResult;
      }

      return restoreNativeSession(client, signal, (attempt) => getNativeSession(attempt, signal));
    },
    retry: false,
    networkMode: 'always',
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

const resultToState = (
  result: AuthResult | undefined,
):
  | Readonly<{
      phase: NativeAuthSessionPhase;
      session?: AuthSession;
      reviewStatus?: 'PENDING' | 'REJECTED' | null;
      reviewTransition?: 'NONE' | 'PENDING_TO_APPROVED';
    }>
  | undefined => {
  if (!result) {
    return undefined;
  }

  switch (result.status) {
    case 'SIGNED_IN':
      return {
        phase: 'SIGNED_IN',
        session: result.session,
        reviewTransition: result.reviewTransition,
      };
    case 'SIGNUP_REQUIRED':
    case 'SIGNED_OUT':
    case 'WITHDRAWN':
      return { phase: 'SIGNED_OUT' };
    case 'REVIEW_REQUIRED':
      return { phase: 'REVIEW_REQUIRED', reviewStatus: result.reviewStatus };
    case 'ERROR':
      if (isAuthenticationRequiredResult(result)) {
        return { phase: 'AUTH_REQUIRED' };
      }

      return { phase: 'UNAVAILABLE' };
    case 'UNAVAILABLE':
      return { phase: 'UNAVAILABLE' };
    case 'AUTHENTICATING':
      return { phase: 'LOADING' };
    case 'CANCELLED':
      return undefined;
  }

  return undefined;
};

/**
 * 앱 전체 Suspense 경계 안에서 native 세션 복구를 완료한 뒤 화면을 노출합니다.
 * 브리지 timeout은 인증 불가 상태로 변환해 오류를 화면 정책으로 전달합니다.
 */
export function NativeAuthSessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [isNative] = useState(() => isNativeWebView());
  const query = useSuspenseQuery(nativeSessionQueryOptions(isNative));
  const startupRestore = useSyncExternalStore(
    useCallback((listener) => subscribeStartupAuthRestore(client, listener), [client]),
    () => getStartupAuthRestore(client),
  );
  const state = isNative
    ? (resultToState(query.data) ?? { phase: 'UNAVAILABLE' as const })
    : { phase: 'BROWSER' as const };

  useEffect(() => {
    // 보호 화면이 차단된 commit 뒤에 정리하며, 그 사이 새 인증이 반영됐다면 건드리지 않습니다.
    if (
      state.phase === 'AUTH_REQUIRED' &&
      client.getQueryData(nativeSessionQueryKey) === query.data
    ) {
      applyAccountBoundary(client, { status: 'SIGNED_OUT' });
    }
  }, [client, query.data, state.phase]);

  return (
    <NativeAuthSessionContext
      value={{
        isNative,
        phase: state.phase,
        session: state.session,
        reviewStatus: state.reviewStatus,
        reviewTransition: state.reviewTransition,
        apiOptions: nativeAuthClientOptions(state.session, client),
        unsupported:
          (query.data.status === 'UNAVAILABLE' || query.data.status === 'ERROR') &&
          query.data.code === 'UNSUPPORTED',
        canRetry: isNative && canRecover(query.data),
        isRecovering: query.isFetching,
        startupRestore: isNative ? startupRestore : browserContext.startupRestore,
        retry: () => {
          if (isNative && canRecover(query.data)) {
            void query.refetch().catch(() => {
              // 인증 작업이 조회를 취소한 경우 해당 작업의 결과를 기다립니다.
            });
          }
        },
      }}
    >
      {children}
    </NativeAuthSessionContext>
  );
}

/** 로그인·가입·계정 변경 화면이 native 세션 결과를 반영할 때 사용하는 상태입니다. */
export const useNativeAuthSession = (): NativeAuthSessionContextValue =>
  useContext(NativeAuthSessionContext);
