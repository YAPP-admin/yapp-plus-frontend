/** 세션·span·로그·Replay의 별도 전송 경로에 앱 수집 정책을 적용합니다. */
import * as Sentry from '@sentry/react';
import { normalizeMonitoringUrl, scrubDiagnosticText } from './policy';

type Options = NonNullable<Parameters<typeof Sentry.init>[0]>;

// 사용자·인증·본문 필드만 제외하고 SDK와 앱의 나머지 진단 속성은 보존합니다.
const SENSITIVE_ATTRIBUTE =
  /(?:^|[._-])(?:user|email|phone(?:number)?|account(?:number|holder)?|authorization|cookie|password|secret|(?:access|refresh|id)?[_-]?token)(?:[._-]|$)|(?:^|[._-])(?:headers?|body|requestBody|responseBody)$/i;
function scrubAttributes(attributes: object = {}) {
  const entries: [string, unknown][] = Object.entries(attributes);
  return Object.fromEntries(
    entries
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

/** span streaming과 로그를 beforeSend와 독립적으로 정제합니다. */
export const scrubWebSpan: NonNullable<Options['beforeSendSpan']> = (span) => ({
  ...span,
  name: /^(?:https?:|\/|(?:GET|POST|PUT|PATCH|DELETE) )/.test(span.name)
    ? normalizeMonitoringUrl(span.name.replace(/^[A-Z]+ /, ''))
    : (scrubDiagnosticText(span.name) ?? ''),
  attributes: scrubAttributes(span.attributes),
});
export const scrubWebLog: NonNullable<Options['beforeSendLog']> = (log) => ({
  ...log,
  message: scrubDiagnosticText(log.message) ?? '',
  attributes: scrubAttributes(log.attributes),
});

/** 첫 세션 전부터 IP를 제거하고 Replay 메타데이터는 공식 processor로 정제합니다. */
export function webPrivacyIntegration() {
  return {
    name: 'WebPrivacy',
    setup(client: NonNullable<ReturnType<typeof Sentry.getClient>>) {
      client.addEventProcessor(scrubReplayMetadata);
      client.on('beforeSendSession', (session) => {
        if ('sid' in session) {
          // SDK 세션에 남은 이전 계정·이메일 대신 현재 내부 회원 ID만 연결합니다.
          session.did = Sentry.getIsolationScope().getUser()?.id?.toString();
        }
        if ('ipAddress' in session) {
          session.ipAddress = undefined;
        }
      });
    },
  };
}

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
          data: payload.data && scrubAttributes(payload.data),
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
          data: payload.data && scrubAttributes(payload.data),
        },
      },
    };
  }
  return event;
};
