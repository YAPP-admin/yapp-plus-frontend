/** 공유 앱 코드에서는 SDK를 import하지 않고 브라우저 초기화가 등록한 수집 함수만 호출합니다. */
import type { AnyRouter } from '@tanstack/react-router';

let captureError: (error: unknown) => void = () => undefined;
let connectRouter: (router: AnyRouter) => void = () => undefined;

/** client 진입점에서만 등록하며 서버 렌더링에서는 기본 무동작 상태를 유지합니다. */
export function configureBrowserMonitoring(callbacks: {
  captureError: (error: unknown) => void;
  connectRouter: (router: AnyRouter) => void;
}) {
  captureError = callbacks.captureError;
  connectRouter = callbacks.connectRouter;
}

/** 원본 오류 객체만 전달하며 수집 실패는 화면·API의 기존 오류 처리로 재전파하지 않습니다. */
export function reportAdminError(error: unknown) {
  try {
    captureError(error);
  } catch {
    /* SDK 장애로 기존 오류 복구를 막지 않습니다. */
  }
}

/** 서버에서 SDK를 불러오지 않고 브라우저 Router에만 공식 탐색 추적을 연결합니다. */
export function connectAdminRouter(router: AnyRouter) {
  if (router.isServer) {
    return;
  }

  try {
    connectRouter(router);
  } catch {
    /* 추적 실패로 탐색을 막지 않습니다. */
  }
}
