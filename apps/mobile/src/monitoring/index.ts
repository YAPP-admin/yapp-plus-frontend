/** 앱 진입 시 native 수집을 초기화하고 원본 오류·내부 회원 ID만 SDK에 전달합니다. */
import * as Sentry from '@sentry/react-native';
import '@yapp-plus/api/setup';
import { client } from '@yapp-plus/api/generated';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Updates from 'expo-updates';
import type { SessionManager } from '../auth/session';
import {
  readMonitoringConfig,
  scrubAttributes,
  scrubBreadcrumb,
  scrubEvent,
  scrubLog,
  scrubSpan,
} from './policy';

let initialized = false;

/** 로컬·Expo Go·불완전한 설정에서는 no-op이며 초기화 실패가 앱 시작을 막지 않습니다. */
export function initializeMobileMonitoring() {
  if (initialized) {
    return;
  }
  try {
    const variant: unknown = Constants.expoConfig?.extra?.appVariant ?? 'production';
    const config = readMonitoringConfig({
      variant,
      dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
      development: __DEV__,
      expoGo: Constants.executionEnvironment === ExecutionEnvironment.StoreClient,
    });
    if (!config) {
      return;
    }
    Sentry.init({
      ...config,
      sendDefaultPii: false,
      tracesSampleRate: 1,
      profilesSampleRate: 1,
      tracePropagationTargets: [],
      enableLogs: true,
      logsOrigin: 'js',
      enableAutoConsoleLogs: false,
      // native 자체 네트워크 이력은 JS 정제를 거치지 않습니다. 정제된 JS 이력만 동기화합니다.
      enableNetworkBreadcrumbs: false,
      beforeSend: scrubEvent,
      beforeSendTransaction: scrubEvent,
      beforeBreadcrumb: scrubBreadcrumb,
      beforeSendSpan: scrubSpan,
      beforeSendLog: scrubLog,
      beforeSendMetric: () => null,
      replaysSessionSampleRate: 1,
      replaysOnErrorSampleRate: 1,
      integrations: (defaults) => [
        ...defaults.filter(({ name }) => !['Console', 'Dedupe'].includes(name)),
        Sentry.expoRouterIntegration(),
        Sentry.mobileReplayIntegration({
          maskAllText: true,
          maskAllImages: true,
          maskAllVectors: true,
          networkCaptureBodies: false,
          networkDetailAllowUrls: [],
        }),
      ],
    });
    initialized = true;
    client.interceptors.error.use((error) => {
      if (error instanceof Error) {
        reportMobileError(error);
      }
      return error;
    });
    Sentry.setTags(
      scrubAttributes({
        app: 'mobile',
        runtime: 'native',
        app_variant: String(variant),
        git_sha: process.env.EXPO_PUBLIC_SENTRY_GIT_SHA,
        runtime_version: Updates.runtimeVersion,
        update_id: Updates.isEmbeddedLaunch ? 'embedded' : Updates.updateId,
      }),
    );
    Sentry.logger.info('모바일 모니터링 초기화');
  } catch {
    // 설정·SDK 초기화 실패 시 기존 앱 실행과 인증 복구를 유지합니다.
  }
}

/** 활성 앱에서만 보고하며 수집 실패가 WebView·인증 호출자에게 전파되지 않습니다. */
export function reportMobileError(error: Error) {
  if (!initialized) {
    return;
  }
  try {
    Sentry.captureException(error);
  } catch {
    /* 제품 흐름은 유지합니다. */
  }
}

function updateUser(id?: number) {
  try {
    Sentry.setUser(id === undefined ? null : { id: String(id) });
  } catch {
    // SDK 장애로 로그인·로그아웃의 세션 알림이 중단되지 않게 합니다.
  }
}

/** 확정한 메모리 세션만 구독하고 로그아웃·계정 변경·구독 해제 시 식별값을 갱신합니다. */
export function bindMobileMonitoringUser(session: Pick<SessionManager, 'snapshot' | 'subscribe'>) {
  if (!initialized) {
    return undefined;
  }
  const sync = () => updateUser(session.snapshot?.userId);
  sync();
  const unsubscribe = session.subscribe(sync);
  return () => {
    unsubscribe();
    updateUser();
  };
}

/** 비활성 실행의 기본 React Native 동작을 유지하고 활성 앱 루트만 감쌉니다. */
export const wrapMobileRoot: typeof Sentry.wrap = (component, options) =>
  initialized ? Sentry.wrap(component, options) : component;

initializeMobileMonitoring();
