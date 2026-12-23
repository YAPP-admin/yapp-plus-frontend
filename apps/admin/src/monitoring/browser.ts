/** 브라우저 전용 진입점에서만 SDK를 초기화해 서버 번들에 Node SDK가 유입되지 않게 합니다. */
import * as Sentry from '@sentry/tanstackstart-react';
import { createEventFilter, readMonitoringConfig, scrubBreadcrumb } from './policy';
import { scrubLog, scrubSpan, scrubReplayEvent, scrubReplayMetadata } from './observability';
import { configureBrowserMonitoring } from './report-error';

let initialized = false;

/** 로컬·테스트는 기본 비활성이며 명시적인 개발/운영 설정으로 한 번만 초기화합니다. */
export function initializeBrowserMonitoring(env: Record<string, unknown>) {
  if (initialized) {
    return;
  }

  try {
    const config = readMonitoringConfig({
      enabled: env.VITE_SENTRY_ENABLED,
      dsn: env.VITE_SENTRY_ADMIN_DSN,
      environment: env.VITE_SENTRY_ENVIRONMENT,
      release: env.VITE_SENTRY_RELEASE,
    });

    if (!config) {
      return;
    }
    Sentry.init({
      ...config,
      integrations: (defaults) => [
        ...defaults.filter((integration) => !['Console', 'Dedupe'].includes(integration.name)),
        {
          name: 'AdminPrivacy',
          setup(client) {
            client.addEventProcessor(scrubReplayMetadata);
            client.on('beforeSendSession', (session) => {
              if ('sid' in session) {
                session.did = Sentry.getIsolationScope().getUser()?.id?.toString();
              }

              if ('ipAddress' in session) {
                session.ipAddress = undefined;
              }
            });
          },
        },
        Sentry.browserProfilingIntegration(),
        Sentry.replayIntegration({
          maskAllText: true,
          maskAllInputs: true,
          blockAllMedia: true,
          networkCaptureBodies: false,
          networkDetailAllowUrls: [],
          beforeAddRecordingEvent: scrubReplayEvent,
        }),
      ],
      tracesSampleRate: 1,
      tracePropagationTargets: [],
      profileSessionSampleRate: 1,
      profileLifecycle: 'trace',
      replaysSessionSampleRate: 1,
      replaysOnErrorSampleRate: 1,
      sendClientReports: false,
      maxBreadcrumbs: 50,
      beforeSend: createEventFilter({
        ...config,
        runtime: 'browser',
        online: () => navigator.onLine,
      }),
      beforeBreadcrumb: scrubBreadcrumb,
      beforeSendLog: scrubLog,
      beforeSendSpan: scrubSpan,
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
    });
    configureBrowserMonitoring({
      captureError: Sentry.captureException,
      connectRouter: (router) =>
        Sentry.addIntegration(Sentry.tanstackRouterBrowserTracingIntegration(router)),
    });
    initialized = true;
    Sentry.logger.info('관리자 브라우저 관측 초기화 완료', { operation: 'monitoring.initialize' });
  } catch {
    // 설정·SDK 초기화 실패는 수집만 중단하고 hydration·인증 처리는 유지합니다.
  }
}

/** 수집이 비활성이면 React 기본 오류 처리를 유지하고, 활성 상태에서만 공식 SDK 콜백을 제공합니다. */
export function getBrowserErrorHandlers() {
  if (!initialized) {
    return undefined;
  }

  return {
    onCaughtError: Sentry.reactErrorHandler(),
    onUncaughtError: Sentry.reactErrorHandler(),
    onRecoverableError: Sentry.reactErrorHandler(),
  };
}
