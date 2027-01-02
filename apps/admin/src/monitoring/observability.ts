/** 오류와 별도로 전송되는 span·로그·Replay의 데이터 구조를 보존하면서 민감값을 정제합니다. */
import type * as Sentry from '@sentry/tanstackstart-react';
import type { CloudflareOptions } from '@sentry/cloudflare';
import { normalizeMonitoringUrl, scrubDiagnosticText, scrubDiagnosticAttributes } from './policy';

type Options = CloudflareOptions;

/** span의 측정값·연결 정보를 보존하면서 URL과 민감 속성을 정제합니다. */
export const scrubSpan: NonNullable<Options['beforeSendSpan']> = (span) => ({
  ...span,
  name: /^(?:https?:|\/|(?:GET|POST|PUT|PATCH|DELETE) )/.test(span.name)
    ? normalizeMonitoringUrl(span.name.replace(/^[A-Z]+ /, ''))
    : (scrubDiagnosticText(span.name) ?? ''),
  attributes: scrubDiagnosticAttributes(span.attributes),
  links: span.links?.map((link) => ({
    ...link,
    attributes: scrubDiagnosticAttributes(link.attributes),
  })),
});

/** 명시적 로그의 진단 문구·측정값은 유지하고 민감값만 제거합니다. */
export const scrubLog: NonNullable<Options['beforeSendLog']> = (log) => ({
  ...log,
  message: scrubDiagnosticText(log.message) ?? '',
  attributes: scrubDiagnosticAttributes(log.attributes),
});

/** Replay 메타데이터만 정제하며 rrweb 녹화 내부 URL·DOM은 수정하지 않습니다. */
export function scrubReplayMetadata(event: Sentry.Event) {
  if (event.type !== 'replay_event') {
    return event;
  }

  return {
    ...event,
    user: event.user?.id === undefined ? undefined : { id: event.user.id },
    request: undefined,
    extra: undefined,
    transaction: event.transaction && normalizeMonitoringUrl(event.transaction),
    logentry: undefined,
    message: undefined,
    breadcrumbs: undefined,
    urls:
      'urls' in event && Array.isArray(event.urls)
        ? event.urls
            .filter((url): url is string => typeof url === 'string')
            .map(normalizeMonitoringUrl)
        : [],
    segment_names:
      'segment_names' in event && Array.isArray(event.segment_names)
        ? event.segment_names
            .filter((name): name is string => typeof name === 'string')
            .map((name) =>
              /^(https?:|\/)/.test(name) ? normalizeMonitoringUrl(name) : scrubDiagnosticText(name),
            )
        : [],
  };
}

/** 콘솔·DOM 원문을 제외하고 Replay 성능·설정 자료의 구조와 진단 필드를 보존합니다. */
export const scrubReplayEvent: NonNullable<
  NonNullable<Parameters<typeof Sentry.replayIntegration>[0]>['beforeAddRecordingEvent']
> = (event) => {
  if (event.data.tag === 'breadcrumb') {
    const payload = event.data.payload;

    if (payload.category === 'console' || payload.category.startsWith('ui.')) {
      return null;
    }

    return {
      ...event,
      data: {
        ...event.data,
        payload: {
          ...payload,
          message: scrubDiagnosticText(payload.message),
          data: payload.data && scrubDiagnosticAttributes(payload.data),
        },
      },
    };
  }

  if (event.data.tag === 'performanceSpan') {
    const payload = event.data.payload;

    return {
      ...event,
      data: {
        ...event.data,
        payload: {
          ...payload,
          description: /^(https?:|\/)/.test(payload.description)
            ? normalizeMonitoringUrl(payload.description)
            : (scrubDiagnosticText(payload.description) ?? ''),
          data: payload.data && scrubDiagnosticAttributes(payload.data),
        },
      },
    };
  }

  return event;
};
