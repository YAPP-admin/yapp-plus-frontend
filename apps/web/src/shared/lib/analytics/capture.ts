/** 도메인별 이벤트를 앱이 주입한 SDK로 전달합니다. 인증·출석의 속성 변환은 각 슬라이스가 소유합니다. */
import type { QueryClient } from '@tanstack/react-query';

/** SDK에 전달할 이벤트입니다. 호출자는 원문 대신 도메인의 허용 속성만 구성합니다. */
export type AnalyticsEvent = { name: string; properties?: Record<string, unknown> };
const observers = new WeakMap<QueryClient, (event: AnalyticsEvent) => void>();

/** QueryClient 수명으로 전송을 격리하며 앱 생성 시 한 번 연결합니다. */
export function configureAnalyticsCapture(
  client: QueryClient,
  capture: (event: AnalyticsEvent) => void,
): void {
  observers.set(client, capture);
}

/** 미설정 환경은 무시하며 분석 실패를 사용자 작업에 전파하지 않습니다. */
export function captureAnalyticsEvent(client: QueryClient, event: AnalyticsEvent): void {
  try {
    observers.get(client)?.(event);
  } catch {
    // 분석 전송을 기다리거나 제품 오류로 전파하지 않습니다.
  }
}
