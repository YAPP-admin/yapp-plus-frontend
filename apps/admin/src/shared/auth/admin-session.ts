/** 브라우저 관리자 세션의 저장과 Staff SDK 인증 설정을 담당합니다. */
import { client } from '@yapp-plus/api/generated';

const ACCESS_TOKEN_KEY = 'yapp-plus-admin.access-token.v1';

function getBrowserStorage(): Storage | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** 브라우저에서 유효한 관리자 token을 읽고 저장소가 없거나 읽을 수 없으면 undefined를 반환합니다. */
export function readAdminAccessToken(): string | undefined {
  const storage = getBrowserStorage();

  if (!storage) {
    return undefined;
  }

  try {
    const token = storage.getItem(ACCESS_TOKEN_KEY);

    if (token === null || token.length === 0) {
      return undefined;
    }

    return token;
  } catch {
    return undefined;
  }
}

/** 비어 있지 않은 관리자 token을 브라우저에 저장하고 성공 여부를 반환합니다. */
export function saveAdminAccessToken(token: string): boolean {
  if (!token) {
    return false;
  }

  const storage = getBrowserStorage();

  if (!storage) {
    return false;
  }

  try {
    storage.setItem(ACCESS_TOKEN_KEY, token);

    return true;
  } catch {
    return false;
  }
}

/** 브라우저에 남은 관리자 access token을 삭제하고 삭제 성공 여부를 반환한다. */
export function clearAdminAccessToken(): boolean {
  const storage = getBrowserStorage();

  if (!storage) {
    return false;
  }

  try {
    storage.removeItem(ACCESS_TOKEN_KEY);

    return true;
  } catch {
    return false;
  }
}

/** Staff 인증 요청에만 요청 시점에 저장된 관리자 token을 제공하도록 SDK를 설정합니다. */
export function configureAdminApiClient(): void {
  client.setConfig({
    auth: (auth) => (auth.key === 'staffBearerAuth' ? readAdminAccessToken() : undefined),
  });
}
