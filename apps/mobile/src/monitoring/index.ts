/** 앱 진입 시 native 수집을 초기화하고 원본 오류·내부 회원 ID만 SDK에 전달합니다. */
import * as Sentry from '@sentry/react-native';
import '@yapp-plus/api/setup';
import { client } from '@yapp-plus/api/generated';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Updates from 'expo-updates';
import type { SessionManager } from '../auth/session';
import { STARTUP_LIMIT_MS, type StartupStatusLog, type StartupTiming } from './startup';
import {
  readMonitoringConfig,
  scrubAttributes,
  scrubBreadcrumb,
  scrubEvent,
  scrubLog,
  scrubSpan,
} from './policy';

let initialized = false;
let navigationIntegration: ReturnType<typeof Sentry.reactNavigationIntegration> | undefined;
let navigationStarted = false;
let pendingStartupTiming: StartupTiming | undefined;

/** 수집이 켜진 화면에서만 Sentry 표시 계측을 마운트합니다. */
export function isMobileMonitoringEnabled() {
  return initialized;
}

function sendStartupTiming({ name, startSeconds, endSeconds, attempt }: StartupTiming) {
  try {
    Sentry.startInactiveSpan({
      name,
      op: name === 'webview.start_delay' ? 'app.start.webview' : 'app.start.ready',
      parentSpan: null,
      startTime: startSeconds,
      attributes: { 'startup.attempt': attempt, 'startup.outcome': 'success' },
    }).end(endSeconds);
  } catch {
    // 전송 실패로 최초 실행을 재판정하지 않습니다.
  }
}

/** 첫 탐색 트랜잭션이 시작될 때까지 최초 WebView 구간을 보관합니다. */
export function reportStartupTiming(timing: StartupTiming) {
  if (!initialized) {
    return;
  }
  if (!navigationStarted && timing.name === 'webview.start_delay') {
    pendingStartupTiming = timing;
    return;
  }
  flushStartupTiming();
  sendStartupTiming(timing);
}

/** 첫 탐색 또는 계측 종료 시 보관한 구간을 최대 한 번 전송합니다. */
export function flushStartupTiming() {
  const timing = pendingStartupTiming;
  pendingStartupTiming = undefined;
  if (timing) {
    sendStartupTiming(timing);
  }
}

/** WebView 초기 실행의 실패·중단·시계 정보 누락을 로그로 남깁니다. */
export function logStartupStatus({ attempt, outcome, stage }: StartupStatusLog) {
  if (!initialized) {
    return;
  }
  try {
    Sentry.logger.info('WebView 초기 실행 계측 상태', {
      'startup.attempt': attempt,
      'startup.outcome': outcome,
      'startup.stage': stage,
    });
  } catch {
    // 진단 실패를 화면에 전파하지 않습니다.
  }
}

/** 로컬·Expo Go·불완전한 설정에서는 no-op이며 초기화 실패가 앱 시작을 막지 않습니다. */
export function initializeMobileMonitoring() {
  if (initialized) {
    return;
  }
  try {
    const variant: unknown = Constants.expoConfig?.extra?.appVariant ?? 'production';
    const dsn: unknown = process.env.EXPO_PUBLIC_SENTRY_DSN;
    const config = readMonitoringConfig({
      variant,
      dsn,
      development: __DEV__,
      expoGo: Constants.executionEnvironment === ExecutionEnvironment.StoreClient,
    });
    if (!config) {
      return;
    }
    const navigation = Sentry.reactNavigationIntegration({ enableTimeToInitialDisplay: true });
    // 단일 WebView 화면의 트랜잭션이 준비 신호보다 먼저 끝나지 않도록 기다립니다.
    const tracing = Sentry.reactNativeTracingIntegration({ idleTimeoutMs: STARTUP_LIMIT_MS });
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
        // SDK의 기본 Expo Router 어댑터 대신 공개 내비게이션 ref를 사용합니다.
        ...defaults.filter(({ name }) => !['Console', 'Dedupe', 'ExpoRouter'].includes(name)),
        navigation,
        tracing,
        Sentry.mobileReplayIntegration({
          maskAllText: true,
          maskAllImages: true,
          maskAllVectors: true,
          networkCaptureBodies: false,
          networkDetailAllowUrls: [],
        }),
      ],
    });
    navigationIntegration = navigation;
    initialized = true;
    const stopObserving = Sentry.getClient()?.on('spanStart', (span) => {
      if (Sentry.spanToJSON(span).op === 'navigation') {
        navigationStarted = true;
        stopObserving?.();
        queueMicrotask(flushStartupTiming);
      }
    });
    client.interceptors.error.use((error) => {
      if (error instanceof Error) {
        reportMobileError(error);
      }
      return error;
    });
    const gitSha: unknown = process.env.EXPO_PUBLIC_SENTRY_GIT_SHA;
    Sentry.setTags(
      scrubAttributes({
        app: 'mobile',
        runtime: 'native',
        app_variant: String(variant),
        git_sha: typeof gitSha === 'string' ? gitSha : undefined,
        runtime_version: Updates.runtimeVersion,
        update_id: Updates.isEmbeddedLaunch ? 'embedded' : Updates.updateId,
      }),
    );
    Sentry.logger.info('모바일 모니터링 초기화');
  } catch {
    // 설정·SDK 초기화 실패 시 기존 앱 실행과 인증 복구를 유지합니다.
  }
}

/** Expo Router의 공개 ref가 준비되면 화면 표시 계측을 연결합니다. */
export function registerMobileNavigation(navigationRef: { current: unknown }) {
  if (!navigationRef.current) {
    return;
  }
  try {
    navigationIntegration?.registerNavigationContainer(navigationRef);
  } catch {
    // SDK 연결 실패는 앱 탐색에 영향을 주지 않습니다.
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
