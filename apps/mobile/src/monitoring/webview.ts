/** WebView 로딩·HTTP·프로세스 장애만 보고하며 웹 JavaScript 오류·원본 이벤트는 전달하지 않습니다. */
import { reportMobileError } from './index';

/** iOS 취소·오프라인을 제외하고 진단 코드와 정제될 메시지만 오류에 담습니다. */
export function reportWebViewLoadError(event: { code: number; description: string }) {
  if ([-999, -1009].includes(event.code)) {
    return;
  }
  reportMobileError(
    Object.assign(new Error(`WebView load failure (${event.code}): ${event.description}`), {
      name: 'WebViewLoadError',
      code: event.code,
    }),
  );
}

/** 일반 HTTP 4xx를 제외하고 예상 밖 서버 오류를 보고합니다. */
export function reportWebViewHttpError(event: { statusCode: number }) {
  if (event.statusCode < 500) {
    return;
  }
  reportMobileError(
    Object.assign(new Error(`WebView HTTP failure (${event.statusCode})`), {
      name: 'WebViewHttpError',
      status: event.statusCode,
    }),
  );
}

/** WebKit 프로세스 종료를 JS 오류와 구분합니다. 기존 화면 복구 동작은 변경하지 않습니다. */
export function reportWebViewProcessTermination() {
  reportMobileError(
    Object.assign(new Error('WebView content process terminated'), {
      name: 'WebViewProcessTermination',
    }),
  );
}
