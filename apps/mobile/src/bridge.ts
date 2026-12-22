/** WebView RPC 입력을 검증하고 native 인증·safe-area 기능을 연결하는 모듈입니다. */

import {
  INITIAL_SAFE_AREA_INSETS,
  appLifecycleStateSchema,
  acknowledgeNotificationOpenInputSchema,
  markNotificationAnalyticsInputSchema,
  normalizeSafeAreaInsets,
  completeSignupInputSchema,
  refreshSessionInputSchema,
  screenReadyInputSchema,
  signInInputSchema,
  startupIssueInputSchema,
  type AuthResult,
  type AppBridgeState,
  type SafeAreaInsets,
} from '@yapp-plus/app-bridge';
import { bridge, createWebView } from '@webview-bridge/react-native';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';

import { traceNativeSessionBridge } from './auth/diagnostics';
import { authActions } from './auth/native-auth-runtime';
import { locationActions } from './location/native-location-runtime';
import { PushNotificationState } from './notifications/push-notification-state';
import { notificationSettingsActions } from './notifications/native-registration-sync';
import { photoActions } from './photo/native-photo-runtime';
import { copyClipboard } from './clipboard/copy-clipboard';
import { flushStartupTiming, logStartupStatus, reportStartupTiming } from './monitoring';
import { createStartupTracker } from './monitoring/startup';
import { startupDisplay } from './monitoring/startup-display';

const initialSafeAreaInsets = normalizeSafeAreaInsets(
  initialWindowMetrics?.insets ?? INITIAL_SAFE_AREA_INSETS,
);

const invalidInput = (): Promise<AuthResult> =>
  Promise.resolve({
    status: 'ERROR',
    code: 'INVALID_INPUT',
    retryable: false,
  });

/** 브리지와 SDK가 공유하며 WebView 재마운트에도 보존하는 프로세스 범위 상태입니다. */
export const pushNotificationState = new PushNotificationState();

function readStartupClock() {
  try {
    const timing = 'rnStartupTiming' in performance ? performance.rnStartupTiming : undefined;
    const start =
      timing && typeof timing === 'object' && 'startTime' in timing ? timing.startTime : undefined;
    return {
      runtimeStart: typeof start === 'number' ? start : undefined,
      timeOrigin: performance.timeOrigin,
    };
  } catch {
    return { runtimeStart: undefined, timeOrigin: Number.NaN };
  }
}

/** WebView의 문서가 바뀌어도 동일한 RN 실행을 유지합니다. */
export const webViewStartup = createStartupTracker({
  ...readStartupClock(),
  now: () => performance.now(),
  publishDocument: publishStartupDocument,
  reportTiming: reportStartupTiming,
  logStartupStatus,
  onInitialDisplayReady: startupDisplay.markReady,
  onStartupObservationEnd: flushStartupTiming,
});

function publishStartupDocument(startupDocumentId: string | null): void {
  nativeAppBridge.setState({ startupDocumentId });
}

export const nativeAppBridge = bridge<AppBridgeState>(({ get, set }) => ({
  ...pushNotificationState.getNotificationBridgeState(),
  appLifecycleState: appLifecycleStateSchema.safeParse(AppState.currentState).data ?? 'unknown',
  startupDocumentId: null,
  reportScreenReady: (input) => {
    const parsed = screenReadyInputSchema.safeParse(input);
    if (parsed.success) {
      webViewStartup.reportReady(parsed.data, AppState.currentState === 'active');
    }
    return Promise.resolve();
  },
  reportStartupIssue: (input) => {
    const parsed = startupIssueInputSchema.safeParse(input);
    if (parsed.success) {
      webViewStartup.reportIssue(parsed.data, AppState.currentState === 'active');
    }
    return Promise.resolve();
  },
  markNotificationAnalytics: (input) => {
    const parsed = markNotificationAnalyticsInputSchema.safeParse(input);
    if (parsed.success) {
      pushNotificationState.markNotificationAnalytics(parsed.data);
      set(pushNotificationState.getNotificationBridgeState());
    }
    return Promise.resolve();
  },
  acknowledgeNotificationOpen: (input) => {
    const parsed = acknowledgeNotificationOpenInputSchema.safeParse(input);
    if (parsed.success) {
      pushNotificationState.acknowledgeNotificationOpen(parsed.data.eventId);
      set(pushNotificationState.getNotificationBridgeState());
    }
    return Promise.resolve();
  },
  safeAreaInsets: initialSafeAreaInsets,
  getSafeAreaInsets: () => Promise.resolve(get().safeAreaInsets),
  signIn: (input) => {
    const parsed = signInInputSchema.safeParse(input);
    return parsed.success ? authActions.signIn(parsed.data) : invalidInput();
  },
  completeSignup: (input) => {
    const parsed = completeSignupInputSchema.safeParse(input);
    return parsed.success ? authActions.completeSignup(parsed.data) : invalidInput();
  },
  getSession: async () => {
    traceNativeSessionBridge('entered');
    try {
      const result = await authActions.getSession();
      traceNativeSessionBridge('returned', result);
      return result;
    } catch (error) {
      traceNativeSessionBridge('failed');
      throw error;
    }
  },
  refreshSession: (input) => {
    const parsed = refreshSessionInputSchema.safeParse(input);
    return parsed.success ? authActions.refreshSession(parsed.data) : invalidInput();
  },
  signOut: () => authActions.signOut(),
  withdraw: () => authActions.withdraw(),
  getLocationPermission: () => locationActions.getLocationPermission(),
  requestCurrentLocation: () => locationActions.requestCurrentLocation(),
  openAppSettings: () => locationActions.openAppSettings(),
  getNotificationSettings: () => notificationSettingsActions.getNotificationSettings(),
  setNotificationEnabled: (input) => notificationSettingsActions.setNotificationEnabled(input),
  requestNotificationPermission: () => notificationSettingsActions.requestNotificationPermission(),
  pickAttendancePhoto: (input) => photoActions.pickAttendancePhoto(input),
  pickPhotos: (input) => photoActions.pickPhotos(input),
  copyClipboard,
}));

export const { WebView: BridgeWebView } = createWebView({
  bridge: nativeAppBridge,
  // 위치·인증 응답이 WebView 콘솔 전달 과정에 노출되지 않도록 비활성화한다.
  debug: false,
  responseTimeout: 180_000,
});

export const useSyncSafeAreaInsets = (insets: SafeAreaInsets): void => {
  const { top, right, bottom, left } = insets;

  useEffect(() => {
    nativeAppBridge.setState({
      safeAreaInsets: normalizeSafeAreaInsets({ top, right, bottom, left }),
    });
  }, [top, right, bottom, left]);
};

/** WebView 화면 수명 동안 OS 전면 상태를 전달하고 언마운트 시 구독을 해제합니다. */
export function useSyncAppLifecycleState(): void {
  useEffect(() => {
    webViewStartup.observeStart();
    const synchronize = (state: unknown) => {
      const appLifecycleState = appLifecycleStateSchema.safeParse(state).data ?? 'unknown';
      webViewStartup.onAppState(appLifecycleState);
      nativeAppBridge.setState({ appLifecycleState });
    };
    const subscription = AppState.addEventListener('change', synchronize);
    synchronize(AppState.currentState);
    return () => {
      subscription.remove();
      webViewStartup.detachDocument();
    };
  }, []);
}
