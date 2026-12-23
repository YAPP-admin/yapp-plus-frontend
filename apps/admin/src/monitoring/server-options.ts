/** 두 서버 SDK의 오류·span·로그 전송에 같은 설정과 개인정보 정책을 적용합니다. */
import type { CloudflareOptions } from '@sentry/cloudflare';
import { createEventFilter, readMonitoringConfig, scrubBreadcrumb } from './policy';

import { scrubLog, scrubSpan } from './observability';

type Options = CloudflareOptions;
const SERVER_INTEGRATIONS: Options['integrations'] = (defaults) =>
  defaults.filter((integration) => !['Console', 'Dedupe'].includes(integration.name));

/** 명시적 활성화·환경·DSN·release가 갖춰진 경우에만 수집하며 DSN 해석은 SDK에 맡깁니다. */
export function createServerOptions(env: Record<string, unknown>, runtime: 'node' | 'cloudflare') {
  if (env.VERCEL_ENV === 'preview') {
    return { enabled: false as const };
  }
  const config = readMonitoringConfig({
    enabled: env.SENTRY_ENABLED,
    dsn: env.SENTRY_ADMIN_DSN,
    environment: env.SENTRY_ENVIRONMENT,
    release: env.SENTRY_RELEASE,
  });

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
    beforeSend: createEventFilter({ ...config, runtime }),
    beforeBreadcrumb: scrubBreadcrumb,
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
