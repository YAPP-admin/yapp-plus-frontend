/** 앱 내부 탐색은 WebView에 유지하고 외부 링크는 OS 실행·복구 경계로 전달한다. */
import { YAPP_PLUS_WEBVIEW_USER_AGENT_TOKEN } from '@yapp-plus/app-bridge';
import { Mask, TimeToFullDisplay } from '@sentry/react-native';
import { useState, useSyncExternalStore } from 'react';
import { isMobileMonitoringEnabled } from '../src/monitoring';
import { startupDisplay } from '../src/monitoring/startup-display';
import {
  reportWebViewLoadError,
  reportWebViewHttpError,
  reportWebViewProcessTermination,
} from '../src/monitoring/webview';
import { ActivityIndicator, Alert, Linking, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BridgeWebView,
  useSyncSafeAreaInsets,
  useSyncAppLifecycleState,
  webViewStartup,
} from '../src/bridge';
import { useWebViewBackHandler } from '../src/use-webview-back-handler';
import { WebLoadError } from '../src/web-load-error';
import { resolveMobileWebUrl } from '../src/web-url';
import { createExternalNavigation } from '../src/external-navigation';
import { createWebViewNavigationHandler } from '../src/webview-navigation';

const webUrl = resolveMobileWebUrl();
const trustedOrigin = new URL(webUrl).origin;
const openExternalUrl = createExternalNavigation({
  openURL: (url) => Linking.openURL(url),
  showError: () => Alert.alert('링크를 열지 못했어요', '잠시 후 다시 시도해 주세요.'),
});

const handleShouldStartLoadWithRequest = createWebViewNavigationHandler({
  trustedOrigin,
  openExternalUrl,
});

function isTrustedDocument(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.origin === trustedOrigin
    );
  } catch {
    return false;
  }
}

function handleWebViewProcessTermination() {
  webViewStartup.failDocument();
  reportWebViewProcessTermination();
}

/**
 * safe-area bridge와 WebView history를 native 앱 셸에 연결하는 화면입니다.
 */
export default function WebViewScreen() {
  const safeAreaInsets = useSafeAreaInsets();
  const { handleNavigationStateChange, webViewRef } = useWebViewBackHandler();
  // 문서 로드가 실패해도 WebKit에 남아 있는 이전 페이지를 VoiceOver에서 제외합니다.
  const [hideWebContent, setHideWebContent] = useState(false);
  const displayReady = useSyncExternalStore(
    startupDisplay.subscribe,
    startupDisplay.getSnapshot,
    startupDisplay.getSnapshot,
  );

  useSyncSafeAreaInsets(safeAreaInsets);
  useSyncAppLifecycleState();

  return (
    <Mask style={styles.container}>
      {isMobileMonitoringEnabled() ? <TimeToFullDisplay ready={displayReady} /> : null}
      <BridgeWebView
        accessibilityElementsHidden={hideWebContent}
        onLoadStart={({ nativeEvent: { url, navigationType } }) => {
          if (isTrustedDocument(url)) {
            webViewStartup.startDocument(url, navigationType === 'reload');
          }
        }}
        onError={({ nativeEvent }) => {
          if (nativeEvent.code !== -999) {
            webViewStartup.failDocument();
          }
          setHideWebContent(true);
          reportWebViewLoadError(nativeEvent);
        }}
        onLoad={({ nativeEvent }) => {
          setHideWebContent(false);
          if (nativeEvent.loading || !isTrustedDocument(nativeEvent.url)) {
            return;
          }
          const isIOS = Platform.OS === 'ios';
          if (!isIOS && nativeEvent.navigationType !== undefined) {
            return;
          }
          const pending = isIOS
            ? webViewStartup.observeIOSDocumentLoad('finished')
            : webViewStartup.getPendingDocument();
          if (pending) {
            requestAnimationFrame(() => webViewStartup.completeDocument(pending));
          }
        }}
        onLoadProgress={({ nativeEvent }) => {
          if (
            Platform.OS === 'ios' &&
            nativeEvent.progress === 1 &&
            isTrustedDocument(nativeEvent.url)
          ) {
            const pending = webViewStartup.observeIOSDocumentLoad('progress-complete');
            if (pending) {
              requestAnimationFrame(() => webViewStartup.completeDocument(pending));
            }
          }
        }}
        onHttpError={({ nativeEvent }) => {
          if (isTrustedDocument(nativeEvent.url)) {
            // iOS는 주 프레임 응답만 보고합니다. Android에서는 로드 중인 문서 URL을 대조합니다.
            webViewStartup.failDocument(Platform.OS === 'ios' ? undefined : nativeEvent.url);
          }
          reportWebViewHttpError(nativeEvent);
        }}
        onContentProcessDidTerminate={handleWebViewProcessTermination}
        onRenderProcessGone={handleWebViewProcessTermination}
        allowsLinkPreview={false}
        automaticallyAdjustContentInsets={false}
        applicationNameForUserAgent={YAPP_PLUS_WEBVIEW_USER_AGENT_TOKEN}
        onNavigationStateChange={handleNavigationStateChange}
        onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
        contentInsetAdjustmentBehavior="never"
        renderError={() => (
          <WebLoadError
            onRetry={() => {
              webViewStartup.markRetry();
              webViewRef.current?.reload();
            }}
          />
        )}
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        )}
        source={{ uri: webUrl }}
        startInLoadingState
        style={styles.webView}
        ref={webViewRef}
      />
    </Mask>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loading: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  webView: {
    flex: 1,
  },
});
