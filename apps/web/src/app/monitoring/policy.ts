/** Sentry 설정·예외·이벤트를 검증하고 제품의 민감한 데이터를 수집 경계에서 제거합니다. */
import type { Breadcrumb, ErrorEvent, EventHint } from '@sentry/react';
import { ApiError } from '@yapp-plus/api';
import { AUTH_ERROR_CODE } from '@yapp-plus/app-bridge';
import { isHTTPError, isNetworkError } from 'ky';
import { getApiDiagnostic } from './api-errors';

const SCREEN_ROOTS = new Set([
  'schedule',
  'notices',
  'my',
  'dining',
  'attendance',
  'team-attendance',
  'alerts',
  'settings',
  'login',
  'signup',
  'error',
]);
const FETCH_FAILURES = new Set([
  'Failed to fetch',
  'Load failed',
  'NetworkError when attempting to fetch resource.',
]);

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

function httpStatus(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    return error.status;
  }
  return isHTTPError(error) ? error.response.status : undefined;
}

/** 오프라인으로 확인된 네트워크 실패만 제외하고 코드의 TypeError는 남깁니다. */
export function shouldReportWebError(error: unknown, online: boolean): boolean {
  const status = httpStatus(error);
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }
  if (typeof error === 'object' && error !== null) {
    if (
      ('name' in error && error.name === 'AbortError') ||
      ('status' in error && error.status === 'CANCELLED') ||
      ('status' in error &&
        error.status === 'ERROR' &&
        'code' in error &&
        error.code === AUTH_ERROR_CODE.authRequired)
    ) {
      return false;
    }
  }
  return (
    online ||
    !(isNetworkError(error) || (error instanceof TypeError && FETCH_FAILURES.has(error.message)))
  );
}

/** 진단 문구는 보존하고 URL 자격 증명·query/hash·알려진 민감값만 치환합니다. */
export function scrubDiagnosticText(value: string | undefined): string | undefined {
  return value
    ?.replace(
      /https?:\/\/[^\s"'<>]+/g,
      (url) => url.replace(/(https?:\/\/)[^/@\s]+@/i, '$1[Filtered]@').split(/[?#]/)[0] ?? url,
    )
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[Filtered]')
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [Filtered]')
    .replace(
      /\b(?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|password|secret|account|authorization|cookie)["']?\s*[:=]\s*["']?[^"'\s,;}]+/gi,
      '[Filtered]',
    )
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, '[Filtered]')
    .replace(/\b\d{2,6}-\d{2,6}-\d{3,8}\b/g, '[Filtered]');
}

function scrubCodeUrl(value: string | undefined): string | undefined {
  return scrubDiagnosticText(value?.split(/[?#]/)[0]);
}

/** SDK 이벤트를 보존하고 민감한 필드만 제거·정제합니다. 동일 객체 중복은 SDK가 처리합니다. */
export function createWebEventFilter(config: {
  environment: string;
  release: string;
  pathname: () => string;
  online: () => boolean;
}) {
  return (event: ErrorEvent, hint: EventHint): ErrorEvent | null => {
    if (!shouldReportWebError(hint.originalException, config.online())) {
      return null;
    }
    hint.attachments = [];
    const api = getApiDiagnostic(hint.originalException);
    const status = api?.status ?? httpStatus(hint.originalException);
    const screen = normalizeMonitoringUrl(config.pathname());
    return {
      ...event,
      user: event.user?.id === undefined ? undefined : { id: event.user.id },
      request: undefined,
      extra: undefined,
      breadcrumbs: event.breadcrumbs?.map(scrubWebBreadcrumb).filter((value) => value !== null),
      // SDK 실행 환경과 API 경계에서 추출한 진단 정보만 허용합니다.
      contexts: {
        ...Object.fromEntries(
          Object.entries(event.contexts ?? {}).filter(([key]) =>
            ['browser', 'device', 'os', 'runtime', 'trace', 'profile'].includes(key),
          ),
        ),
        ...(api ? { api } : {}),
      },
      environment: config.environment,
      release: config.release,
      transaction: screen,
      message: scrubDiagnosticText(event.message),
      logentry: undefined,
      fingerprint: api
        ? [
            api.kind === 'request' ? '{{ default }}' : api.kind,
            api.method,
            api.endpoint,
            String(api.status ?? 'unknown'),
          ]
        : event.fingerprint?.map((value) => scrubDiagnosticText(value) ?? ''),
      tags: {
        client_type: event.tags?.client_type,
        app: 'web',
        runtime: 'browser',
        screen,
        ...(api
          ? { error_kind: api.kind, api_method: api.method, api_endpoint: api.endpoint }
          : {}),
        ...(status === undefined ? {} : { http_status: status }),
      },
      exception: event.exception && {
        ...event.exception,
        values: event.exception.values?.map((value) => ({
          ...value,
          type: scrubDiagnosticText(value.type),
          value:
            (api?.kind === 'response_validation' || api?.kind === 'request_validation') &&
            value.type === 'ZodError'
              ? `API ${api?.kind === 'request_validation' ? '요청' : '응답'} 검증 실패`
              : scrubDiagnosticText(value.value),
          mechanism: value.mechanism && { ...value.mechanism, data: undefined, meta: undefined },
          stacktrace: value.stacktrace && {
            ...value.stacktrace,
            frames: value.stacktrace.frames?.map((frame) => ({
              ...frame,
              filename: scrubCodeUrl(frame.filename),
              abs_path: scrubCodeUrl(frame.abs_path),
              function: scrubDiagnosticText(frame.function),
              vars: undefined,
              context_line: undefined,
              pre_context: undefined,
              post_context: undefined,
              module_metadata: undefined,
            })),
          },
        })),
      },
      debug_meta: event.debug_meta && {
        ...event.debug_meta,
        images: event.debug_meta.images?.map((image) => ({
          ...image,
          code_file: scrubCodeUrl(image.code_file) ?? '',
        })),
      },
    };
  };
}

/** origin·query/hash·식별자를 제거하고 화면 경로 또는 API 공통 경로로 표시합니다. */
export function normalizeMonitoringUrl(value: string): string {
  try {
    const parts = new URL(value, 'https://monitoring.invalid').pathname.split('/').filter(Boolean);
    const [root, ...rest] = parts;
    if (root === 'api') {
      return '/api/:path';
    }
    if (!root) {
      return '/';
    }
    return SCREEN_ROOTS.has(root) ? `/${root}${rest.length ? '/:detail' : ''}` : '/:path';
  } catch {
    return '/:path';
  }
}

/** 네트워크·탐색 이력의 상태와 정규화 경로만 남기고 콘솔·DOM 원문은 제외합니다. */
export function scrubWebBreadcrumb(breadcrumb: Breadcrumb) {
  if (breadcrumb.category === 'navigation') {
    return {
      ...breadcrumb,
      message: undefined,
      data: Object.fromEntries(
        Object.entries(breadcrumb.data ?? {})
          .filter(([key, value]) => ['from', 'to'].includes(key) && typeof value === 'string')
          .map(([key, value]) => [key, normalizeMonitoringUrl(String(value))]),
      ),
    };
  }
  if (['fetch', 'xhr'].includes(breadcrumb.category ?? '')) {
    const data = breadcrumb.data ?? {};
    return {
      ...breadcrumb,
      message: undefined,
      data: {
        method:
          typeof data.method === 'string' &&
          /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(data.method)
            ? data.method
            : undefined,
        status_code:
          typeof data.status_code === 'number' && data.status_code >= 100 && data.status_code <= 599
            ? data.status_code
            : undefined,
        url: typeof data.url === 'string' ? normalizeMonitoringUrl(data.url) : undefined,
      },
    };
  }
  return null;
}
