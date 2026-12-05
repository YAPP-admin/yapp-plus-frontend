/** Sentry 설정·예외·이벤트를 검증하고 제품의 민감한 데이터를 수집 경계에서 제거합니다. */
import type { ErrorEvent, EventHint } from '@sentry/react';
import { ApiError } from '@yapp-plus/api';
import { AUTH_ERROR_CODE } from '@yapp-plus/app-bridge';
import { isHTTPError, isNetworkError } from 'ky';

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

function scrubDiagnosticText(value: string | undefined): string | undefined {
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
    const status = httpStatus(hint.originalException);
    const [root, ...rest] = config.pathname().split('/').filter(Boolean);
    let screen = '/:screen';
    if (root === undefined) {
      screen = '/';
    } else if (SCREEN_ROOTS.has(root)) {
      screen = `/${root}${rest.length ? '/:detail' : ''}`;
    }
    return {
      ...event,
      user: undefined,
      request: undefined,
      extra: undefined,
      breadcrumbs: undefined,
      // 사용자 정의 context 대신 SDK의 비식별 실행 환경·trace 연결만 유지합니다.
      contexts: Object.fromEntries(
        Object.entries(event.contexts ?? {}).filter(([key]) =>
          ['browser', 'device', 'os', 'runtime', 'trace'].includes(key),
        ),
      ),
      environment: config.environment,
      release: config.release,
      transaction: screen,
      message: scrubDiagnosticText(event.message),
      logentry: undefined,
      fingerprint: event.fingerprint?.map((value) => scrubDiagnosticText(value) ?? ''),
      tags: {
        app: 'web',
        runtime: 'browser',
        screen,
        ...(status === undefined ? {} : { http_status: status }),
      },
      exception: event.exception && {
        ...event.exception,
        values: event.exception.values?.map((value) => ({
          ...value,
          type: scrubDiagnosticText(value.type),
          value: scrubDiagnosticText(value.value),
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
