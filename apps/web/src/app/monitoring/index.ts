/** 웹 앱에서만 Sentry를 초기화하고 예상 밖 오류를 비동기로 전달합니다. */
import * as Sentry from '@sentry/react';
import { createWebEventFilter, readWebMonitoringConfig } from './policy';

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
      // 별도 오류 건수·콘솔 원문·세션의 사용자 식별값 제외 계약을 지키며 기본 기능을 복원합니다.
      integrations: (defaults) =>
        defaults.filter(
          (integration) => !['Console', 'Dedupe', 'BrowserSession'].includes(integration.name),
        ),
      sendClientReports: false,
      beforeSendLog: () => null,
      beforeSendMetric: () => null,
      ignoreSpans: [/.*/],
      maxBreadcrumbs: 0,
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
    initialized = true;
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
