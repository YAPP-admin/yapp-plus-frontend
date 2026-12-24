/** 모바일 오류·진단 데이터에서 인증·본문·개인정보를 제거하고 원인·스택·배포 연결을 유지합니다. */
import type { Breadcrumb, Event, ReactNativeOptions } from '@sentry/react-native';

type EventHint = Parameters<NonNullable<ReactNativeOptions['beforeSend']>>[1];

/** 기존 APP_VARIANT의 공개 manifest 값으로 환경을 정하고 로컬·Expo Go·설정 누락은 수집하지 않습니다. */
export function readMonitoringConfig(input: {
  variant: unknown;
  dsn: unknown;
  development: boolean;
  expoGo: boolean;
}) {
  const { variant, dsn, development, expoGo } = input;
  if (development || expoGo || typeof dsn !== 'string' || !dsn.trim()) {
    return undefined;
  }
  if (variant !== 'dev' && variant !== 'production') {
    return undefined;
  }
  return { dsn: dsn.trim(), environment: variant === 'dev' ? 'development' : 'production' };
}

/** 4xx·취소·확인된 오프라인을 제외하며 서버 장애와 일반 코드 오류는 보존합니다. */
export function shouldReportError(error: unknown, online = true) {
  if (!(error instanceof Error)) {
    return true;
  }
  if (error.name === 'AbortError') {
    return false;
  }
  if ('status' in error && typeof error.status === 'number') {
    if (error.status >= 400 && error.status < 500) {
      return false;
    }
  }
  return online || !(error instanceof TypeError && error.message === 'Network request failed');
}

/** 메시지·코드 경로는 보존하고 알려진 민감 문자열과 URL query/hash만 치환합니다. */
export function scrubText(value: string | undefined): string | undefined {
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

/** native 셸의 네트워크 경로는 식별자·query를 보내지 않고 공통 경로로 표시합니다. */
export function normalizeUrl(value: string) {
  try {
    return new URL(value, 'https://monitoring.invalid').pathname === '/' ? '/' : '/api/:path';
  } catch {
    return '/api/:path';
  }
}

const SENSITIVE_ATTRIBUTE =
  /(?:^|[._-])(?:user|email|phone(?:number)?|account(?:number|holder)?|authorization|cookie|password|secret|(?:access|refresh|id)?[_-]?token|geo|latitude|longitude|headers?|body|requestBody|responseBody|photo|location)(?:[._-]|$)/i;
/** 측정값·새 진단 속성은 유지하고 사용자·인증·본문과 URL 식별자를 제거합니다. */
export function scrubAttributes<T>(values: Record<string, T> = {}): Record<string, T | string> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(
        ([key, value]) =>
          value !== undefined && (key === 'user.id' || !SENSITIVE_ATTRIBUTE.test(key)),
      )
      .map(([key, value]): [string, T | string] => {
        if (typeof value !== 'string') {
          return [key, value];
        }
        return [
          key,
          /(?:^|[._-])(?:url|from|to|screen|target|query|fragment)(?:[._-]|$)/i.test(key)
            ? normalizeUrl(value)
            : (scrubText(value) ?? ''),
        ];
      }),
  );
}

/** JS에서 정제된 breadcrumb만 native scope·Replay에 동기화되게 합니다. */
export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb.category === 'navigation') {
    const { from, to } = crumb.data ?? {};
    return {
      ...crumb,
      message: undefined,
      data: {
        from: typeof from === 'string' ? normalizeUrl(from) : undefined,
        to: typeof to === 'string' ? normalizeUrl(to) : undefined,
      },
    };
  }
  if (['fetch', 'xhr', 'http'].includes(crumb.category ?? '')) {
    const data: Record<string, unknown> = crumb.data ?? {};
    const { method, status_code, url } = data;
    return {
      ...crumb,
      message: undefined,
      data: {
        method,
        status_code,
        url: typeof url === 'string' ? normalizeUrl(url) : undefined,
      },
    };
  }
  return null;
}

/** span 시간·연결은 보존하며 native SDK가 사용하는 v1 span 필드를 정제합니다. */
export const scrubSpan: NonNullable<ReactNativeOptions['beforeSendSpan']> = (span) => ({
  ...span,
  description: /^(?:https?:|\/|(?:GET|POST|PUT|PATCH|DELETE) )/.test(span.description ?? '')
    ? normalizeUrl((span.description ?? '').replace(/^[A-Z]+ /, ''))
    : scrubText(span.description),
  data: scrubAttributes(span.data),
  links: span.links?.map((link) => ({ ...link, attributes: scrubAttributes(link.attributes) })),
});

/** 오류·transaction은 SDK 구조와 release/dist를 유지하고 민감한 필드만 정제합니다. */
export function scrubEvent<T extends Event>(event: T, hint?: EventHint): T | null {
  if (!shouldReportError(hint?.originalException, event.contexts?.device?.online !== false)) {
    return null;
  }
  if (hint) {
    hint.attachments = [];
  }
  event.user = event.user?.id === undefined ? undefined : { id: event.user.id };
  event.request = undefined;
  event.extra = undefined;
  event.logentry = undefined;
  event.fingerprint = event.fingerprint?.map((part) => scrubText(part) ?? '');
  event.message = scrubText(event.message);
  event.tags = scrubAttributes(event.tags);
  if (event.transaction) {
    event.transaction = /^(https?:|\/)/.test(event.transaction)
      ? normalizeUrl(event.transaction)
      : scrubText(event.transaction);
  }
  event.breadcrumbs = event.breadcrumbs?.map(scrubBreadcrumb).filter((crumb) => crumb !== null);
  event.contexts = Object.fromEntries(
    Object.entries(event.contexts ?? {}).filter(([key]) =>
      [
        'app',
        'device',
        'os',
        'runtime',
        'react_native',
        'trace',
        'profile',
        'replay',
        'ota_updates',
      ].includes(key),
    ),
  );
  for (const [key, context] of Object.entries(event.contexts)) {
    if (!context) {
      continue;
    }
    event.contexts[key] = Object.fromEntries(
      Object.entries(context)
        .filter(([field]) => !SENSITIVE_ATTRIBUTE.test(field))
        .map(([field, value]) => [field, typeof value === 'string' ? scrubText(value) : value]),
    );
  }
  if (event.contexts.device) {
    delete event.contexts.device.name;
    delete event.contexts.device.id;
    delete event.contexts.device.uuid;
  }
  event.exception?.values?.forEach((value) => {
    value.type = scrubText(value.type);
    value.value = scrubText(value.value);
    value.mechanism = value.mechanism && { ...value.mechanism, data: undefined };
    value.stacktrace?.frames?.forEach((frame) => {
      frame.function = scrubText(frame.function);
      frame.filename = scrubText(frame.filename);
      frame.abs_path = scrubText(frame.abs_path);
      frame.vars = undefined;
      frame.context_line = undefined;
      frame.pre_context = undefined;
      frame.post_context = undefined;
      frame.module_metadata = undefined;
    });
  });
  if (event.contexts.trace?.data) {
    event.contexts.trace.data = scrubAttributes(event.contexts.trace.data);
  }
  event.spans = event.spans?.map(scrubSpan);
  return event;
}

/** 명시적 로그의 진단 문구와 속성을 정제합니다. */
export const scrubLog: NonNullable<ReactNativeOptions['beforeSendLog']> = (log) => ({
  ...log,
  message: scrubText(log.message) ?? '',
  attributes: scrubAttributes(log.attributes),
});
