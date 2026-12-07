/** 내부 빈 문서의 외부 실행 방지와 기존 origin·프레임 탐색 정책을 검증한다. */
import { describe, expect, it, vi } from 'vitest';
import { createWebViewNavigationHandler } from './webview-navigation';

const TRUSTED_ORIGIN = 'https://yapp-plus-web.vercel.app';
type NavigationRequest = Parameters<ReturnType<typeof createWebViewNavigationHandler>>[0];

function createRequest(url: string, overrides: Partial<NavigationRequest> = {}): NavigationRequest {
  return {
    url,
    loading: false,
    title: '',
    canGoBack: false,
    canGoForward: false,
    lockIdentifier: 1,
    navigationType: 'other',
    mainDocumentURL: TRUSTED_ORIGIN,
    isTopFrame: true,
    ...overrides,
  };
}

function setup() {
  const openExternalUrl = vi.fn<(url: string) => Promise<void>>().mockResolvedValue(undefined);
  const handleRequest = createWebViewNavigationHandler({
    trustedOrigin: TRUSTED_ORIGIN,
    openExternalUrl,
  });
  return { handleRequest, openExternalUrl };
}

describe('WebView 탐색 판별', () => {
  it.each([
    [false, true],
    [true, false],
  ])(
    'about:blank의 최상위 프레임 여부 %s에 따라 내부 탐색 허용을 %s로 결정한다',
    (isTopFrame, allowed) => {
      const { handleRequest, openExternalUrl } = setup();

      expect(handleRequest(createRequest('about:blank', { isTopFrame }))).toBe(allowed);
      expect(openExternalUrl).not.toHaveBeenCalled();
    },
  );

  it.each([
    TRUSTED_ORIGIN,
    `${TRUSTED_ORIGIN}/schedule?tab=home#today`,
    'https://yapp-plus-web.vercel.app:443/notices',
  ])('같은 origin은 WebView에 유지한다: %s', (url) => {
    const { handleRequest, openExternalUrl } = setup();

    expect(handleRequest(createRequest(url))).toBe(true);
    expect(openExternalUrl).not.toHaveBeenCalled();
  });

  it.each([
    'https://example.com',
    'http://yapp-plus-web.vercel.app',
    'https://yapp-plus-web.vercel.app:8443',
    'https://yapp-plus-web.vercel.app.example.com',
    'about:blank#fragment',
    'about:srcdoc',
    'data:text/html,example',
    'not a URL',
  ])('정확한 빈 문서와 서비스 origin 이외에는 기존 외부 탐색으로 위임한다: %s', (url) => {
    const { handleRequest, openExternalUrl } = setup();

    expect(handleRequest(createRequest(url))).toBe(false);
    expect(openExternalUrl.mock.calls).toEqual([[url]]);
  });

  it.each(['click', 'other'] as const)(
    '탐색 유형 %s에서도 외부 하위 프레임을 신뢰하지 않고 지도 URL을 그대로 위임한다',
    (navigationType) => {
      const { handleRequest, openExternalUrl } = setup();
      const url = 'https://map.kakao.com/link/map/37.5665,126.978';

      expect(handleRequest(createRequest(url, { isTopFrame: false, navigationType }))).toBe(false);
      expect(openExternalUrl.mock.calls).toEqual([[url]]);
    },
  );
});
