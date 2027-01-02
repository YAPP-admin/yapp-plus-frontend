# 계측 지점 조사와 설계 근거

2026-12-22 · 기준 `acca0487` · [실행 계획](plan.md)

## 선행 수집 상태

[YAP-244](https://linear.app/yappplus/issue/YAP-244)는 Linear에서 진행 중이다.
[웹 초기화](../../apps/web/src/app/monitoring/index.ts)와 [전송 테스트](../../apps/web/src/app/monitoring/transport.test.ts)에
이미 `client_type`이 있다. 같은 판별을 추가하거나 원본 User-Agent를 저장하지 않는다.

[회원 웹 Sentry](https://yapp-0k.sentry.io/explore/traces/?project=4512535891542016)에서 조사 시점 직전 7일간
`environment:development has:client_type` 조회로 `web@9ffd2a0d…`의 `webview` span 141건을 확인했다.
같은 조건의 production 조회는 0건이었다. 141건은 여러 종류의 span을 합한 수다.
운영 배포 여부와 신규 계측의 성공률은 이 자료로 판단할 수 없다.

## 시작 시각과 화면 트랜잭션

- [RN 0.88 시간 API](https://reactnative.dev/docs/0.88/global-performance)의 `rnStartupTiming.startTime`은 누락될 수 있다.
  `timeOrigin`은 시스템 부팅 기준이다. 앱 모듈을 읽은 시각으로 대체하면 초기 구간이 빠진다.
- [모바일 초기화](../../apps/mobile/src/monitoring/index.ts)는 Expo Router 통합과 루트 래퍼를 이미 사용한다.
  [루트 레이아웃](../../apps/mobile/app/_layout.tsx)은 폰트 준비 후 Stack을 표시하므로 이 대기도 전체 구간에 포함한다.
- [고정 SDK 배포본](https://registry.npmjs.org/@sentry/react-native/-/react-native-8.28.1.tgz)의 App Start 통합은
  첫 sampled root를 선점하고 시작 시각을 조정할 수 있다. 초기 모듈에서는 시각만 저장하고 사용자 정의 span은 뒤에 만든다.
- [Time To Display](https://docs.sentry.io/platforms/react-native/tracing/instrumentation/time-to-display/)의
  TTID 누락과 30초 제한을 고려한다. 고정 SDK의 `TimeToFullDisplay`는 `ready`를 지원한다.
  시간 초과 시 측정값만 보면 첫 표시와 같은 시간이 보일 수 있어 실제 span 존재와 상태를 함께 확인한다.
- [기존 정제 규칙](../../apps/mobile/src/monitoring/policy.ts)은 `screen` 속성을 URL로 변환한다.
  홈·로그인은 고정 이름으로 구분하고 `beforeSendMetric` 차단은 유지한다.

## 문서 로딩과 인증

- [WebView 화면](../../apps/mobile/app/index.tsx)은 최초 로딩 중 Native 표시를 유지한다.
  [iOS 구현](https://github.com/react-native-webview/react-native-webview/blob/v14.0.1/apple/RNCWebViewImpl.m)은
  History API 변경에도 로딩 완료 이벤트를 보낸다. 문서 교체의 근거는 최상위 로딩 시작이다.
- [브리지 1.8.0](https://registry.npmjs.org/@webview-bridge/react-native/-/react-native-1.8.0.tgz)은 마운트 시 초기 상태를 만든다.
  [웹 연결](../../packages/app-bridge/src/web.ts)에서 늦은 초기화로 저장소가 교체될 수 있다.
  인증 복원 이후 현재 저장소를 구독하고 즉시 읽어 이미 공개된 식별자도 처리한다.
- [세션 관리자](../../apps/mobile/src/auth/session.ts)는 진행 중인 복원을 공유한다.
  알림 초기화가 먼저 복원을 시작하면 [웹 호출](../../apps/web/src/features/auth/model/native-auth.ts)은 잔여 시간만 기다린다.
  [비활성 span](https://docs.sentry.io/platforms/javascript/guides/react/tracing/instrumentation/)으로 호출과 계측 예외를 분리한다.

## 최초 목적지

[인증 상태 변환](../../apps/web/src/features/auth/model/session.tsx)은 가입 필요와 탈퇴도 로그아웃 상태로 표현한다.
인증 실패 후에도 로그인으로 갈 수 있다. [요청 유효성 검사](../../apps/web/src/features/auth/model/operations.ts)를
통과한 최초 복원 결과로 측정 대상을 좁히고 [탐색 경계](../../apps/web/stackflow/src/account-boundary.tsx)를 유지한다.

[이번 주 카드](../../apps/web/src/pages/home/ui/current-week-card.tsx)는 핵심 조회와 사진 상태를 별도 경계로 처리한다.
[탭 활성 상태](../../apps/web/src/app/layouts/tabs-layout.tsx)와 [전면 구독](../../apps/web/src/shared/lib/analytics/foreground.ts)을 재사용한다.
[기존 홈 노출](../../apps/web/src/pages/home/model/use-home-exposure.ts)은 복귀마다 다시 기록하므로 최초 실행 판정은 분리한다.
