/** 관리자의 설정·오류·진단 데이터를 정제하며 브라우저·Node·Worker가 같은 정책을 사용합니다. */
import type { Breadcrumb, ErrorEvent, EventHint } from '@sentry/cloudflare';
import { isHTTPError, isNetworkError } from 'ky';

const SCREEN_ROOTS = new Set([
  'login',
  'members',
  'sessions',
  'attendance',
  'notices',
  'notifications',
]);

/** 활성화 여부·필수 값·환경만 확인하며 불완전한 설정은 수집하지 않습니다. DSN 해석은 SDK에 맡깁니다. */
export function readMonitoringConfig(input: {
  enabled: unknown;
  dsn: unknown;
  environment: unknown;
  release: unknown;
}) {
  const { enabled, dsn, environment, release } = input;

  if (
    enabled !== 'true' ||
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
  if (error instanceof Response) {
    return error.status;
  }

  // Nitro 시작 모듈과 SSR 번들에는 같은 ApiError 클래스가 별도로 포함될 수 있습니다.
  if (
    error instanceof Error &&
    error.name === 'ApiError' &&
    'status' in error &&
    typeof error.status === 'number'
  ) {
    return error.status;
  }

  return isHTTPError(error) ? error.response.status : undefined;
}

/** 일반 4xx·취소와 확인된 브라우저 오프라인만 제외하고 서버 장애·코드 오류는 유지합니다. */
export function shouldReportError(error: unknown, online = true): boolean {
  const status = httpStatus(error);

  return (
    !(status !== undefined && status >= 400 && status < 500) &&
    !(error instanceof Error && error.name === 'AbortError') &&
    (online ||
      !(
        isNetworkError(error) ||
        (error instanceof TypeError &&
          [
            'Failed to fetch',
            'Load failed',
            'NetworkError when attempting to fetch resource.',
          ].includes(error.message))
      ))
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
export function createEventFilter(config: {
  environment: string;
  release: string;
  runtime: string;
  online?: () => boolean;
}) {
  return (event: ErrorEvent, hint: EventHint): ErrorEvent | null => {
    if (!shouldReportError(hint.originalException, config.online?.() ?? true)) {
      return null;
    }
    hint.attachments = [];
    const status = httpStatus(hint.originalException);
    const screen = normalizeMonitoringUrl(event.transaction ?? '/');

    return {
      ...event,
      user: event.user?.id === undefined ? undefined : { id: event.user.id },
      request: undefined,
      extra: undefined,
      breadcrumbs: event.breadcrumbs?.map(scrubBreadcrumb).filter((value) => value !== null),

      // 사용자 정의 context 대신 SDK의 비식별 실행 환경·trace 연결만 유지합니다.
      contexts: Object.fromEntries(
        Object.entries(event.contexts ?? {}).filter(([key]) =>
          ['browser', 'device', 'os', 'runtime', 'trace', 'profile'].includes(key),
        ),
      ),
      environment: config.environment,
      release: config.release,
      transaction: screen,
      message: scrubDiagnosticText(event.message),
      logentry: undefined,
      fingerprint: event.fingerprint?.map((value) => scrubDiagnosticText(value) ?? ''),
      tags: {
        ...scrubDiagnosticAttributes(event.tags),
        app: 'admin',
        runtime: config.runtime,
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

/** origin·query/hash·식별자를 제거하고 화면 경로 또는 API 공통 경로로 표시합니다. */
export function normalizeMonitoringUrl(value: string): string {
  try {
    const parts = new URL(value.replace(/^[A-Z]+ /, ''), 'https://monitoring.invalid').pathname
      .split('/')
      .filter((part) => Boolean(part) && !part.startsWith('_'));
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
export function scrubBreadcrumb(breadcrumb: Breadcrumb) {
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

const SENSITIVE_ATTRIBUTE =
  /(?:^|[._-])(?:user|email|phone(?:number)?|account(?:number|holder)?|authorization|cookie|password|secret|(?:access|refresh|id)?[_-]?token)(?:[._-]|$)|(?:^|[._-])(?:headers?|body|requestBody|responseBody)(?:[._-]|$)/i;

/** 내부 ID와 일반 진단 속성은 유지하고 인증·사용자·본문 속성만 제거합니다. */
export function scrubDiagnosticAttributes(attributes: object = {}) {
  return Object.fromEntries(
    Object.entries(attributes)
      .filter(([key]) => key === 'user.id' || !SENSITIVE_ATTRIBUTE.test(key))
      .map(([key, value]) => {
        if (typeof value !== 'string') {
          return [key, value];
        }
        const scrubbed = /(?:^|[._-])(?:url|from|to|screen)(?:[._-]|$)/i.test(key)
          ? normalizeMonitoringUrl(value)
          : scrubDiagnosticText(value);

        return [key, scrubbed];
      }),
  );
}
