/** 웹 앱에서만 Sentry를 초기화하고 예상 밖 오류를 비동기로 전달합니다. */
import * as Sentry from '@sentry/react';
import { isYappPlusWebViewUserAgent } from '@yapp-plus/app-bridge';
import { PRIVATE_PHOTO_PATH, PRIVATE_TEAM_PHOTO_PATH } from '@/shared/lib/analytics/privacy';
import { installApiDiagnostics } from './api-errors';
import { readWebMonitoringConfig, webErrorContext } from './policy';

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
    const clientType = isYappPlusWebViewUserAgent(globalThis.navigator?.userAgent)
      ? 'webview'
      : 'browser';
    const protectGatheringPhotos =
      config.environment === 'development' && (import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED);
    const privatePaths = [
      PRIVATE_TEAM_PHOTO_PATH,
      ...(protectGatheringPhotos ? [PRIVATE_PHOTO_PATH] : []),
    ];
    const isPrivatePhoto = (url: string) => privatePaths.some((path) => url.includes(path));
    Sentry.init({
      ...config,
      initialScope: {
        tags: { app: 'web', runtime: 'browser', client_type: clientType },
        attributes: { client_type: clientType },
      },
      ignoreSpans: privatePaths,
      beforeBreadcrumb: (crumb) =>
        typeof crumb.data?.url === 'string' && isPrivatePhoto(crumb.data.url) ? null : crumb,
      integrations: [
        Sentry.browserTracingIntegration({
          shouldCreateSpanForRequest: (url) => !isPrivatePhoto(url),
        }),
        Sentry.browserProfilingIntegration(),
        Sentry.replayIntegration({
          beforeAddRecordingEvent: (event) =>
            event.data.tag === 'performanceSpan' && isPrivatePhoto(event.data.payload.description)
              ? null
              : event,
        }),
      ],
      tracesSampleRate: 1,
      tracePropagationTargets: [],
      profileSessionSampleRate: 1,
      profileLifecycle: 'trace',
      replaysSessionSampleRate: 1,
      replaysOnErrorSampleRate: 1,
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

/** 오류별 진단 정보만 추가하고 전송과 중복 처리는 SDK에 맡깁니다. */
export function reportWebError(error: unknown) {
  if (!initialized) {
    return;
  }

  try {
    Sentry.captureException(error, webErrorContext(error));
  } catch {
    // 수집 실패를 제품 실패로 재전파하거나 재귀적으로 보고하지 않습니다.
  }
}
