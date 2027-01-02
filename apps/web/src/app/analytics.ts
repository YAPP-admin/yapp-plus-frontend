/** 회원 웹의 SDK 초기화만 소유합니다. 도메인 이벤트·사용자 식별은 해당 호출 경계에서 연결합니다. */
import { isYappPlusWebViewUserAgent } from '@yapp-plus/app-bridge';
import { posthog } from 'posthog-js';
import { readAnalyticsConfig } from '@/shared/lib/analytics/config';
import { createPrivacyOptions } from '@/shared/lib/analytics/privacy';

/** Provider와 초기화가 공유하는 SDK 인스턴스입니다. 설정이 없으면 초기화하지 않습니다. */
export const analyticsClient = posthog;
let initializationAttempted = false;
let initialized = false;

/** 운영 WebView에서 SDK 초기화가 완료된 경우에만 식별을 연결합니다. */
export function isAnalyticsInitialized(): boolean {
  return initialized;
}

/** 렌더 전에 한 번 호출합니다. 실패 시 수집을 중단하고 원래 앱 실행은 계속합니다. */
export function initializeAnalytics(
  environment: Record<string, unknown> = import.meta.env,
  userAgent: string | undefined = globalThis.navigator?.userAgent,
): void {
  const config = readAnalyticsConfig(environment);

  if (!config || !isYappPlusWebViewUserAgent(userAgent) || initializationAttempted) {
    return;
  }
  initializationAttempted = true;

  try {
    analyticsClient.init(config.key, {
      ...createPrivacyOptions(),
      api_host: config.host,
      defaults: '2025-05-24',
      capture_pageview: 'history_change',
      autocapture: {
        dom_event_allowlist: ['click'],
        capture_copied_text: false,
        capture_value_css_selector_allowlist: [],
      },
    });
    analyticsClient.register({ environment: config.environment });
    initialized = true;
  } catch {
    try {
      analyticsClient.opt_out_capturing();
    } catch {
      // SDK 저장소까지 사용할 수 없는 경우에도 로그인·출석 등 제품 흐름을 막지 않습니다.
    }
  }
}
