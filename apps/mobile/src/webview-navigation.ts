/** WebView 내부 탐색 여부를 결정하고 외부 URL 실행은 기존 복구 경계에 위임한다. */
import type { WebViewProps } from 'react-native-webview';

function shouldKeepNavigationInWebView(url: string, trustedOrigin: string): boolean {
  try {
    return new URL(url).origin === trustedOrigin;
  } catch {
    return false;
  }
}

/**
 * 서비스와 동일한 origin 및 하위 프레임의 about:blank를 허용하는 동기 콜백을 만든다.
 * 최상위 about:blank는 현재 화면을 유지하도록 취소하며 외부 실행으로 위임하지 않는다.
 * 외부 탐색은 차단 후 위임하며 openExternalUrl이 실행 실패 안내와 복구를 담당한다.
 */
export function createWebViewNavigationHandler({
  trustedOrigin,
  openExternalUrl,
}: {
  trustedOrigin: string;
  openExternalUrl: (url: string) => Promise<void>;
}): NonNullable<WebViewProps['onShouldStartLoadWithRequest']> {
  return ({ url, isTopFrame }) => {
    // 빈 iframe의 내부 처리는 허용하되 서비스 화면 전체가 비워지는 탐색은 취소한다.
    if (url === 'about:blank') {
      return !isTopFrame;
    }

    if (shouldKeepNavigationInWebView(url, trustedOrigin)) {
      return true;
    }

    void openExternalUrl(url);
    return false;
  };
}
