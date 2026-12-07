/** 웹 앱에서만 Sentry를 초기화하고 예상 밖 오류를 비동기로 전달합니다. */
import * as Sentry from '@sentry/react';
import { installApiDiagnostics } from './api-errors';
import {
  createWebEventFilter,
  normalizeMonitoringUrl,
  readWebMonitoringConfig,
  scrubWebBreadcrumb,
} from './policy';
import {
  scrubReplayEvent,
  scrubWebLog,
  scrubWebSpan,
  webPrivacyIntegration,
} from './observability';

let initialized = false;

/** 기본 비활성 상태이며 명시적인 배포 설정을 검증한 뒤 한 번만 초기화합니다. */
export function initializeWebMonitoring(env: Record<string, unknown>) {
  if (initialized) {
    return;
  }
  try {
    const config = readWebMonitoringConfig(env);
    if (!config) {
      return;
    }
    Sentry.init({
      ...config,
      integrations: (defaults) => [
        ...defaults.filter((integration) => !['Console', 'Dedupe'].includes(integration.name)),
        webPrivacyIntegration(),
        Sentry.browserTracingIntegration({
          beforeStartSpan: (options) => ({
            ...options,
            name: normalizeMonitoringUrl(window.location.pathname),
          }),
        }),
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
      beforeSendLog: scrubWebLog,
      beforeSendMetric: () => null,
      beforeSendSpan: scrubWebSpan,
      beforeBreadcrumb: scrubWebBreadcrumb,
      maxBreadcrumbs: 50,
      beforeSend: createWebEventFilter({
        ...config,
        pathname: () => window.location.pathname,
        online: () => navigator.onLine,
      }),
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
    installApiDiagnostics();
    initialized = true;
    Sentry.logger.info('웹 관측 초기화 완료', { operation: 'monitoring.initialize' });
  } catch {
    // SDK 장애가 앱 시작과 인증 복구를 막지 않도록 수집만 중단합니다.
  }
}

/** 원본 응답·입력값을 첨부하지 않으며 예상된 실패 제외는 공통 beforeSend에서 처리합니다. */
export function reportWebError(error: unknown) {
  if (!initialized) {
    return;
  }
  try {
    Sentry.captureException(error);
  } catch {
    // 수집 실패를 제품 실패로 재전파하거나 재귀적으로 보고하지 않습니다.
  }
}
