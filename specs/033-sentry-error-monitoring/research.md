# 조사와 결정

조사일: 2026-12-03. 기준: origin/main `51201f3d`와 npm registry.
Sentry CLI·조직·세 프로젝트는 앞선 단계에서 생성·조회되었다. 이 문서 단계에서 계정 변경은 없다.

## 앱별 프로젝트와 환경

**결정**: 기존 세 프로젝트를 유지하고 development·production 두 환경만 사용한다.
**이유**: 개발·운영 앱은 이미 분리됐고 사용자 지시로 PR Preview는 제외됐다.
**대안**: 환경별 프로젝트 여섯 개 생성과 preview 수집은 채택하지 않는다.

## SDK와 초기화

**결정**: React·React Native 전용 SDK, 관리자 Node에는 TanStack Start SDK,
Cloudflare에는 Worker SDK를 사용한다. npm 조회: JS 11.23.0, React Native 8.37.0.
Start 최소 1.169.0 요구에 맞춰 1.168.50에서 1.169.0으로 업그레이드했고 Router는 직접 의존 버전인 1.170.43으로 맞췄다.
**이유**: 네이티브 크래시·프레임워크 서버 오류는 단순 fetch만으로 대체할 수 없다.
**대안**: wizard 자동 변경과 프레임워크 전체 최신 업그레이드는 사용하지 않는다.

[Start Node 공식 설정](https://docs.sentry.io/platforms/javascript/guides/tanstackstart-react/manual-setup/),
[Expo 공식 안내](https://docs.expo.dev/guides/using-sentry/).

## Nitro와 Cloudflare의 차이

**결정**: 두 서버 어댑터를 빌드 상수 기반 상대 경로 dynamic import로 분리한다. Nitro request의 runtime.cloudflare를 검증해
실제 env·ExecutionContext를 Worker withSentry에 전달하고 Start handler opts를 보존한다.
**이유**: 현재 Nitro 3.0.260903-beta의 Worker handler는 앱 호출 전 해당 runtime과 waitUntil을
요청에 붙인다. 임시 Start 진입점과 Worker SDK를 결합한 로컬 workerd에서 바인딩 값 전달·waitUntil 실행·병렬 요청의 오류 태그 격리를 확인했다. 실제 수집 어댑터·서버 함수·CSRF 결합 검증은 남아 있다.
공식 Sentry Cloudflare 예제는 @cloudflare/vite-plugin 전용이다.
**대안**: 생성 Worker 편집·Nitro 제거·Node 전역 scope로 대체하는 방식은 사용하지 않는다.

주의: @sentry/tanstackstart-react 11.23.0의 worker/workerd export에도 Node 서버 import가 있다.
Worker 어댑터는 @sentry/cloudflare와 필요한 @sentry/core API만 사용하고 Start SDK의 Node
서버 middleware를 공유하지 않는다. Node 경로만 공식 request/function middleware를 사용한다.
Cloudflare에서는 Start handler를 감싸고, Start가 소비하는 서버 함수 실패도 별도 capture 경계로
다뤄야 한다. HTTP 500 상태만 보고 중복 이벤트를 추가하는 방식은 사용하지 않는다.

관리자 구현 첫 작업은 local workerd에서 env/context 보존·SSR·서버 함수 오류·waitUntil·병렬 scope·
CSRF를 검증하는 것이다. env/context가 없거나 Node import가 남으면 해당 단계를 실패 처리하고
어댑터 결합을 수정한다. 플랫폼 변경이 필요하면 사용자에게 별도 리뷰를 요청한다.
nodejs_compat 필요 여부도 실제 고정 버전 import graph와 Workers 실행으로 확인한다.

2026-12-07 호환성 검증에서 Nitro 생성 Wrangler 설정은 nodejs_compat을 포함했고 Worker SDK 11.23.0이 실제 workerd에서 실행됐다. SDK는 env/context를 프록시로 감싸므로 객체 동일성 대신 바인딩·waitUntil 동작을 검증한다. 같은 SDK 클라이언트가 전송기를 재사용하므로 격리 검증은 요청마다 별도 전송기를 기대하지 않고 공통 테스트 전송기의 캡처 이벤트 태그를 비교한다. 이 전송기는 임시 검증 전용이며 제품에는 SDK 기본 전송기를 사용한다.

[Cloudflare 공식 설정](https://docs.sentry.io/platforms/javascript/guides/tanstackstart-react/manual-setup/cloudflare/),
[Nitro Worker runtime](https://github.com/nitrojs/nitro/blob/main/src/presets/cloudflare/runtime/_module-handler.ts),
[Sentry 서버 instrumentation](https://github.com/getsentry/sentry-javascript/blob/develop/packages/tanstackstart-react/src/vite/serverInstrumentation.ts).
링크의 main/develop 코드는 변할 수 있으므로 구현 때 실제 고정 패키지 소스를 함께 확인한다.

## 업로드와 캐시

**결정**: 웹·서버는 최종 bundle/map에 debug ID를 맞춘 뒤 별도 uncached 단계에서 업로드한다.
성공 후 공개 map을 제거하고 배포한다. OTA는 export한 동일 dist를 업로드한 뒤 skip-bundler로 게시한다.
**이유**: build cache hit가 업로드를 생략하거나 이미 OTA를 게시한 뒤 업로드 실패가 드러나는 것을 막는다.
**대안**: eas update 뒤 업로드와 업로드 실패 무시는 승인된 배포 차단 정책을 충족하지 않는다.
고정 EAS CLI 27.4.1에서 --skip-bundler와 --input-dir 옵션을 확인했다.

[Vite 소스맵 안내](https://docs.sentry.io/platforms/javascript/guides/react/sourcemaps/uploading/vite/),
[EAS 27.4.1 구현](https://github.com/expo/eas-cli/blob/v27.4.1/packages/eas-cli/src/commands/update/index.ts).

## fingerprint와 비밀

**결정**: 공동 출시 계약에 따라 SDK를 포함한 출시 버전은 1.0.12로 유지하고 fingerprint policy를 사용한다. SDK 추가로 fingerprint가 바뀐 Dev·운영 바이너리를 새로 만든다. 기능별 버전 증가는 강제하지 않는다.
SHA·CI ID를 Expo extra와 네이티브 plugin 설정에 넣지 않는다. DSN과 환경 공개 입력은
빌드·OTA에 일치시키고 비밀은 공개 env 동기화 허용 목록에 넣지 않는다.
**이유**: 매 SHA마다 native runtime이 바뀌면 OTA를 받지 못한다. 단순히 변수명을 JS용으로
정하는 것만으로 fingerprint 유지가 보장되지 않으므로 두 SHA의 실제 hash를 비교한다.
**대안**: fingerprint 전체 제외·버전 검사 완화·appVersion 복귀는 하지 않는다.

[Expo runtime 안내](https://docs.expo.dev/eas-update/runtime-versions/).

## 데이터 수집

**결정(2026-12-05 개정)**: 기본 integration·메시지·스택·cause를 보존하고 민감 필드만 정제한다. Query key·variables·Error body는
전송하지 않고 URL template·status만 사용한다. SDK가 보내는 네이티브 데이터도 별도 확인한다.
**이유**: 기본 PII 옵션은 자유 형식 메시지와 모든 자동 수집 데이터를 제거하지 않는다.
**대안**: 모든 Error 객체를 extra에 첨부하거나 console 전체 수집은 하지 않는다.

[수집 데이터](https://docs.sentry.io/platforms/javascript/guides/react/data-management/data-collected/).

## 전체 관측 기능 확대 — 2026-12-05

사용자 약 50명 규모에서 개발·운영 오류·Tracing·Replay·지원 Profiling을 100%로 시작하고 명시적 진단 로그를 허용한다. Replay 기본 마스킹과 각 전송 경로 정제는 유지한다. 브라우저 profiling은 Chromium 전용이며 React Native의 Hermes/iOS profiling은 새 바이너리에서 검증한다. 서버 profiling은 런타임별 지원 확인 전 완료로 간주하지 않는다.
근거: [웹 profiling](https://docs.sentry.io/platforms/javascript/guides/react/profiling/), [Replay 개인정보](https://docs.sentry.io/platforms/javascript/guides/react/session-replay/privacy/), [React Native profiling](https://docs.sentry.io/platforms/react-native/profiling/).

## 2026-12-07 모바일 SDK·Expo 호환성 확인

- npm의 최신 안정 React Native SDK는 8.38.0이었지만 실제 Expo 58.1.1 Doctor가 ~8.28.1을 요구해 19/20으로 실패했다. Expo 권장 8.28.1로 고정한 뒤 20/20을 통과했으며 install.exclude를 추가하지 않았다. 이전 8.37.0 후보 조사는 이 확인으로 대체한다.
- 공식 Expo plugin과 getSentryExpoConfig를 사용한다. Metro는 .mjs를 지원하므로 저장소의 no-require-imports 규칙을 우회하지 않고 metro.config.mjs의 ESM import로 구성했다. 실제 Hermes export에서 bundle/map debug ID 일치와 원본 TSX source를 확인했다.
- SDK가 사용하는 JS SDK는 10.75.2, 네이티브·OTA 업로드 CLI는 3.8.0이다. 전이 bundler plugin의 CLI 2.58.6 설치 스크립트는 사용하지 않아 차단하고, 실제 SDK CLI 3.8.0의 바이너리 설치만 정확한 버전으로 허용한다. 전체 공급망 보호는 유지한다.
- 공식 설정은 [Sentry Expo 가이드](https://docs.sentry.io/platforms/react-native/guides/expo/)와 [Expo Sentry 가이드](https://docs.expo.dev/guides/using-sentry/)를 확인하고 설치된 8.28.1의 plugin·Metro·Xcode 스크립트와 대조했다. 원격 EAS·Sentry 계정 연동은 선택 기능이며 이번 준비 단계에서 추가하지 않았다.
