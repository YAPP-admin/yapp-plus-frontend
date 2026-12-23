import type { CreateClientConfig } from '@yapp-plus/api/generated';
import type { QueryClient } from '@tanstack/react-query';
import { markAuthRequired, nativeSessionQueryKey, readAuthSession } from './operations';
import { ApiError } from '@yapp-plus/api';
import type { AuthResult, AuthSession } from '@yapp-plus/app-bridge';
import ky from 'ky';
import { refreshNativeSession } from './native-auth';
import { QuerySessionUnauthorizedError, isAuthenticationRequiredResult } from './auth-error';

/** Provider가 제공하는 SDK 옵션입니다. 401 복구는 HTTP 응답 훅에서 한 번만 수행합니다. */
export const nativeAuthClientOptions = (session?: AuthSession, client?: QueryClient) => {
  return {
    auth: session?.accessToken,
    retry: session ? { limit: 1, shouldRetry: () => false } : 0,
    kyOptions: {
      // 오류 본문은 생성 SDK가 한 번만 읽고 throwOnError 정책에 따라 전달합니다.
      throwHttpErrors: false,
      hooks: {
        beforeRequest: [
          () => {
            // 화면 상태 반영이 늦어도 재인증 필요 이후에는 업무 요청을 보내지 않습니다.
            if (
              client &&
              isAuthenticationRequiredResult(client.getQueryData<AuthResult>(nativeSessionQueryKey))
            ) {
              throw new ApiError(401, undefined);
            }
          },
        ],
        afterResponse: [
          async ({ request, response, retryCount }) => {
            if (!session || response.status !== 401 || request.method !== 'GET') {
              return response;
            }
            request.signal.throwIfAborted();

            if (retryCount > 0) {
              // QueryCache의 오류 훅에서 처리해야 진행 중인 자기 조회를 취소하지 않습니다.
              throw new QuerySessionUnauthorizedError(session);
            }
            const refresh = async () => {
              const result = await refreshNativeSession({
                sessionId: session.sessionId,
                tokenVersion: session.tokenVersion,
              });

              // 다른 계정의 응답은 현재 요청의 인증 상태로 적용하지 않습니다.
              if (
                result?.status === 'SIGNED_IN' &&
                (result.session.userId !== session.userId ||
                  result.session.sessionId !== session.sessionId)
              ) {
                return { status: 'CANCELLED' as const };
              }

              return result;
            };
            const result = client
              ? await readAuthSession(client, request.signal, refresh)
              : await refresh();

            if (client && (result?.status === 'SIGNED_IN' || result?.status === 'SIGNED_OUT')) {
              client.setQueryData(nativeSessionQueryKey, result);
            }

            if (client && isAuthenticationRequiredResult(result)) {
              markAuthRequired(client);
            }
            request.signal.throwIfAborted();

            if (
              result?.status !== 'SIGNED_IN' ||
              result.session.userId !== session.userId ||
              result.session.sessionId !== session.sessionId ||
              result.session.tokenVersion < session.tokenVersion
            ) {
              if (client) {
                throw new QuerySessionUnauthorizedError(session);
              }

              return response;
            }
            const headers = new Headers(request.headers);
            headers.set('Authorization', `Bearer ${result.session.accessToken}`);

            return ky.retry({ request: new Request(request, { headers }), delay: 0 });
          },
        ],
      },
    },
  } satisfies ReturnType<CreateClientConfig>;
};
