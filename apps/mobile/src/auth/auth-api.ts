/** 생성 OpenAPI 함수의 제네릭 결과를 native 인증 흐름의 단순 계약으로 변환합니다. */

import {
  authenticateApple,
  authenticateGoogle,
  register1,
  renew,
  revoke,
  withdraw,
  type Options,
  type AuthenticateAppleData,
  type AuthenticateGoogleData,
  type Register1Data,
  type RenewData,
  type RevokeData,
  type WithdrawData,
  type AuthenticationResponse,
} from '@yapp-plus/api/generated';

import { toSessionTokens } from './credentials';
import type { RenewalResult, RevocationResult } from './session';

export type NativeAuthenticationApiResult = Readonly<{
  data?: AuthenticationResponse;
  error?: unknown;
  response?: Response;
}>;

export type WithdrawalResult =
  | { kind: 'success' }
  | {
      kind: 'failure';
      code: 'AUTH_REQUIRED' | 'SERVER' | 'NETWORK' | 'TIMEOUT' | 'OUTCOME_UNKNOWN';
    };

const authHttpStatus = { noContent: 204 } as const;

const transportFailure = (error: unknown): RenewalResult => ({
  kind: 'temporary-failure',
  reason: error instanceof Error && error.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK',
});

const interpretRenewalResponse = (
  result: NativeAuthenticationApiResult & { response?: Response },
): RenewalResult => {
  const status = result.response?.status;
  if (status === 401) {
    return { kind: 'invalid-session' };
  }
  if (status !== undefined && status >= 500) {
    return { kind: 'temporary-failure', reason: 'SERVER' };
  }
  if (status !== undefined && status >= 400) {
    return { kind: 'rejected' };
  }
  if (result.error !== undefined && status === undefined) {
    return transportFailure(result.error);
  }
  if (result.error !== undefined || status !== 200) {
    return { kind: 'invalid-response' };
  }
  const tokens = result.data ? toSessionTokens(result.data) : undefined;
  return tokens ? { kind: 'success', tokens } : { kind: 'invalid-response' };
};

export const nativeAuthApi = {
  authenticateApple: async (
    input: Options<AuthenticateAppleData, false>,
  ): Promise<NativeAuthenticationApiResult> => {
    const result = await authenticateApple({
      ...input,
      responseValidator: input.responseValidator,
      throwOnError: false,
      responseStyle: 'fields',
    });

    return result;
  },
  authenticateGoogle: async (
    input: Options<AuthenticateGoogleData, false>,
  ): Promise<NativeAuthenticationApiResult> => {
    const result = await authenticateGoogle({
      ...input,
      responseValidator: input.responseValidator,
      throwOnError: false,
      responseStyle: 'fields',
    });

    return result;
  },
  register: async (
    input: Options<Register1Data, false>,
  ): Promise<NativeAuthenticationApiResult> => {
    const result = await register1({
      ...input,
      responseValidator: input.responseValidator,
    });

    return result;
  },
  renew: async (input: Options<RenewData, false>): Promise<RenewalResult> => {
    try {
      const result = await renew({
        ...input,
        responseValidator: input.responseValidator,
        throwOnError: false,
        responseStyle: 'fields',
        timeout: 20_000,
        retry: 0,
      });
      return interpretRenewalResponse(result);
    } catch (error) {
      return transportFailure(error);
    }
  },
  revoke: async (input: Options<RevokeData, false>): Promise<RevocationResult> => {
    try {
      const result = await revoke({
        ...input,
        responseValidator: input.responseValidator,
        throwOnError: false,
        responseStyle: 'fields',
        timeout: 20_000,
        retry: 0,
      });
      return result.response?.status === authHttpStatus.noContent
        ? { ok: true }
        : { ok: false, code: result.response ? 'SERVER' : 'NETWORK' };
    } catch (error) {
      return {
        ok: false,
        code: error instanceof Error && error.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK',
      };
    }
  },
  withdraw: async (input: Options<WithdrawData, false>): Promise<WithdrawalResult> => {
    try {
      const result = await withdraw({
        ...input,
        responseValidator: input.responseValidator,
        throwOnError: false,
        responseStyle: 'fields',
        timeout: 20_000,
        retry: 0,
      });
      if (result.response?.status === authHttpStatus.noContent) {
        return { kind: 'success' };
      }
      if (result.response?.status === 401) {
        return { kind: 'failure', code: 'AUTH_REQUIRED' };
      }
      if (result.response) {
        return { kind: 'failure', code: 'SERVER' };
      }
      if (result.error !== undefined) {
        return {
          kind: 'failure',
          code:
            result.error instanceof Error && result.error.name === 'TimeoutError'
              ? 'TIMEOUT'
              : 'NETWORK',
        };
      }
      return { kind: 'failure', code: 'OUTCOME_UNKNOWN' };
    } catch (error) {
      return {
        kind: 'failure',
        code: error instanceof Error && error.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK',
      };
    }
  },
};
