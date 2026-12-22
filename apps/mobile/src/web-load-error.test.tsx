/** 문서를 불러오지 못해도 셸의 다시 시도가 현재 WebView까지 전달되는지 검증한다. */
import type { PropsWithChildren, ReactElement } from 'react';
import type { WebViewProps } from 'react-native-webview';
import { expect, it, vi } from 'vitest';
import WebViewScreen from '../app';

const { renderToStaticMarkup } = await vi.importActual<{
  renderToStaticMarkup: (element: ReactElement) => string;
}>('react-dom/server');

const mocks = vi.hoisted(() => ({
  reload: vi.fn<() => void>(),
  markRetry: vi.fn<() => void>(),
  press: vi.fn<(onPress: () => void) => void>(),
}));

vi.mock('./bridge', () => ({
  BridgeWebView: ({ renderError }: WebViewProps) =>
    renderError?.('NSURLErrorDomain', -1009, 'offline') ?? null,
  useSyncSafeAreaInsets: () => undefined,
  useSyncAppLifecycleState: () => undefined,
  webViewStartup: {
    markRetry: mocks.markRetry,
  },
}));
vi.mock('./monitoring', () => ({ isMobileMonitoringEnabled: () => false }));
vi.mock('./use-webview-back-handler', () => ({
  useWebViewBackHandler: () => ({ webViewRef: { current: { reload: mocks.reload } } }),
}));
vi.mock('./monitoring/webview', () => ({
  reportWebViewProcessTermination: () => undefined,
}));
vi.mock('./web-url', () => ({ resolveMobileWebUrl: () => 'https://example.com' }));
vi.mock('expo-font', () => ({ isLoaded: () => true }));
vi.mock('@sentry/react-native', () => ({ Mask: ({ children }: PropsWithChildren) => children }));
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: PropsWithChildren) => children,
}));
vi.mock('react-native', () => ({
  StyleSheet: { create: Object, absoluteFill: {} },
  ScrollView: ({ children }: PropsWithChildren) => children,
  Text: ({ children }: PropsWithChildren) => children,
  Image: () => null,
  Pressable: ({ children, onPress }: PropsWithChildren<{ onPress: () => void }>) => {
    mocks.press(onPress);
    return <button>{children}</button>;
  },
}));

it('오프라인 안내를 표시하고 사용자가 다시 시도할 때만 한 번 새로고침한다', () => {
  const html = renderToStaticMarkup(<WebViewScreen />);
  expect(html).toContain('네트워크 상태를 확인하고 다시 시도해 주세요.');
  expect(html).toContain('<button>다시 시도</button>');
  expect(html).not.toContain('NSURLErrorDomain');
  expect(mocks.reload).not.toHaveBeenCalled();
  mocks.press.mock.calls[0]?.[0]();
  expect(mocks.reload).toHaveBeenCalledOnce();
  expect(mocks.markRetry).toHaveBeenCalledBefore(mocks.reload);
});
