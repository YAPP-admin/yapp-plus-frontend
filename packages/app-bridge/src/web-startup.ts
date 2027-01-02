/** 네이티브 시작 계측을 위한 웹 경계에서 현재 문서와 메서드 지원 여부를 확인합니다. */
import type { AppBridgeState, ScreenReadyInput, StartupIssueInput } from './index';

type StartupMethods = Pick<AppBridgeState, 'reportScreenReady' | 'reportStartupIssue'>;
type StartupSnapshot = Pick<AppBridgeState, 'startupDocumentId'>;
type StartupBridge = StartupMethods & {
  isNativeMethodAvailable: (method: keyof StartupMethods) => boolean;
  store: {
    getState: () => StartupSnapshot;
    subscribe: (listener: () => void) => () => void;
  };
};

function isWebView() {
  return typeof window !== 'undefined' && 'ReactNativeWebView' in window;
}

function readDocumentId(snapshot: StartupSnapshot): string | null {
  const id = snapshot.startupDocumentId;
  return typeof id === 'string' && id.trim().length > 0 ? id : null;
}

/** 웹 공개 진입점의 시작 계측 함수를 구성합니다. 브리지는 각 호출 시 읽습니다. */
export function createWebStartupActions(getBridge: () => StartupBridge) {
  async function send(
    method: keyof StartupMethods,
    documentId: string,
    request: (bridge: StartupMethods) => Promise<void>,
  ): Promise<boolean> {
    if (!isWebView()) {
      return false;
    }

    try {
      const bridge = getBridge();
      if (
        !bridge.isNativeMethodAvailable(method) ||
        readDocumentId(bridge.store.getState()) !== documentId
      ) {
        return false;
      }
      await request(bridge);
      return true;
    } catch {
      return false;
    }
  }

  return {
    /** 인증 복원 직후 호출합니다. 공개·폐기된 세대를 전달하고 구독 해제 함수를 반환합니다. */
    observeStartupDocumentId: (receive: (documentId: string | null) => void): (() => void) => {
      if (!isWebView()) {
        return () => {};
      }

      const { store } = getBridge();
      const read = () => receive(readDocumentId(store.getState()));
      const unsubscribe = store.subscribe(read);
      read();
      return unsubscribe;
    },
    /** 현재 세대일 때 전송합니다. true는 RPC 응답을 받았음을 뜻합니다. */
    reportScreenReady: (input: ScreenReadyInput): Promise<boolean> =>
      send('reportScreenReady', input.documentId, (bridge) => bridge.reportScreenReady(input)),
    /** 실패 신호를 전송합니다. false이면 복구를 정상 시작으로 보고하지 않습니다. */
    reportStartupIssue: (input: StartupIssueInput): Promise<boolean> =>
      send('reportStartupIssue', input.documentId, (bridge) => bridge.reportStartupIssue(input)),
  };
}
