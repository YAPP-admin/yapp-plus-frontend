/** 도메인 이벤트와 분리된 SDK 개인정보 경계입니다. 자동 수집·녹화에 각각 마스킹을 적용합니다. */
import { maskReplayAttribute, publicClickIds } from './public-ui';
import type { CaptureResult, PostHogConfig } from 'posthog-js';

const hiddenProperties = new Set(['$title', '$el_text', '$elements', '$elements_chain']);
const blockedElements = [
  'img:not([src^="/images/"])',
  'image',
  'picture',
  'video',
  'audio',
  'canvas',
  'iframe',
  'object',
  'embed',
  'input[type="file"]',
  'select',
  '[style*="url("]',
  '[data-analytics-private]',
  '.ph-no-capture',
].join(',');
const maskText = (text: string) => text.replace(/\S/gu, '*');

/** 소모임 사진은 서명 쿼리를 지워도 저장용 참조가 경로에 남아 수집에서 제외합니다. */
export const PRIVATE_PHOTO_PATH = '/gathering-post-uploads/';

/** 팀 세션 사진 주소는 서명과 저장소 참조를 모든 배포 환경에서 제외합니다. */
export const PRIVATE_TEAM_PHOTO_PATH = '/attendance/team/';

/** URL의 query·hash·사용자 정보를 제거하며 비 HTTP 주소와 잘못된 입력은 남기지 않습니다. */
export function stripAnalyticsUrl(value: string): string {
  try {
    const url = new URL(value);

    if (
      url.pathname.includes(PRIVATE_TEAM_PHOTO_PATH) ||
      ((import.meta.env.DEV || MOIM_PREVIEW_BUILD_ENABLED) &&
        url.pathname.includes(PRIVATE_PHOTO_PATH))
    ) {
      return '';
    }

    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin + url.pathname : '';
  } catch {
    return '';
  }
}

function redactProperties(properties: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(properties).flatMap(([key, value]) => {
      if (key === 'ui_action' && (typeof value !== 'string' || !publicClickIds.has(value))) {
        return [];
      }

      if (hiddenProperties.has(key)) {
        return [];
      }

      if (typeof value === 'string' && /(?:url|href|referrer)$/i.test(key)) {
        return [[key, stripAnalyticsUrl(value)]];
      }

      if (value && typeof value === 'object' && !Array.isArray(value)) {
        return [[key, redactProperties(Object.fromEntries(Object.entries(value)))]];
      }

      return [[key, value]];
    }),
  );
}

/** 원본을 변경하지 않고 자동 이벤트·최초 방문의 URL과 DOM 원문 속성을 정리합니다. */
export function redactAnalyticsEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event) {
    return null;
  }

  return {
    ...event,
    properties: redactProperties(event.properties),
    ...(event.$set && { $set: redactProperties(event.$set) }),
    ...(event.$set_once && { $set_once: redactProperties(event.$set_once) }),
  };
}

/** 검토한 고정 UI만 노출하며 입력·업무 데이터는 계속 마스킹합니다. */
export function createPrivacyOptions() {
  return {
    mask_all_text: true,
    mask_all_element_attributes: true,
    disable_capture_url_hashes: true,
    save_referrer: false,
    save_campaign_params: false,
    ip: false,
    capture_exceptions: false,
    capture_performance: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    rageclick: false,
    enable_recording_console_log: false,
    disable_surveys: true,
    disable_product_tours: true,
    disable_web_experiments: true,
    advanced_disable_feature_flags: true,
    before_send: redactAnalyticsEvent,
    session_recording: {
      blockSelector: blockedElements,
      maskAllInputs: true,
      maskTextSelector: '*',
      maskInputFn: maskText,
      maskTextFn: (text: string, element?: HTMLElement) => {
        return element?.hasAttribute('data-analytics-public') &&
          !element.closest('[data-analytics-private], .ph-no-capture, input, textarea, select')
          ? text
          : maskText(text);
      },
      maskAttributeFn: maskReplayAttribute,
      recordHeaders: false,
      recordBody: false,
      recordCrossOriginIframes: false,
      captureJsonLd: false,
      captureCanvas: { recordCanvas: false },
      maskCapturedNetworkRequestFn: (request) => ({
        name: stripAnalyticsUrl(request.name),
        startTime: request.startTime,
        duration: request.duration,
        entryType: request.entryType,
      }),
    },
  } satisfies Partial<PostHogConfig>;
}
