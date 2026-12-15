/** 앱 내부 탐색은 WebView에 유지하고 외부 링크는 OS 실행·복구 경계로 전달한다. */
import { YAPP_PLUS_WEBVIEW_USER_AGENT_TOKEN } from '@yapp-plus/app-bridge';
import { Mask } from '@sentry/react-native';
import { useState } from 'react';
import {
  reportWebViewLoadError,
  reportWebViewHttpError,
  reportWebViewProcessTermination,
} from '../src/monitoring/webview';
import { ActivityIndicator, Alert, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BridgeWebView, useSyncSafeAreaInsets, useSyncAppLifecycleState } from '../src/bridge';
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

/**
 * safe-area bridge와 WebView history를 native 앱 셸에 연결하는 화면입니다.
 */
export default function WebViewScreen() {
  const safeAreaInsets = useSafeAreaInsets();
  const { handleNavigationStateChange, webViewRef } = useWebViewBackHandler();
  // 문서 로드가 실패해도 WebKit에 남아 있는 이전 페이지를 VoiceOver에서 제외합니다.
  const [hideWebContent, setHideWebContent] = useState(false);

  useSyncSafeAreaInsets(safeAreaInsets);
  useSyncAppLifecycleState();

  return (
    <Mask style={styles.container}>
      <BridgeWebView
        accessibilityElementsHidden={hideWebContent}
        onError={({ nativeEvent }) => {
          setHideWebContent(true);
          reportWebViewLoadError(nativeEvent);
        }}
        onLoad={() => setHideWebContent(false)}
        onHttpError={({ nativeEvent }) => reportWebViewHttpError(nativeEvent)}
        onContentProcessDidTerminate={reportWebViewProcessTermination}
        onRenderProcessGone={reportWebViewProcessTermination}
        allowsLinkPreview={false}
        automaticallyAdjustContentInsets={false}
        applicationNameForUserAgent={YAPP_PLUS_WEBVIEW_USER_AGENT_TOKEN}
        onNavigationStateChange={handleNavigationStateChange}
        onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
        contentInsetAdjustmentBehavior="never"
        renderError={() => <WebLoadError onRetry={() => webViewRef.current?.reload()} />}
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
