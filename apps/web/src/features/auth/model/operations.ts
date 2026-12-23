/** QueryClient 수명 안에서 인증 결과와 화면 callback의 유효성을 함께 관리합니다. */
import { CancelledError, type QueryClient } from '@tanstack/react-query';
import { AUTH_ERROR_CODE, type AuthResult } from '@yapp-plus/app-bridge';
import type { StartupAuthAttempt } from '@/shared/lib/monitoring/startup';
import { applyAccountBoundary } from './account';
import {
  QuerySessionUnauthorizedError,
  isAuthenticationError,
  isAuthenticationRequiredResult,
} from './auth-error';

export const nativeSessionQueryKey = ['native-auth', 'session'] as const;
export type AuthOperation = { generation: number; result?: AuthResult };
export type AuthOperationKind = 'authenticate' | 'signup' | 'logout' | 'withdraw';

/** 최초 자동 복원에서 결정한 화면과 수동 복구 전 실패 여부입니다. */
export type StartupAuthRestore = Readonly<{
  destination: 'pending' | 'home' | 'login' | 'excluded' | 'cancelled';
  hadFailure: boolean;
}>;

type OperationState = {
  generation: number;
  authenticating?: AuthOperation;
  restoreRequests: number;
  startupRestore: StartupAuthRestore;
  startupRestoreListeners: Set<() => void>;
};

export class AuthBusyError extends Error {
  constructor(public readonly generation: number) {
    super('인증이 진행 중입니다.');
  }
}

const states = new WeakMap<QueryClient, OperationState>();

/** QueryClient별로 세대를 격리해 서로 다른 앱·테스트의 인증 작업이 간섭하지 않게 합니다. */
const stateFor = (client: QueryClient): OperationState => {
  let state = states.get(client);

  if (!state) {
    state = {
      generation: 0,
      restoreRequests: 0,
      startupRestore: { destination: 'pending', hadFailure: false },
      startupRestoreListeners: new Set(),
    };
    states.set(client, state);
  }

  return state;
};

function updateStartupAuthRestore(state: OperationState, snapshot: StartupAuthRestore) {
  state.startupRestore = snapshot;

  for (const listener of state.startupRestoreListeners) {
    listener();
  }
}

/** 인증 결과가 그대로여도 수동 인증의 시작을 즉시 계측에 알립니다. */
export function subscribeStartupAuthRestore(client: QueryClient, listener: () => void) {
  const { startupRestoreListeners } = stateFor(client);
  startupRestoreListeners.add(listener);

  return () => {
    startupRestoreListeners.delete(listener);
  };
}

const unavailable: AuthResult = { status: 'UNAVAILABLE', code: 'OUTCOME_UNKNOWN', retryable: true };
const cancelled: AuthResult = { status: 'CANCELLED' };

const traceSessionApplied = (status: AuthResult['status']): void => {
  if (import.meta.env.DEV) {
    // oxlint-disable-next-line no-console -- 개발 WebView에서 세션 반영 여부만 확인합니다.
    console.info(`[auth-bridge] session ${status === 'SIGNED_IN' ? 'applied' : 'received'}`);
  }
};

/** 같은 세션의 갱신된 토큰을 이전 응답으로 되돌리는지 검사합니다. */
const isOlderSession = (client: QueryClient, result: AuthResult | undefined): boolean => {
  const current = client.getQueryData<AuthResult>(nativeSessionQueryKey);

  return (
    current?.status === 'SIGNED_IN' &&
    result?.status === 'SIGNED_IN' &&
    current.session.sessionId === result.session.sessionId &&
    current.session.tokenVersion > result.session.tokenVersion
  );
};

/** 새 인증 의도로 이전 작업과 조회를 무효화합니다. 중복 로그인·가입은 기존 작업을 유지합니다. */
export const beginAuthOperation = (client: QueryClient, kind: AuthOperationKind): AuthOperation => {
  const state = stateFor(client);
  const authenticating = kind === 'authenticate' || kind === 'signup';

  if (authenticating && state.authenticating?.generation === state.generation) {
    throw new AuthBusyError(state.generation);
  }

  const operation = { generation: ++state.generation };
  updateStartupAuthRestore(state, { ...state.startupRestore, destination: 'excluded' });

  if (authenticating) {
    state.authenticating = operation;
  }

  void client.cancelQueries({ queryKey: nativeSessionQueryKey });

  return operation;
};

/** 현재 인증 의도에 속하며 이미 반영된 토큰보다 오래되지 않은 작업인지 검사합니다. */
export const isCurrentAuthOperation = (
  client: QueryClient,
  operation: AuthOperation,
  result?: AuthResult,
): boolean =>
  stateFor(client).generation === operation.generation && !isOlderSession(client, result);

/** 최종 인증 실패를 기록합니다. 업무 cache 정리는 Provider가 보호 화면을 숨긴 뒤 수행합니다. */
export const markAuthRequired = (client: QueryClient): boolean => {
  const current = client.getQueryData<AuthResult>(nativeSessionQueryKey);

  if (current?.status !== 'SIGNED_IN') {
    return false;
  }

  // 진행 중인 세션 조회·갱신이 재인증 요구를 이전 로그인 상태로 되돌리지 못하게 합니다.
  const state = stateFor(client);
  state.generation += 1;
  updateStartupAuthRestore(state, { ...state.startupRestore, destination: 'excluded' });

  // 여기서 실패한 Suspense query를 제거하면 이전 인증 문맥이 같은 조회를 반복할 수 있습니다.
  client.setQueryData(nativeSessionQueryKey, {
    status: 'ERROR',
    code: AUTH_ERROR_CODE.authRequired,
    retryable: false,
  } satisfies AuthResult);

  return true;
};

/** 해당 요청의 최종 401만 처리하고 이전 계정의 응답은 현재 세션을 차단하지 않습니다. */
export const handleQueryAuthenticationError = (client: QueryClient, error: unknown): boolean => {
  const current = client.getQueryData<AuthResult>(nativeSessionQueryKey);

  return error instanceof QuerySessionUnauthorizedError &&
    current?.status === 'SIGNED_IN' &&
    current.session.userId === error.userId &&
    current.session.sessionId === error.sessionId
    ? markAuthRequired(client)
    : false;
};

/** 업무 Mutation은 토큰 재전송 경로가 없으므로 최종 401을 즉시 재인증 필요로 처리합니다. */
export const handleMutationAuthenticationError = (client: QueryClient, error: unknown): boolean =>
  isAuthenticationError(error) && markAuthRequired(client);

/** 유효한 결과만 cache에 반영합니다. 인증 확정 시 작업 도중 시작된 조회도 무효화합니다. */
export const applyAuthResult = (
  client: QueryClient,
  operation: AuthOperation,
  kind: AuthOperationKind,
  response: AuthResult | undefined,
): AuthResult | undefined => {
  if (!isCurrentAuthOperation(client, operation, response)) {
    return cancelled;
  }

  const result =
    kind === 'logout' && (!response || response.status === 'CANCELLED') ? unavailable : response;

  // 진행 상태는 mutation이 소유합니다. 서버 해제 실패로 로그인 cache를 지우지 않습니다.
  const localDeletionFailed = result?.status === 'ERROR' && result.code === 'STORAGE';
  const reviewRequired =
    client.getQueryData<AuthResult>(nativeSessionQueryKey)?.status === 'REVIEW_REQUIRED';

  if (
    kind === 'logout' &&
    result?.status !== 'SIGNED_OUT' &&
    result?.status !== 'WITHDRAWN' &&
    (!localDeletionFailed || reviewRequired)
  ) {
    return result;
  }

  if (
    result?.status === 'SIGNED_IN' ||
    result?.status === 'REVIEW_REQUIRED' ||
    result?.status === 'SIGNED_OUT' ||
    result?.status === 'WITHDRAWN'
  ) {
    // 작업 중 시작된 조회도 확정한 인증 결과를 덮지 못하게 합니다.
    operation.generation = ++stateFor(client).generation;
    void client.cancelQueries({ queryKey: nativeSessionQueryKey });
  }

  if (result && result.status !== 'CANCELLED') {
    applyAccountBoundary(client, result);
    client.setQueryData(nativeSessionQueryKey, result);
    traceSessionApplied(result.status);
  }

  return result;
};

/** 끝난 작업이 소유한 중복 인증 제한만 해제해 새 작업의 제한을 지우지 않습니다. */
export const finishAuthOperation = (
  client: QueryClient,
  operation: AuthOperation | undefined,
): void => {
  const state = stateFor(client);

  if (state.authenticating === operation) {
    state.authenticating = undefined;
  }
};

/** 조회 중 인증 의도가 바뀌면 결과를 폐기하고, 조회 불가를 실제 로그아웃과 구분합니다. */
export const readAuthSession = async (
  client: QueryClient,
  signal: AbortSignal,
  request: () => Promise<AuthResult | undefined>,
  onAcceptedResult?: (result: AuthResult) => void,
): Promise<AuthResult> => {
  const current = client.getQueryData<AuthResult>(nativeSessionQueryKey);

  if (isAuthenticationRequiredResult(current)) {
    return current;
  }
  const state = stateFor(client);
  const generation = state.generation;

  let result: AuthResult;

  try {
    result = (await request()) ?? unavailable;
  } catch {
    result = { status: 'UNAVAILABLE', code: 'TIMEOUT', retryable: true };
  }

  if (signal.aborted || state.generation !== generation) {
    throw new CancelledError({ silent: true });
  }

  if (isOlderSession(client, result)) {
    return client.getQueryData<AuthResult>(nativeSessionQueryKey) ?? unavailable;
  }

  applyAccountBoundary(client, result);
  onAcceptedResult?.(result);
  traceSessionApplied(result.status);

  return result;
};

/** 해당 문서의 자동 세션 복원만 대상으로 하며 업무 요청의 토큰 갱신은 포함하지 않습니다. */
export function restoreNativeSession(
  client: QueryClient,
  signal: AbortSignal,
  request: (attempt: StartupAuthAttempt) => Promise<AuthResult | undefined>,
): Promise<AuthResult> {
  const state = stateFor(client);

  return readAuthSession(
    client,
    signal,
    () => request(state.restoreRequests++ === 0 ? 'initial' : 'retry'),
    (result) => {
      if (state.startupRestore.destination !== 'pending') {
        return;
      }

      if (result.status === 'ERROR' || result.status === 'UNAVAILABLE') {
        updateStartupAuthRestore(state, { destination: 'pending', hadFailure: true });

        return;
      }

      if (result.status === 'AUTHENTICATING') {
        return;
      }
      let destination: StartupAuthRestore['destination'] = 'excluded';

      if (result.status === 'SIGNED_IN' && result.reviewTransition !== 'PENDING_TO_APPROVED') {
        destination = 'home';
      } else if (result.status === 'SIGNED_OUT') {
        destination = 'login';
      } else if (result.status === 'CANCELLED') {
        destination = 'cancelled';
      }
      updateStartupAuthRestore(state, { ...state.startupRestore, destination });
    },
  );
}

/** 취소되거나 뒤늦게 도착한 조회 결과를 제외한 자동 복원 판정을 읽습니다. */
export function getStartupAuthRestore(client: QueryClient): StartupAuthRestore {
  return stateFor(client).startupRestore;
}
