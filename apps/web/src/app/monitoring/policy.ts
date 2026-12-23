/** 회원 웹에서 Sentry를 활성화할 수 있는 배포 설정인지 확인하고 오류별 진단 정보를 구성합니다. */
import { ApiError } from '@yapp-plus/api';
import { isHTTPError } from 'ky';
import { getApiDiagnostic } from './api-errors';

/** 활성화 여부·필수 값·환경만 확인하며 불완전한 설정은 수집하지 않습니다. DSN 해석은 SDK에 맡깁니다. */
export function readWebMonitoringConfig(env: Record<string, unknown>) {
  const dsn = env.VITE_SENTRY_WEB_DSN;
  const environment = env.VITE_SENTRY_ENVIRONMENT;
  const release = env.VITE_SENTRY_RELEASE;

  if (
    env.VITE_SENTRY_ENABLED !== 'true' ||
    typeof dsn !== 'string' ||
    !dsn.trim() ||
    (environment !== 'development' && environment !== 'production') ||
    typeof release !== 'string' ||
    !release.trim()
  ) {
    return undefined;
  }

  return { dsn, environment, release };
}

/** 현재 오류에만 화면과 API 진단을 연결하고 SDK의 전역 scope는 변경하지 않습니다. */
export function webErrorContext(error: unknown) {
  const api = getApiDiagnostic(error);
  const screen = window.location.pathname;

  if (!api) {
    if (error instanceof ApiError) {
      return { tags: { screen, http_status: error.status } };
    }

    if (isHTTPError(error)) {
      return { tags: { screen, http_status: error.response.status } };
    }

    return { tags: { screen } };
  }

  return {
    tags: {
      screen,
      error_kind: api.kind,
      api_method: api.method,
      api_endpoint: api.endpoint,
      http_status: api.status,
    },
    contexts: { api },
    fingerprint: [
      api.kind === 'request' ? '{{ default }}' : api.kind,
      api.method,
      api.endpoint,
      String(api.status ?? 'unknown'),
    ],
  };
}
