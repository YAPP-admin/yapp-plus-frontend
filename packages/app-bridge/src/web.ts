import { linkBridge } from '@webview-bridge/web';

import { createWebLocationActions } from './web-location';
import { createWebNotificationActions } from './web-notifications';
import { createWebPhotoActions } from './web-photo';
import { createWebStartupActions } from './web-startup';

import {
  INITIAL_SAFE_AREA_INSETS,
  SAFE_AREA_CSS_VARIABLES,
  SEED_SAFE_AREA_CSS_VARIABLES,
  normalizeSafeAreaInsets,
  type AppBridgeState,
  type AppBridgeStore,
  type SafeAreaInsets,
} from './index';

export { isNativeLocationEnvironment } from './web-location';

export type CssVariableTarget = {
  setProperty: (property: string, value: string) => void;
};

type SafeAreaStore = {
  getState: () => Pick<AppBridgeState, 'safeAreaInsets'>;
  subscribe: (listener: (state: Pick<AppBridgeState, 'safeAreaInsets'>) => void) => () => void;
};

const BRIDGE_READY_TIMEOUT_MS = 180_000;
const BRIDGE_READY_POLL_MS = 16;
const noop: () => void = () => undefined;

export const applySafeAreaCssVariables = (
  target: CssVariableTarget,
  insets: SafeAreaInsets,
): void => {
  const normalizedInsets = normalizeSafeAreaInsets(insets);

  target.setProperty(SAFE_AREA_CSS_VARIABLES.top, `${normalizedInsets.top}px`);
  target.setProperty(SAFE_AREA_CSS_VARIABLES.right, `${normalizedInsets.right}px`);
  target.setProperty(SAFE_AREA_CSS_VARIABLES.bottom, `${normalizedInsets.bottom}px`);
  target.setProperty(SAFE_AREA_CSS_VARIABLES.left, `${normalizedInsets.left}px`);
  target.setProperty(SEED_SAFE_AREA_CSS_VARIABLES.top, `${normalizedInsets.top}px`);
  target.setProperty(SEED_SAFE_AREA_CSS_VARIABLES.right, `${normalizedInsets.right}px`);
  target.setProperty(SEED_SAFE_AREA_CSS_VARIABLES.bottom, `${normalizedInsets.bottom}px`);
  target.setProperty(SEED_SAFE_AREA_CSS_VARIABLES.left, `${normalizedInsets.left}px`);
};

/**
 * 네이티브 브리지 응답 전에는 WebKit의 safe-area 환경 변수를 사용합니다.
 * CSS 변수를 0px로 먼저 설정하면 var()의 fallback인 env()가 실행되지 않습니다.
 */
export const applySafeAreaCssVariableFallbacks = (target: CssVariableTarget): void => {
  const fallbackValues = [
    [SAFE_AREA_CSS_VARIABLES.top, 'env(safe-area-inset-top, 0px)'],
    [SAFE_AREA_CSS_VARIABLES.right, 'env(safe-area-inset-right, 0px)'],
    [SAFE_AREA_CSS_VARIABLES.bottom, 'env(safe-area-inset-bottom, 0px)'],
    [SAFE_AREA_CSS_VARIABLES.left, 'env(safe-area-inset-left, 0px)'],
    [SEED_SAFE_AREA_CSS_VARIABLES.top, 'env(safe-area-inset-top, 0px)'],
    [SEED_SAFE_AREA_CSS_VARIABLES.right, 'env(safe-area-inset-right, 0px)'],
    [SEED_SAFE_AREA_CSS_VARIABLES.bottom, 'env(safe-area-inset-bottom, 0px)'],
    [SEED_SAFE_AREA_CSS_VARIABLES.left, 'env(safe-area-inset-left, 0px)'],
  ] as const;

  for (const [property, value] of fallbackValues) {
    target.setProperty(property, value);
  }
};

export const bindSafeAreaCssVariables = (
  store: SafeAreaStore,
  target: CssVariableTarget,
): (() => void) => {
  const applyState = (state: Pick<AppBridgeState, 'safeAreaInsets'>) => {
    applySafeAreaCssVariables(target, state.safeAreaInsets);
  };

  // 먼저 구독한 뒤 읽어 두 동작 사이의 상태 변경도 놓치지 않습니다.
  const unsubscribe = store.subscribe(applyState);
  applyState(store.getState());

  return unsubscribe;
};

const createLinkedBridge = () =>
  linkBridge<AppBridgeStore>({
    initialBridge: {
      notificationOpen: null,
      notificationRevision: 0,
      safeAreaInsets: INITIAL_SAFE_AREA_INSETS,
    },
    timeout: BRIDGE_READY_TIMEOUT_MS,
    throwOnError: [
      'getSafeAreaInsets',
      'copyClipboard',
      'openAppSettings',
      'reportScreenReady',
      'reportStartupIssue',
    ],
  });

export type LinkedAppBridge = ReturnType<typeof createLinkedBridge>;

let linkedBridge: LinkedAppBridge | undefined;

const getLinkedBridge = (): LinkedAppBridge => {
  linkedBridge ??= createLinkedBridge();
  return linkedBridge;
};

/** WebView 전용 인증·위치·safe-area RPC 호출에 사용할 연결된 브리지입니다. */
export const getAppBridge = (): LinkedAppBridge => getLinkedBridge();

/** 인증 복원 이후 문서 세대를 읽고 지원되는 네이티브 계측 RPC를 호출합니다. */
export const { observeStartupDocumentId, reportScreenReady, reportStartupIssue } =
  createWebStartupActions(getAppBridge);

const waitForNativeBridge = async (
  bridge: LinkedAppBridge,
  isDisposed: () => boolean,
): Promise<boolean> => {
  const deadline = Date.now() + BRIDGE_READY_TIMEOUT_MS;

  while (
    !isDisposed() &&
    !bridge.isNativeMethodAvailable('getSafeAreaInsets') &&
    Date.now() < deadline
  ) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, BRIDGE_READY_POLL_MS);
    });
  }

  return !isDisposed() && bridge.isNativeMethodAvailable('getSafeAreaInsets');
};

/**
 * 네이티브 브리지를 연결하고 루트의 안전 영역 CSS 변수를 최신 상태로 유지합니다.
 * 클라이언트 effect에서 한 번 호출하고 반환된 정리 함수를 사용합니다.
 */
export const installSafeAreaBridge = (target?: CssVariableTarget): (() => void) => {
  if (typeof document === 'undefined') {
    return () => undefined;
  }

  const isReactNativeWebView = typeof window !== 'undefined' && 'ReactNativeWebView' in window;
  if (!isReactNativeWebView) {
    return () => undefined;
  }

  const cssTarget = target ?? document.documentElement.style;
  const bridge = getLinkedBridge();
  let disposed = false;
  let unsubscribe = noop;

  applySafeAreaCssVariableFallbacks(cssTarget);

  void (async () => {
    const isReady = await waitForNativeBridge(bridge, () => disposed);
    if (!isReady) {
      return;
    }

    let handshakeInsets: SafeAreaInsets | undefined;
    try {
      handshakeInsets = await bridge.getSafeAreaInsets();
    } catch {
      // 핸드셰이크가 시간 초과되어도 공유 상태를 기준값으로 유지합니다.
    }

    if (disposed) {
      return;
    }

    // 늦게 완료된 브리지 hydration이 저장소를 교체하므로 다시 연결합니다.
    unsubscribe();
    unsubscribe = bindSafeAreaCssVariables(bridge.store, cssTarget);

    if (handshakeInsets) {
      applySafeAreaCssVariables(cssTarget, handshakeInsets);
    }
  })();

  return () => {
    disposed = true;
    unsubscribe();
  };
};

/** 위치 조회는 검증된 결과를 반환하고 설정 열기는 완료 후 resolve하거나 실패 시 reject합니다. */
export const { getLocationPermission, requestCurrentLocation, openAppSettings } =
  createWebLocationActions(getAppBridge);

/** 알림 설정 응답은 검증 후 반환하며 구버전 앱·브라우저는 UNSUPPORTED로 처리합니다. */
export const { getNotificationSettings, setNotificationEnabled, requestNotificationPermission } =
  createWebNotificationActions(getAppBridge);
/** native 사진 준비를 요청한다. 성공은 업로드 완료를 뜻하지 않는다. */
export const { pickAttendancePhoto, pickPhotos, isPhotoPickerSupported } =
  createWebPhotoActions(getAppBridge);

/** 앱은 브리지, 브라우저는 Clipboard API로 복사합니다. 미지원·쓰기 실패는 reject합니다. */
export async function copyClipboard(text: string): Promise<void> {
  if (typeof window !== 'undefined' && 'ReactNativeWebView' in window) {
    const bridge = getAppBridge();
    if (!bridge.isNativeMethodAvailable('copyClipboard')) {
      throw new Error('복사하려면 앱을 업데이트해 주세요.');
    }
    await bridge.copyClipboard(text);
    return;
  }
  await navigator.clipboard.writeText(text);
}
