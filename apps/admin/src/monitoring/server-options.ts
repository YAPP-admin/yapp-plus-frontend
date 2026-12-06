/** 두 서버 SDK의 오류·span·로그 전송에 같은 설정과 개인정보 정책을 적용합니다. */
import type { CloudflareOptions } from '@sentry/cloudflare';
import {
  createServerEventFilter,
  normalizeMonitoringUrl,
  readServerMonitoringConfig,
  scrubDiagnosticText,
  scrubServerBreadcrumb,
  scrubDiagnosticAttributes,
} from './server-policy';

type Options = CloudflareOptions;
const SERVER_INTEGRATIONS: Options['integrations'] = (defaults) =>
  defaults.filter((integration) => !['Console', 'Dedupe'].includes(integration.name));
const scrubSpan: NonNullable<Options['beforeSendSpan']> = (span) => ({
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
const scrubLog: NonNullable<Options['beforeSendLog']> = (log) => ({
  ...log,
  message: scrubDiagnosticText(log.message) ?? '',
  attributes: scrubDiagnosticAttributes(log.attributes),
});

/** 명시적 활성화·환경·DSN·release가 갖춰진 경우에만 수집하며 DSN 해석은 SDK에 맡깁니다. */
export function createServerOptions(env: Record<string, unknown>, runtime: 'node' | 'cloudflare') {
  const config = readServerMonitoringConfig(env);
  if (!config) {
    return { enabled: false as const };
  }
  return {
    ...config,
    enabled: true,
    tracesSampleRate: 1,
    tracePropagationTargets: [],
    sendClientReports: false,
    integrations: SERVER_INTEGRATIONS,
    beforeSend: createServerEventFilter({ ...config, runtime }),
    beforeBreadcrumb: scrubServerBreadcrumb,
    beforeSendSpan: scrubSpan,
    beforeSendLog: scrubLog,
    beforeSendMetric: () => null,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    },
  } satisfies Options;
}
